import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import type { Opening, Stage } from "./replay-stage.ts";

export type Act = (stage: Stage) => unknown;
export interface Scene extends Opening {
  name: string;
  seconds: number;
  acts: Record<number, Act>;
}
type Spot = { x: number; y: number };

export const press =
  (action: string): Act =>
  ({ note }) =>
    note(action, input.run(action));
export const drives =
  (speed: number, face?: number): Act =>
  ({ body }) =>
    Object.assign(body, { speed }, face === undefined ? null : { face });
export const all =
  (...acts: Act[]): Act =>
  async (stage) => {
    for (const act of acts) await act(stage);
  };
export const ahead = ({ body }: { body: { face: number } }, by: number, aside = 0): Spot => ({
  x: me.x + Math.cos(body.face) * by - Math.sin(body.face) * aside,
  y: me.y + Math.sin(body.face) * by + Math.cos(body.face) * aside,
});
export const walker =
  (by: number, aside = 0, name = "Male-walker", habit?: string): Act =>
  (stage) => {
    stage.folk.alight(name, { ...ahead(stage, by, aside), z: 0, face: stage.body.face + Math.PI }, habit);
  };
export const crowd =
  (many: number, by: number): Act =>
  async (stage) => {
    for (let k = 0; k < many; k += 1)
      await walker(
        by + (k % 4) * 3,
        (k % 5) - 2 + Math.floor(k / 4) * 2,
        k % 3 ? "Male-walker" : "Female-walker",
      )(stage);
  };
export const horseBy =
  (by: number, aside = 0): Act =>
  (stage) => {
    const at = ahead(stage, by, aside);
    stage.folk.herd.push({ kind: 3, ...at, z: 0, face: 0, home: at });
  };
export const parks =
  (model: string, by: number, aside: number, more: { driver?: number; paint?: string; bare?: boolean } = {}): Act =>
  (stage) => {
    const one = stage.town.t.park(
      { model, paint: "#303133", ...ahead(stage, by, aside), z: 0, face: stage.body.face, ...more },
      true,
    );
    stage.note("parked", one !== null);
  };
export const nearest = <T extends Spot>(found: readonly T[]): T | undefined =>
  [...found].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
export const standsBy =
  (pick: (r: Ride) => boolean, off = 2): Act =>
  ({ town, note }) => {
    const r = nearest(town.t.rides.filter(pick));
    note("stands by", r?.model);
    if (!r) return;
    r.v = 0;
    r.halt = { until: uni.uT.value + 8, as: "stopped" };
    Object.assign(me, { x: r.x - r.dy * off, y: r.y + r.dx * off, look: Math.atan2(-r.dx, r.dy) });
  };
export const inFrontOf =
  (pick: (r: Ride) => boolean, by: number): Act =>
  ({ town, note }) => {
    const r = nearest(town.t.rides.filter((o) => pick(o) && o.v > 3));
    note("in front of", r?.model);
    if (r) Object.assign(me, { x: r.x + r.dx * by, y: r.y + r.dy * by });
  };
export const moves =
  (x: number, y: number): Act =>
  () =>
    Object.assign(me, { x, y });
export const did =
  (...what: Parameters<Stage["takes"]["law"]["did"]>): Act =>
  ({ takes }) =>
    takes.law.did(...what);
export const happens =
  (...what: Parameters<typeof happen>): Act =>
  () =>
    happen(...what);
export const asks =
  <T>(what: string, ask: (stage: Stage) => T): Act =>
  (stage) =>
    stage.note(what, ask(stage));
