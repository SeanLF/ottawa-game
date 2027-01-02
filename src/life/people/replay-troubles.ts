import { me, uni } from "../../base/core/runtime-globals.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { alarm } from "../traffic/alarm.ts";
import { aftermath } from "./aftermath.ts";
import { waiters } from "./queue-waiters.ts";
import { type Act, all, near, rushes, type Scene, walks } from "./replay-script.ts";

const HOME = { x: -152, y: 333 };
const hit =
  (ride: string, speed: number, from: number, many: number): Act =>
  (stage) => {
    for (const p of near(stage, from + many).slice(from)) stage.note("hit", aftermath.ran(p, ride, speed));
  };
const attacked =
  (by: string | undefined, from: number): Act =>
  (stage) => {
    const [p] = near(stage, from + 1).slice(from);
    if (p) stage.note("attacked", aftermath.attacked(p, by));
  };
const lends: Act = async ({ crowd, note }) => {
  const loan = await crowd.lend(64),
    some = crowd.people.slice(0, 4);
  for (const p of some) {
    const row = loan.take(p);
    note("lent", [loan.sort(p), row, loan.now(p)]);
    if (row !== null) {
      loan.write(p, row, new Float32Array([p.own]));
      loan.give(p, row);
    }
  }
};

export const TROUBLES: readonly Scene[] = [
  {
    name: "a car among them and an alarm",
    seconds: 20,
    at: HOME,
    each: (stage) => {
      if (stage.ground.rush !== null) rushes(9)(stage);
    },
    acts: {
      5: (stage) => {
        stage.ground.rush = { x: me.x - 25, y: me.y + 3, vx: 9, vy: 0, dread: 0.6 };
      },
      9: (stage) => {
        alarm.raise({ kind: "scream", x: me.x, y: me.y, by: "other", t: uni.uT.value });
        for (const p of near(stage, 25)) runaway.from(p, me);
        for (const p of near(stage, 40).slice(25)) p.shy = { x: me.x, y: me.y, dx: 1, dy: 0, left: 3 };
      },
      14: ({ ground }) => {
        ground.rush = { x: me.x - 25, y: me.y + 3, vx: 2, vy: 1 };
      },
      17: ({ ground }) => {
        ground.rush = { x: me.x - 25, y: me.y + 3, vx: 12, vy: 0, down: true, dread: 1 };
      },
    },
  },
  {
    name: "struck, helped up and walked away",
    seconds: 40,
    date: 20,
    hour: 14,
    acts: {
      4: all(hit("sedan", 3, 0, 3), hit("bike", 6, 3, 3), attacked(undefined, 8)),
      6: all(hit("sedan", 12, 10, 2), attacked("knife", 14), lends),
      10: attacked("fist", 16),
      16: (stage) => {
        const hurt = near(stage, 30).filter((p) => aftermath.suffers(p));
        stage.note(
          "suffering",
          hurt.map((p) => [p.own, aftermath.dead(p)]),
        );
        hurt.forEach((p, k) => {
          if (k % 3 === 0) aftermath.helped(p);
          else if (k % 3 === 1) aftermath.awaits(p, true);
          else aftermath.relieves(p);
        });
      },
      20: (stage) => {
        const [one, hurt, limper, old] = near(stage, 4);
        stage.crowd.joins(one, hurt);
        stage.crowd.limps(limper);
        stage.note("child", stage.crowd.child(old));
      },
      30: ({ crowd }) => {
        crowd.lays((p, order) => (p.own % 5 === 0 ? { act: "stand" } : order));
      },
      34: ({ crowd }) => {
        crowd.lays((_, order) => order);
        crowd.rest();
      },
    },
  },
  {
    name: "stopped by the police, off the bus and out of the queue",
    seconds: 24,
    month: 9,
    hour: 16,
    each: walks(0.08, 0),
    acts: {
      4: (stage) => {
        for (const p of near(stage, 10)) stage.stops.set(p, { act: "stand" });
      },
      8: ({ stops }) => stops.clear(),
      10: (stage) => {
        const { crowd } = stage;
        for (const [k, id] of ["Male_Adult_02", "Female_Adult_03", "Nobody"].entries()) {
          const p = crowd.alight(id, { x: me.x + k, y: me.y + 2, z: 0, face: 1 }, k ? "rider" : "off the bus");
          stage.note("alighted", p && [p.way, p.s]);
        }
        stage.note("far", crowd.alight("Male_Adult_02", { x: 1e5, y: 1e5, z: 0, face: 0 }));
      },
      13: (stage) => {
        const waiting = near(stage, 3);
        for (const p of waiting) {
          stage.crowd.parts.delete(p);
          waiters.add(p);
        }
        waiting[2].x += 5000;
        for (const p of waiting) stage.stops.set(p, { act: "walk", pace: 1.2, keep: true });
      },
      18: ({ stops }) => stops.clear(),
      19: walks(200, 0),
    },
  },
];
