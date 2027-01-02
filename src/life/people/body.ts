import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Quaternion, Vector3 } from "three";
import type { Body } from "./pose.ts";

interface Bound {
  bones: string[];
  parents: number[];
  poses: number[][];
  parts: { slot: string; v: number[][] }[];
}
export interface Skull {
  at: number[];
  size: number[];
}
const WORKSHOP = process.env.OTTAWA_WORKSHOP ?? join(homedir(), "Developer/ottawa-workshop");
export const PEOPLE = join(WORKSHOP, "source/build/unreal/people");
const LOOSE = ["thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball", "lid"];
export const bodyOf = (id: string): Body => {
  const { bones: names, parents, poses }: Bound = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")),
    at: Vector3[] = [],
    turn: Quaternion[] = [];
  poses.forEach((p, k) => {
    const t = new Vector3(p[0], p[1], p[2]),
      q = new Quaternion(p[3], p[4], p[5], p[6]).normalize(),
      up = parents[k];
    if (up >= 0) {
      t.applyQuaternion(turn[up]).add(at[up]);
      q.premultiply(turn[up]);
    }
    at.push(t);
    turn.push(q);
  });
  return { names, parents, rest: at.map((p) => new Vector3(p.x, p.z, p.y).multiplyScalar(0.01)) };
};
export const keptOf = (names: string[]): string[] =>
  names.filter((n) => n !== "root" && !LOOSE.filter((w) => w !== "lid").some((w) => n.includes(w)));
export const half = (v: number): number => {
  const x = new Uint32Array(new Float32Array([v]).buffer)[0],
    s = (x >>> 16) & 0x8000,
    e = ((x >>> 23) & 0xff) - 112,
    m = x & 0x7fffff;
  return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13);
};
export const skullOf = (id: string, body: Body): Skull => {
  const { parts }: Bound = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")),
    eye = body.rest[body.names.indexOf("eye_l")],
    head = body.rest[body.names.indexOf("head")],
    own = parts
      .filter((p) => /head|opacity/.test(p.slot))
      .flatMap((p) => p.v)
      .map(([x, y, z]) => [x / 100, z / 100, y / 100])
      .filter((p) => p[1] > eye.y + 0.035);
  const most = (list: number[], share: number) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)],
    front = most(
      own.map((p) => p[2]),
      0.99,
    ),
    back = most(
      own.map((p) => p[2]),
      0.02,
    ),
    top = most(
      own.map((p) => p[1]),
      0.99,
    ),
    wide = most(
      own.map((p) => Math.abs(p[0])),
      0.97,
    ),
    y = eye.y + 0.04,
    deep = Math.min(0.105, (front - back) / 2);
  return {
    at: [0, y - head.y, front - deep - head.z].map((v) => +v.toFixed(3)),
    size: [wide, top - y, deep].map((v) => +v.toFixed(3)),
  };
};
