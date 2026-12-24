import type { World } from "../chrome";
import { input } from "../controls";
import { world as record } from "../world";
import { learn, none, stand, steps } from "./guide.ts";
import { away } from "./places";
import { see, show, store } from "./view";

const KEY = "guide", LAST = 6000, PACE = 3;
const saved = (): string[] => { try { const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(all) ? all.filter((s) => typeof s === "string") : []; } catch { return []; } };
export const lesson = (world: World) => {
  const { me, still } = world;
  const asked = new URLSearchParams(location.search).get("guide") === "1";
  let known: readonly string[] = asked ? [] : saved(), counts = none(), on = asked || !still, ended = 0, was = { ...me, trip: false, open: false }, light = record.get();
  const draw = () => {
    const { at, dots } = stand(known, input.device());
    show("dots", dots);
    show("step", on ? at ?? (ended ? "end" : "") : "");
  };
  const take = (next: readonly string[]) => {
    if (next === known) return;
    known = next;
    if (!still) localStorage.setItem(KEY, JSON.stringify(known));
    if (on && !stand(known, input.device()).at) { ended = performance.now(); if (!still) localStorage.setItem(KEY, JSON.stringify(steps.map((s) => s.id))); }
    draw();
  };
  const step = (dt: number) => {
    if (!on) return;
    const trip = !!world.tour(), open = see("finding") || see("map") === "large";
    if (!trip && !was.trip) {
      counts.turned += Math.abs(me.look - was.look) + Math.abs(me.tilt - was.tilt);
      counts.walked += Math.max(away(me, was), Math.hypot(...input.stick("walk")) * dt * PACE);
      counts.climbed += Math.abs(me.lift - was.lift);
    }
    if (trip && !was.trip) counts.trips += 1;
    if (me.dream !== was.dream) counts.swaps += 1;
    if (open && !was.open) counts.finds += 1;
    was = { ...me, trip, open };
    take(learn(known, counts));
    if (ended && performance.now() - ended > LAST) { on = false; ended = 0; draw(); }
  };
  record.on(({ season, hour }) => { if (season !== light.season || hour !== light.hour) counts.changes += 1; light = record.get(); });
  store.subscribe(() => { if (see("device") !== seen) { seen = see("device"); draw(); } });
  let seen = see("device");
  if (on && !stand(known, input.device()).at) on = false;
  draw();
  return {
    step,
    skip: () => { const { at } = stand(known, input.device()); if (!on || !at) return false; take([...known, at]); return true; },
    stop: () => { known = steps.map((s) => s.id); on = false; ended = 0; if (!still) localStorage.setItem(KEY, JSON.stringify(known)); draw(); },
    start: () => { known = []; counts = none(); on = true; ended = 0; was = { ...me, trip: !!world.tour(), open: false }; if (!still) localStorage.removeItem(KEY); draw(); },
  };
};
export type Lesson = ReturnType<typeof lesson>;
