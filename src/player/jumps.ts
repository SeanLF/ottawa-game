import { existsSync, writeFileSync } from "node:fs";
import type { Quaternion, Vector3 } from "three";
import { onto } from "../games/zombies/onto.ts";
import { facing, library, yaw } from "../games/zombies/recorded.ts";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { MINE } from "../people/mine.ts";
import takes from "./jumps.json" with { type: "json" };

const [out, from] = process.argv.slice(2),
  NAME = "me-jumps-1";
for (const file of [`${NAME}.json`, `${NAME}.bones`])
  if (existsSync(`${out}/${file}`))
    throw new Error(`${file} is there already and the page may read it: choose a new name here and in jumper.ts`);
interface JumpTake {
  take: string;
  first: number;
  last: number;
  faces: number | "ahead";
  hips?: number;
}
interface Posed {
  turns: Quaternion[];
  hips: Vector3;
  at: Vector3[];
}
type Take = Awaited<ReturnType<ReturnType<typeof library>>>;
type Recorded = Parameters<ReturnType<typeof onto>>[0];
const body = bodyOf(MINE.person),
  of = (name: string): number => body.names.indexOf(name),
  read = library(from),
  kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
  names = kept.map((b) => body.names[b]),
  above = kept.map((b) => {
    let up = body.parents[b];
    while (up >= 0 && !kept.includes(up)) up = body.parents[up];
    return kept.indexOf(up);
  });
const round = (list: number[]): number[] => list.map((q) => +q.toFixed(4));
const put = onto(body);
const posed = (p: Recorded, own: Take, middle: Vector3, lift: number): Posed => {
  const now = put(p, own, middle, lift);
  return {
    turns: kept.map((b) => now.turn[b].clone().normalize()),
    hips: now.at[of("pelvis")].clone(),
    at: kept.map((b) => now.at[b].clone()),
  };
};
const turnedBy = (p: Recorded, q: Quaternion): Recorded =>
  Object.fromEntries(
    Object.entries(p).map(([n, o]) => [n, { p: o.p.clone().applyQuaternion(q), q: q.clone().multiply(o.q) }]),
  );
const stood = (await read("idle-a")).at(0),
  rows: Posed[] = [],
  acts: Record<string, [number, number]> = {};
for (const [name, { take, first, last, faces, hips }] of Object.entries(takes) as [string, JumpTake][]) {
  const own = await read(take),
    straight = yaw(faces === "ahead" ? 0 : -facing(own.at(faces))),
    middle = stood.foot_l.p.clone().add(stood.foot_r.p).multiplyScalar(0.5).setY(0).applyQuaternion(straight);
  acts[name] = [rows.length, last - first + 1];
  for (let k = first; k <= last; k += 1) {
    const p = turnedBy(own.at(k), straight);
    rows.push(posed(p, own, middle, hips ? hips - p.pelvis.p.y : 0));
  }
}
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray()]);
if (cells.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
for (const [name, [first, count]] of Object.entries(acts)) {
  const list = rows.slice(first, first + count),
    low = (s: string) => Math.min(...list.map((p) => p.at[names.indexOf(`foot_${s}`)].y)).toFixed(2);
  console.log(
    name,
    acts[name],
    "hips",
    Math.min(...list.map((p) => p.hips.y)).toFixed(2),
    Math.max(...list.map((p) => p.hips.y)).toFixed(2),
    "ankles from",
    low("l"),
    low("r"),
    "hands up to",
    Math.max(...list.map((p) => p.at[names.indexOf("hand_r")].y)).toFixed(2),
  );
}
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({
    fps: 30,
    wide: cells.length / rows.length,
    acts,
    bones: names,
    above,
    rest: kept.flatMap((b) => round(body.rest[b].toArray())),
  }),
);
console.log(rows.length, "rows,", cells.length * 2, "bytes");
