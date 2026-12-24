import { readFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";

export const PEOPLE = "/Users/sean/Developer/ottawa-3000/.claude/worktrees/u-things/build/unreal/people";
const LOOSE = ["thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball", "lid"];
export const bodyOf = (id) => {
  const { bones: names, parents, poses } = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")), at = [], turn = [];
  poses.forEach((p, k) => {
    const t = new Vector3(p[0], p[1], p[2]), q = new Quaternion(p[3], p[4], p[5], p[6]).normalize(), up = parents[k];
    if (up >= 0) { t.applyQuaternion(turn[up]).add(at[up]); q.premultiply(turn[up]); }
    at.push(t);
    turn.push(q);
  });
  return { names, parents, rest: at.map((p) => new Vector3(p.x, p.z, p.y).multiplyScalar(0.01)) };
};
export const keptOf = (names) => names.filter((n) => n !== "root" && !LOOSE.filter((w) => w !== "lid").some((w) => n.includes(w)));
export const half = (v) => { const x = new Uint32Array(new Float32Array([v]).buffer)[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13); };
