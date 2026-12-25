import { existsSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { facing, library, yaw } from "../games/zombies/recorded.mjs";
import { bodyOf, half, keptOf } from "../people/body.mjs";
import { MINE } from "../people/mine.ts";
import { rig } from "../people/pose.ts";
import takes from "./jumps.json" with { type: "json" };

/** Recorded jumps, falls and landings put on his body: how each bone is turned in every picture and where his hips are, so that jumper.ts can mix them. Run: node src/player/jumps.mjs <folder of the models> <folder of the recordings> */
const [out, from] = process.argv.slice(2), NAME = "me-jumps-1", HANGS = 0.5;
for (const file of [`${NAME}.json`, `${NAME}.bones`]) if (existsSync(`${out}/${file}`)) throw new Error(`${file} is there already and the page may read it: choose a new name here and in jumper.ts`);
const body = bodyOf(MINE.person), { of, rest, arm, start, grip } = rig(body), read = library(from), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), names = kept.map((b) => body.names[b]), above = kept.map((b) => { let up = body.parents[b]; while (up >= 0 && !kept.includes(up)) up = body.parents[up]; return kept.indexOf(up); });
const round = (list) => list.map((q) => +q.toFixed(4)), ZERO = new Vector3();
const hangs = (p, s) => p.chest.q.clone().invert().multiply(p[`clavicle_${s}`].q);
/** One picture on his body. The recording gives the ways of the limbs, his own bones their length. */
const posed = (p, { hangs: loose, tall, sole }, middle, lift) => {
  const now = start(), scale = rest("pelvis").y / tall, chain = [p.pelvis.q, p.low.q, p.mid.q, p.chest.q], hips = p.pelvis.p.clone().sub(middle).multiplyScalar(scale).setY(rest("pelvis").y + (p.pelvis.p.y + lift - tall) * scale);
  now.trunk(hips, p.pelvis.q, (share) => { const t = share * 3, k = Math.min(2, Math.floor(t)); return chain[k].clone().slerp(chain[k + 1], t - k); });
  now.head(p.head.q);
  for (const [s, sign] of [["l", 1], ["r", -1]]) {
    const clavicle = of(`clavicle_${s}`), upper = of(`upperarm_${s}`), limb = (a, b) => p[`${b}_${s}`].p.clone().sub(p[`${a}_${s}`].p).normalize(), [high, fore] = arm(s);
    now.turn[clavicle].copy(now.turn[of("spine_05")]).multiply(hangs(p, s)).multiply(new Quaternion().slerp(hangs(loose, s), HANGS).invert());
    now.at[upper].copy(body.rest[upper]).sub(body.rest[clavicle]).applyQuaternion(now.turn[clavicle]).add(now.at[clavicle]);
    const wrist = now.at[upper].clone().addScaledVector(limb("upperarm", "lowerarm"), high).addScaledVector(limb("lowerarm", "hand"), fore), way = wrist.clone().sub(now.at[upper]).normalize(), pole = limb("upperarm", "lowerarm");
    pole.addScaledVector(way, -pole.dot(way)).normalize().addScaledVector(new Vector3(sign * 0.3, -0.4, -1), 0.12);
    const turn = p[`hand_${s}`].q;
    now.hand(s, sign, grip(s, sign, ZERO, new Vector3(sign, 0, 0).applyQuaternion(turn), new Vector3(0, 0, 1).applyQuaternion(turn)).hold, wrist, pole);
    const [hip, knee, ankle] = ["thigh", "calf", "foot"].map((n) => p[`${n}_${s}`].p), down = ankle.clone().sub(hip).normalize(), front = knee.clone().sub(hip);
    now.step(s, ankle.clone().sub(middle).multiplyScalar(scale).setY(rest(`foot_${s}`).y + Math.max(0, ankle.y + lift - sole) * scale), p[`foot_${s}`].q, front.addScaledVector(down, -front.dot(down)).normalize().addScaledVector(new Vector3(sign * 0.1, 0, 1), 0.12));
  }
  return { turns: kept.map((b) => now.turn[b].clone().normalize()), hips, at: kept.map((b) => now.at[b].clone()) };
};
const turnedBy = (p, q) => Object.fromEntries(Object.entries(p).map(([n, o]) => [n, { p: o.p.clone().applyQuaternion(q), q: q.clone().multiply(o.q) }]));
const stood = (await read("mesh2motion", "idle-a")).at(0), rows = [], acts = {};
for (const [name, { take, first, last, faces, hips }] of Object.entries(takes)) {
  const own = await read("mesh2motion", take), straight = yaw(faces === "ahead" ? 0 : -facing(own.at(faces))), middle = stood.foot_l.p.clone().add(stood.foot_r.p).multiplyScalar(0.5).setY(0).applyQuaternion(straight);
  acts[name] = [rows.length, last - first + 1];
  for (let k = first; k <= last; k += 1) { const p = turnedBy(own.at(k), straight); rows.push(posed(p, own, middle, hips ? hips - p.pelvis.p.y : 0)); }
}
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray()]);
if (cells.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
for (const [name, [first, count]] of Object.entries(acts)) { const list = rows.slice(first, first + count), low = (s) => Math.min(...list.map((p) => p.at[names.indexOf(`foot_${s}`)].y)).toFixed(2); console.log(name, acts[name], "hips", Math.min(...list.map((p) => p.hips.y)).toFixed(2), Math.max(...list.map((p) => p.hips.y)).toFixed(2), "ankles from", low("l"), low("r"), "hands up to", Math.max(...list.map((p) => p.at[names.indexOf("hand_r")].y)).toFixed(2)); }
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(`${out}/${NAME}.json`, JSON.stringify({ fps: 30, wide: cells.length / rows.length, acts, bones: names, above, rest: kept.flatMap((b) => round(body.rest[b].toArray())) }));
console.log(rows.length, "rows,", cells.length * 2, "bytes");
