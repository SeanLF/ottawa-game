// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { lesson } from "../people/lesson.ts";
import { cell } from "../people/pose.ts";
import { paddler, sizeOf } from "./paddling.ts";
import { boats, frames, lessonOf, sizes, strokeAt, tools } from "./stroke.ts";

/** Bakes everybody who paddles: `node src/water/bake-paddling.ts <folk folder> <where to write>`. His own rows go through every act; the crews of others only stroke. */
const [folk, out] = process.argv.slice(2),
  HIS = "me-paddle-2",
  CREWS = "paddle-2",
  off = [];
if (existsSync(`${out}/${HIS}.json`))
  throw new Error(`${HIS} is there already and the page may read it: choose a new number here and in the page`);
const body = bodyOf("Male_Adult_08"),
  names = keptOf(body.names),
  kept = names.map((n) => body.names.indexOf(n)),
  draw = paddler(body),
  acts = {},
  rows = [];
for (const [kind, { over }] of Object.entries(boats))
  for (const act of ["rest", "takes", "pulls", "lays", ...(over ? ["over"] : [])])
    for (const side of boats[kind].tool === "oars" ? [1] : [1, -1]) {
      const count = act === "rest" ? 1 : frames[act] + 1;
      acts[`${kind} ${act} ${side > 0 ? "left" : "right"}`] = [rows.length, count, 0, 0];
      for (let k = 0; k < count; k += 1) {
        const made = draw(kind, act, side, k / Math.max(1, count - 1));
        off.push(made.off);
        rows.push(kept.flatMap((q) => cell(body, made.pose, q).map(half)));
      }
    }
const { hands } = JSON.parse(readFileSync(`${folk}/me-stances-1.json`, "utf8"));
writeFileSync(`${out}/${HIS}.bones`, Uint16Array.from(rows.flat()));
writeFileSync(
  `${out}/${HIS}.json`,
  JSON.stringify({ id: "me", poses: HIS, bones: names, frames: rows.length, hands, acts }),
);
console.log(
  HIS,
  rows.length,
  "rows",
  rows.length * kept.length * 24,
  "bytes, palms off the shaft at most",
  Math.max(...off).toFixed(3),
);
const made = Object.fromEntries(
  Object.entries(boats).flatMap(([kind, { tool, beat }]) => {
    const two = tools[tool].ends === 2,
      n = frames.pulls * (two ? 2 : 1);
    return (tool === "single" ? [0, 1] : [0]).map((who) => [
      lessonOf(kind, who),
      { kind, who, frames: n, fps: +(n / (beat * (two ? 2 : 1))).toFixed(3), speed: 0 },
    ]);
  }),
);
lesson(
  CREWS,
  folk,
  out,
  {},
  made,
  (one) => {
    const sort = Object.keys(sizes).find((s) => one.names && Math.abs(sizes[s] - sizeOf(one)) < 0.002),
      paddles = paddler(one),
      when = { side: 1, u: 0 };
    if (!sort) throw new Error(`no size in strokes.json for a body of ${sizeOf(one)}`);
    return {
      pose: (act, k) => {
        const { kind, who, frames: n } = made[act],
          { side, u } = strokeAt(kind, who, k / n, when);
        return paddles(kind, "pulls", side, u).pose;
      },
    };
  },
  "grown",
);
