import { toLngLat, toLocal } from "../../base/core/map-frame.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { aside, covers } from "../../place/buildings/interiors/drawing.ts";
import type { Plan } from "../../place/buildings/interiors/plan.ts";
import type { Pane, Seen } from "./map-interface.ts";

const CLOSE = 18,
  NEAR = 16.6,
  SETTLE = { in: 0.4, out: 2.2 };
export interface Sheet {
  lay(plan: Plan): void;
  draw(level: number | null): void;
}
interface Parts {
  map: Pane;
  world: {
    me: { x: number; y: number; indoors?: number | null };
    house(): { plan: Plan } | null;
    mall(): { plan: Plan } | null;
  };
  mark: { setOpacity(much: string): unknown };
  goes: (x: number, y: number) => void;
  sheet: Sheet;
  from?: Seen;
}
export const storeys = ({ map, world, mark, goes, sheet, from }: Parts) => {
  const { me } = world;
  let plan: Plan | null = null,
    mine: number | null = from ? (me.indoors ?? null) : null,
    asked: number | null = null,
    shown: number | null = null,
    taken = from !== undefined,
    since = 0,
    close = from?.near ?? false,
    before = from?.before ?? map.getZoom();
  const lay = (p: Plan): void => {
    plan = p;
    sheet.lay(p);
    show(
      "floors",
      p.stories.map((s) => s.level),
    );
  };
  const draw = (level: number | null): void => {
    sheet.draw(level);
    shown = level;
    show("floor", level);
  };
  const zoom = (into: boolean): void => {
    close = into;
    if (into) before = map.getZoom();
    map.easeTo({ center: toLngLat(me.x, me.y), zoom: into ? Math.max(CLOSE, before) : before, duration: 700 });
  };
  return {
    step: (dt: number, following: boolean): void => {
      const now = me.indoors ?? null,
        inn = world.house() ?? world.mall();
      if (!plan) {
        if (inn) lay(inn.plan);
        return;
      }
      if (inn && inn.plan !== plan) lay(inn.plan);
      since += dt;
      if (now !== mine) {
        if ((now === null) !== (mine === null)) since = 0;
        mine = now;
        asked = null;
      } else if (see("floor") !== shown) {
        asked = see("floor");
        if (!taken) {
          const c = map.getCenter(),
            to = asked === null || plan === world.mall()?.plan ? null : aside(plan, asked, ...toLocal(c.lng, c.lat));
          if (to) goes(...to);
        }
      }
      taken = false;
      if (following && close !== (mine !== null) && since > (mine === null ? SETTLE.out : SETTLE.in))
        zoom(mine !== null);
      const c = map.getCenter(),
        about =
          mine !== null || (see("map") !== "small" && map.getZoom() > NEAR && covers(plan, ...toLocal(c.lng, c.lat))),
        next = about ? (asked ?? mine ?? 0) : null;
      if (next !== shown) draw(next);
      mark.setOpacity(mine !== null && next !== mine ? "0.45" : "1");
    },
    mine: (): void => {
      asked = null;
    },
    open: (): boolean => shown !== null,
    level: (): number => shown ?? 0,
    plan: (): Plan | null => (shown === null ? null : plan),
    near: (): boolean => close,
    resume: (seen: Seen): void => {
      close = seen.near;
      before = seen.before;
      shown = see("floor");
    },
    before: (): number => before,
  };
};
