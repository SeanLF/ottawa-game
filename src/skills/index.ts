import { z } from "zod";
import { post } from "../chrome/toasts.ts";
import { me } from "../core/core";
import { type Event, onHappen } from "../core/happens.ts";
import type { Feet, Ride, Wheels } from "../player/move.ts";
import { left } from "../saves/left.ts";
import { restoredAs } from "../core/state";
import { type Gain, given, grown, learned, level, most, type Points, skillOf, table, type Worn } from "./rules.ts";

const KEY = "skills",
  shape = z.object({ points: z.record(z.string(), z.number().nonnegative()).default({}) }),
  LEAST = 6000;
const saved = (): Points => {
  try {
    return restoredAs(shape, JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}).points;
  } catch {
    return {};
  }
};
let points: Points = saved(),
  worn: Worn = new Map(),
  turned = 0;
const ears = new Set<() => void>(),
  rows = new Map<string, { turned: number; from: object; row: object }>();
const keep = (): void => {
  if (!left.now) localStorage.setItem(KEY, JSON.stringify({ points: most(points, saved()) }));
};
onHappen((e: Event) => {
  const next = learned(points, worn, e, { x: me.x, y: me.y, t: performance.now() / 1000 });
  if (next.points === points) return;
  ({ points, worn } = next);
  ears.forEach((f) => {
    f();
  });
  if (!next.ups.length) return;
  turned += 1;
  for (const { skill, at } of next.ups)
    post({
      title: skill.says,
      level: at,
      line: skill.lines[at],
      reward: given(skill, at),
      symbol: skill.symbol,
      least: LEAST,
      to: { tab: "skills", id: skill.id },
    });
  keep();
});
addEventListener("pagehide", keep);
/** What he has learned by doing. */
export const skills = {
  keep,
  all: table.skills,
  most: table.most,
  get: (): Points => points,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  level: (id: string) => level(points[id] ?? 0),
};
const factor = (id: string, what: Gain): number => grown(points, id, what);
export const trained = factor;
const again = <R extends object>(name: string, from: R, make: () => R): R => {
  const old = rows.get(name);
  if (old && old.turned === turned && old.from === from) return old.row as R;
  const row = make();
  rows.set(name, { turned, from, row });
  return row;
};
/** His feet as they are after all that running. */
export const feet = (row: Feet): Feet =>
  again("walk", row, () => ({ ...row, hurry: row.hurry * factor("running", "pace") }));
/** A ride as he has learned to ride it: it goes faster and holds better in a bend, and throws him off later. */
export const ridden = (ride: Ride, row: Wheels): Wheels => {
  const id = skillOf(ride);
  if (!id) return row;
  return again(ride, row, () => {
    const pace = factor(id, "pace"),
      turn = factor(id, "turn"),
      { engine, limit } = row;
    return {
      ...row,
      hurry: row.hurry * pace,
      push: row.push * pace,
      carve: row.carve * turn,
      ...(engine && {
        engine: { ...engine, power: engine.power * pace, top: engine.top * pace, grip: engine.grip * turn },
      }),
      ...(limit && { limit: { ...limit, wobble: limit.wobble * pace, throw: limit.throw * pace } }),
    };
  });
};
