import type { Outline } from "../../../base/core/nearby-outlines.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { tall } from "../../../base/core/solid-registry.ts";
import { spare } from "../../../base/quality/settings.ts";
import type { Raised } from "../../ground/bridges/raised-surfaces.ts";
import { modelled, type Shape } from "./model-collision.ts";
import { firmSlice } from "./time-slice.ts";

interface Model {
  file: string;
  mx: number;
  my: number;
  r: number;
  walls?: Outline[];
  decks?: Raised[];
}
const LOOKS = 400,
  LEAVES = 0.5,
  SPENDS = 2,
  BESIDE = 60,
  HASTE = 5;
export const firm = <M extends Model>(
  models: readonly M[],
  shape: (model: M) => Promise<Shape | null>,
  drawn: (model: M) => boolean,
) => {
  const waiting = new Set(models);
  let asks = false,
    work: { model: M; run: ReturnType<typeof modelled> } | null = null;
  const next = (): M | null => {
    let best: M | null = null,
      least = LOOKS;
    for (const m of waiting) {
      const far = Math.hypot(m.mx - me.x, m.my - me.y) - m.r;
      if (far < least && drawn(m)) {
        best = m;
        least = far;
      }
    }
    return best;
  };
  return (ground: (x: number, y: number) => number | null): void => {
    if (spare && me.lift < LEAVES) return;
    if (work) {
      const { model, run } = work,
        since = performance.now(),
        most = me.lift > 3 && Math.hypot(model.mx - me.x, model.my - me.y) - model.r < BESIDE ? HASTE : SPENDS;
      const step = firmSlice(run, since + most);
      if (!step.done) return;
      work = null;
      if (step.value) tall.add(step.value.solid, () => drawn(model), step.value.box);
      return;
    }
    const model = asks ? null : next();
    if (!model || ground(model.mx, model.my) === null) return;
    waiting.delete(model);
    asks = true;
    shape(model)
      .then((s) => {
        if (s)
          work = {
            model,
            run: modelled(s, {
              rings: model.walls ?? [],
              floors: (model.decks ?? []).map((d) => d.rings.map((r) => r.map(([x, y]) => [x, y]))),
              ground,
            }),
          };
      })
      .catch((e) => {
        console.warn("no roof on model", model.file, String(e));
      })
      .finally(() => {
        asks = false;
      });
  };
};
