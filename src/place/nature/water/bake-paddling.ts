import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "../../../life/people/body.ts";
import { lesson } from "../../../life/people/held-pose-baker.ts";
import { cell } from "../../../life/people/pose.ts";
import {
  type Act,
  boats,
  frames,
  isPaddled,
  lessonOf,
  type Paddled,
  type Side,
  sizes,
  strokeAt,
  tools,
} from "./paddle-rules.ts";
import { paddler, sizeOf } from "./paddling-poses.ts";

const [folk, out] = process.argv.slice(2),
  HIS = "me-paddle-2",
  CREWS = "paddle-2",
  off: number[] = [];
if (existsSync(`${out}/${HIS}.json`))
  throw new Error(`${HIS} is there already and the page may read it: choose a new number here and in the page`);
const body = bodyOf("Male_Adult_08"),
  names = keptOf(body.names),
  kept: number[] = names.map((n: string) => body.names.indexOf(n)),
  draw = paddler(body),
  acts: Record<string, number[]> = {},
  rows: number[][] = [];
for (const [kind, { over }] of Object.entries(boats)) {
  if (!isPaddled(kind)) throw new Error("no boat");
  const moves: Exclude<Act, "stows">[] = ["rest", "takes", "pulls", "lays"];
  if (over) moves.push("over");
  for (const act of moves) {
    const sides: Side[] = boats[kind].tool === "oars" ? [1] : [1, -1];
    for (const side of sides) {
      const count = act === "rest" ? 1 : frames[act] + 1;
      acts[`${kind} ${act} ${side > 0 ? "left" : "right"}`] = [rows.length, count, 0, 0];
      for (let k = 0; k < count; k += 1) {
        const made = draw(kind, act, side, k / Math.max(1, count - 1));
        off.push(made.off);
        rows.push(kept.flatMap((q) => cell(body, made.pose, q).map(half)));
      }
    }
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
const made: Record<string, { kind: Paddled; who: number; frames: number; fps: number; speed: number }> =
  Object.fromEntries(
    Object.entries(boats).flatMap(([kind, { tool, beat }]) => {
      if (!isPaddled(kind)) throw new Error("no boat");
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
      when: { side: Side; u: number } = { side: 1, u: 0 };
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
