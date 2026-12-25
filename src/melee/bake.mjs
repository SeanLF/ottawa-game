import { existsSync, writeFileSync } from "node:fs";
import { Vector3 } from "three";
import { bodyOf, half, keptOf } from "../people/body.mjs";
import { MINE } from "../people/mine.ts";
import { cell } from "../people/pose.ts";
import { ACTS, player } from "../people/swings.ts";

/** His own upper body in the recorded swings of the courts, seen from his hips, so that his legs can walk under it. Run: node src/melee/bake.mjs <folder of the models> */
const [out] = process.argv.slice(2), NAME = "me-swings-1", body = bodyOf(MINE.person), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), hips = body.names.indexOf("pelvis"), round = (list) => list.map((q) => +q.toFixed(4));
if (existsSync(`${out}/${NAME}.json`)) throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in src/melee/body.ts`);
const legs = new Set(["pelvis", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r"]), upper = kept.flatMap((b, k) => (legs.has(body.names[b]) ? [] : [k])), own = player(body), acts = {}, rows = [], mounts = [];
for (const name of ["ready", "forehand", "backhand"]) {
  const { frames, fps } = ACTS[name];
  acts[name] = [mounts.length, frames, +fps.toFixed(3)];
  for (let f = 0; f < frames; f += 1) {
    const { pose, racket } = own.pose(name, f), from = pose.at[hips];
    for (const k of upper) rows.push(...cell(body, pose, kept[k]).map((v, q) => (q % 4 === 3 ? v - from.getComponent((q - 3) / 4) : v)));
    mounts.push(round([racket[0] - from.x, racket[1] - from.y, racket[2] - from.z, ...racket.slice(3)]));
  }
}
const rest = (name) => body.rest[body.names.indexOf(name)], eye = rest("eye_l").clone().add(rest("eye_r")).multiplyScalar(0.5);
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(rows.map(half)));
writeFileSync(`${out}/${NAME}.json`, JSON.stringify({ bones: kept.map((b) => body.names[b]), upper, hips: round(rest("pelvis").toArray()), eye: round(eye.toArray()), acts, meets: { forehand: own.contact("forehand").frame, backhand: own.contact("backhand").frame }, mounts }));
console.log(upper.length, "bones", mounts.length, "rows", rows.length * 2, "bytes", new Vector3(...mounts[0]).toArray(), eye.toArray());
