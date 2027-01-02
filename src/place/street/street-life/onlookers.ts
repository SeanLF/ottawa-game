import { uni } from "../../../base/core/runtime-globals.ts";
import { admires } from "./onlooker-rules.ts";
import rules from "./onlookers.json" with { type: "json" };

const LESSONS = ["manners-1", "alarmed-1"],
  FACES = 0.02;
let car = { x: 0, y: 0, t: -Infinity },
  taught: Learner | null = null,
  knows = false;
interface Onlooker {
  x: number;
  y: number;
  own: number;
}
interface Learner {
  learn: (lesson: string) => Promise<unknown>;
}
const all = new WeakMap<Onlooker, number>();
export const admired = {
  seen: (x: number, y: number): void => {
    car = { x, y, t: uni.uT.value };
  },
  ready: (crowd: Learner | null): void => {
    if (!crowd || taught === crowd || uni.uT.value - car.t > rules.gone) return;
    taught = crowd;
    knows = false;
    Promise.all(LESSONS.map((l) => crowd.learn(l)))
      .then(() => {
        knows = true;
      })
      .catch((e: unknown) => {
        taught = null;
        console.warn("nobody takes a picture of the car", String(e));
      });
  },
  of: (p: Onlooker) => {
    const t = uni.uT.value;
    if (!knows || t - car.t > rules.gone) return null;
    const does = admires(p.own, Math.hypot(car.x - p.x, car.y - p.y));
    if (!does) return null;
    let since = all.get(p);
    if (since === undefined || t - since > rules.rest) {
      since = t;
      all.set(p, since);
    }
    if (t - since > rules.lasts) return null;
    const to: [number, number] = [car.x - p.x, car.y - p.y];
    return { act: does, since, pace: FACES, to };
  },
};
