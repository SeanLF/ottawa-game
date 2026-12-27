import type { Outline } from "../core/around";
import type { Raised } from "../bridge/raised";
import { me } from "../core/core";
import { spare } from "../detail/settings";
import { modelled, type Shape } from "./modelled";
import { tall } from "../core/solids";

interface Model {
  file: string;
  mx: number;
  my: number;
  r: number;
  walls?: Outline[];
  decks?: Raised[];
}
/** Models within so many metres become solid, before anybody flies there; a frame gives them so many milliseconds, and more when he is in the air right beside one. */
const LOOKS = 400,
  LEAVES = 0.5,
  SPENDS = 2,
  BESIDE = 60,
  HASTE = 5;
/** Gives each model that he comes near its roof and its walls in the air, once and one at a time. */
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
    /** On the street the posts of around.ts hold him off. A phone has no time for roofs before he leaves the ground. */
    if (spare && me.lift < LEAVES) return;
    if (work) {
      const { model, run } = work,
        since = performance.now(),
        most = me.lift > 3 && Math.hypot(model.mx - me.x, model.my - me.y) - model.r < BESIDE ? HASTE : SPENDS;
      let step = run.next();
      while (!step.done && performance.now() - since < most) step = run.next();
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
