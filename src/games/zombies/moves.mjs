import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import { writer } from "../../../glb.mjs";
import { bodyOf, half, keptOf, PEOPLE } from "../../people/body.mjs";
import { MINE } from "../../people/mine.ts";
import { rig } from "../../people/pose.ts";
import { io } from "../../people/source.mjs";
import { armed } from "./grip.ts";
import { library, yaw } from "./recorded.mjs";

/** Motion with a gun from Mesh2Motion (CC0), put on his body: how each bone is turned in every picture, so that the page can mix them. The bones of the recording give the ways of the limbs, his own arms their length, and the hands close on the gun as in grip.ts. Run: node src/games/zombies/moves.mjs <folder of the models> <folder of the recordings> [short | long] */
const [out, from, holds = "short"] = process.argv.slice(2), NAME = `me-guns-3-${holds}`, ARMS = `arms-5-${holds}`, FPS = 30, HANGS = 0.5;
for (const file of [`${NAME}.json`, `${NAME}.bones`, `${ARMS}.glb`]) if (existsSync(`${out}/${file}`)) throw new Error(`${file} is there already and the page may read it: choose a new name here and in the game`);
const { level, acts } = JSON.parse(readFileSync(new URL("./takes.json", import.meta.url), "utf8"))[holds], body = bodyOf(MINE.person), { of, rest, arm, start } = rig(body), read = library(from), one = () => new Quaternion();
const { held, moved, size } = armed(body, holds), grips = Object.fromEntries(["l", "r"].map((s) => { const m = moved[of(`hand_${s}`)]; return [s, { hold: new Quaternion().setFromRotationMatrix(m), wrist: rest(`hand_${s}`).clone().applyMatrix4(m).sub(held) }]; }));
const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }, mean = (list) => list.reduce((a, q, k) => a.slerp(q, 1 / (k + 1)), list[0].clone()), middle = (list) => list.reduce((a, p) => a.add(p), new Vector3()).divideScalar(list.length);
const round = (list) => list.map((q) => +q.toFixed(4));
const UPPER = /^(mid|chest|neck|head|clavicle|upperarm|lowerarm|hand)/;
/** The pictures of a take. `over`: from the waist up he is another take, and sways with this one as far as `bobs`. A `cycle` is played three times, so that a whole stride with room at both ends lies in it. */
const pictures = async ({ take, first = 0, last, over, cycle }) => {
  const own = await read(take), list = Array.from({ length: (last ?? own.frames - 1) - first + 1 }, (_, k) => own.at(first + k)), top = over && (await pictures(over)).list, calm = mean(list.map((p) => p.chest.q)).invert();
  const both = !top ? list : list.map((p, k) => { const u = top[k % top.length], bob = one().slerp(p.chest.q.clone().multiply(calm), over.bobs); return Object.fromEntries(Object.entries(p).map(([n, o]) => [n, UPPER.test(n) ? { p: u[n].p.clone().sub(u.chest.p).applyQuaternion(bob).add(p.chest.p), q: bob.clone().multiply(u[n].q) } : o])); });
  return { ...own, list: cycle ? [0, 1, 2].flatMap(() => both.slice(0, -1)) : both };
};
const hangs = (p, s) => p.chest.q.clone().invert().multiply(p[`clavicle_${s}`].q);
/** How the recorded hand lay on the gun: between two takes the man took hold of it anew. */
const reference = async (row) => { const { list } = await pictures(row), hand = mean(list.map((p) => p.hand_r.q)), gun = (p) => p.hand_r.q.clone().multiply(hand.clone().invert()), left = list.map((p) => { const g = gun(p).invert(); return { p: p.hand_l.p.clone().sub(p.hand_r.p).applyQuaternion(g), q: g.multiply(p.hand_l.q) }; }); return { gun, p: middle(left.map((l) => l.p)), q: mean(left.map((l) => l.q)) }; };
const usual = await reference(level);
const kept = keptOf(body.names).map((n) => body.names.indexOf(n)), names = kept.map((b) => body.names[b]), above = kept.map((b) => { let up = body.parents[b]; while (up >= 0 && !kept.includes(up)) up = body.parents[up]; return kept.indexOf(up); });
/** One picture on his body. `soles`: his feet stay where they are. `sways`: how much of the wavering of the gun is kept, for the man who was recorded aimed at nothing. `both`: the left hand stays on the gun, wherever it lay on the one he had. `lifts` and `dips`: degrees by which the arms go up and the muzzle down, `near`: how far out the hands are of what they were. `belt`: 1 with the gun at his belt and the left hand off it, 0 when it is out. */
const tilted = (degrees) => one().setFromAxisAngle(new Vector3(1, 0, 0), (degrees * Math.PI) / 180), BELT = { dips: 86, right: [-0.1, -0.82, -0.04], left: [-0.06, -0.72, 0.36], out: [-0.14, 0.05, 0.12] };
const posed = (p, { hangs: loose, tall, sole }, ref, soles, { sways = 1, both = false, lifts = 0, near = 1, dips = 0 } = {}, belt = 0) => {
  const now = start(), scale = rest("pelvis").y / tall, chain = [p.pelvis.q, p.low.q, p.mid.q, p.chest.q], own = ref.gun(p), raise = tilted(-lifts), g = tilted(dips + (BELT.dips - dips) * belt).multiply(one().slerp(own, sways)), feet = soles ? middle([soles.l, soles.r]).setY(0) : middle([p.foot_l.p, p.foot_r.p]).setY(0);
  now.trunk(p.pelvis.p.clone().sub(feet).multiplyScalar(scale).setY(rest("pelvis").y + (p.pelvis.p.y - tall) * scale), p.pelvis.q, (share) => { const t = share * 3, k = Math.min(2, Math.floor(t)); return chain[k].clone().slerp(chain[k + 1], t - k); });
  now.head(p.head.q);
  for (const s of ["l", "r"]) {
    const clavicle = of(`clavicle_${s}`), upper = of(`upperarm_${s}`), chest = now.turn[of("spine_05")];
    now.turn[clavicle].copy(chest).multiply(hangs(p, s)).multiply(one().slerp(hangs(loose, s), HANGS).invert());
    now.at[upper].copy(body.rest[upper]).sub(body.rest[clavicle]).applyQuaternion(now.turn[clavicle]).add(now.at[clavicle]);
  }
  const bend = (s) => { const [a, b, c] = ["upperarm", "lowerarm", "hand"].map((n) => p[`${n}_${s}`].p), way = c.clone().sub(a).normalize(), pole = b.clone().sub(a); return pole.addScaledVector(way, -pole.dot(way)).normalize().addScaledVector(new Vector3(s === "l" ? 0.3 : -0.3, -1, -0.1), 0.12).applyQuaternion(raise).add(new Vector3(0, 0, s === "r" ? -belt : 0)); };
  const reach = (s, wrist) => { const shoulder = now.at[of(`upperarm_${s}`)], way = wrist.clone().sub(shoulder), most = (arm(s)[0] + arm(s)[1]) * 0.99; return way.length() > most ? shoulder.clone().add(way.setLength(most)) : wrist; };
  const [up, fore] = arm("r"), limb = (a, b) => p[b].p.clone().sub(p[a].p).normalize(), shoulder = (s) => now.at[of(`upperarm_${s}`)].clone(), spot = ([x, y, z]) => new Vector3(x, y, z).multiplyScalar(up + fore), right = reach("r", shoulder("r").add(limb("upperarm_r", "lowerarm_r").multiplyScalar(up).addScaledVector(limb("lowerarm_r", "hand_r"), fore).applyQuaternion(raise).multiplyScalar(near).lerp(spot(BELT.right), belt).addScaledVector(spot(BELT.out), Math.sin(Math.PI * belt))));
  now.hand("r", -1, g.clone().multiply(grips.r.hold), right, bend("r"));
  const grip = right.clone().sub(grips.r.wrist.clone().applyQuaternion(g)), free = own.clone().invert(), gap = p.hand_l.p.clone().sub(p.hand_r.p).applyQuaternion(free).sub(ref.p).multiplyScalar(both ? 0 : size), roll = both ? one() : free.clone().multiply(p.hand_l.q).multiply(ref.q.clone().invert()), left = reach("l", grips.l.wrist.clone().add(gap).applyQuaternion(g).add(grip).lerp(shoulder("l").add(spot(BELT.left)), smooth(belt * 2 - 0.4)));
  now.hand("l", 1, g.clone().multiply(roll).multiply(grips.l.hold), left, bend("l"));
  for (const s of ["l", "r"]) { const ankle = (soles ? soles[s] : p[`foot_${s}`].p).clone().sub(feet), knee = limb(`thigh_${s}`, `calf_${s}`), flat = soles ? yaw(soles.ways[s]) : p[`foot_${s}`].q; now.step(s, ankle.multiplyScalar(scale).setY(rest(`foot_${s}`).y + Math.max(0, ankle.y - sole) * scale), flat, knee); }
  const hand = now.turn[of("hand_l")], upright = g.clone().invert(), wrist = now.at[of("hand_l")].clone().sub(grip).applyQuaternion(upright);
  return { turns: kept.map((b) => now.turn[b].clone()), hips: now.at[of("pelvis")].clone(), left: wrist, roll: upright.clone().multiply(hand), stretch: right.distanceTo(now.at[of("upperarm_r")]) / (up + fore), foot: p.foot_l.p.z - p.foot_r.p.z };
};
const between = (a, b, t) => ({ turns: a.turns.map((q, k) => q.clone().slerp(b.turns[k], t)), hips: a.hips.clone().lerp(b.hips, t), left: a.left.clone().lerp(b.left, t), roll: a.roll.clone().slerp(b.roll, t) });
/** A piece that begins as it ends: its last pictures go over into those before its first. */
const looped = (list, first, count, loops) => Array.from({ length: count }, (_, k) => { const t = smooth((k - (count - loops)) / loops); return t > 0 ? between(list[first + k], list[first + k - count], t) : list[first + k]; });
/** Where the left foot is furthest ahead, twice: one step of each foot lies between. */
const strides = (list, room) => { const tops = list.flatMap((p, k) => (k >= 3 && k < list.length - 3 && p.foot > 0.2 && [-3, -2, -1, 1, 2, 3].every((d) => list[k + d].foot <= p.foot) ? [k] : [])).filter((k, n, all) => !n || k - all[n - 1] > 12); const at = tops.findIndex((k, n) => k >= room && tops[n + 1]); if (at < 0) throw new Error(`no whole stride in ${list.map((p) => p.foot.toFixed(2)).join(" ")}`); return [tops[at], tops[at + 1] - tops[at]]; };
const rows = [], table = {};
const add = (name, list) => { table[name] = [rows.length, list.length]; rows.push(...list); };
for (const [name, act] of Object.entries(acts)) {
  const got = await pictures(act), ref = act.level ? await reference(act.level) : usual, soles = act.stands ? { ...Object.fromEntries(["l", "r"].map((s) => [s, middle(got.list.map((p) => p[`foot_${s}`].p.clone().setY(got.sole)))])), ways: Object.fromEntries(["l", "r"].map((s) => { const v = middle(got.list.map((p) => p[`ball_${s}`].p.clone().sub(p[`foot_${s}`].p))); return [s, Math.atan2(v.x, v.z)]; })) } : null;
  const list = act.belt ? Array.from({ length: act.belt }, (_, k) => posed(got.list[0], got, ref, soles, act, 1 - smooth(k / (act.belt - 1)))) : got.list.map((p) => posed(p, got, ref, soles, act));
  if (act.cycle) { const [first, count] = strides(list, act.loops); add(name, looped(list, first, count, act.loops)); }
  else if (act.adds) { const still = list[0]; add(name, list.map((p) => ({ ...p, turns: p.turns.map((q, k) => q.clone().multiply(still.turns[k].clone().invert())), hips: p.hips.clone().sub(still.hips) }))); }
  else add(name, act.loops ? looped(list, act.loops, list.length - act.loops, act.loops) : list);
  const [begin, many] = table[name], ways = rows.slice(begin, begin + many).map((p) => new Vector3(0, 0, 1).applyQuaternion(act.adds ? p.turns[names.indexOf("hand_r")] : p.turns[names.indexOf("hand_r")].clone().multiply(grips.r.hold.clone().invert()))), way = middle(ways).normalize();
  console.log(name, table[name], "gun", round(way.toArray()), "strays", (Math.max(...ways.map((w) => w.angleTo(way))) * 180 / Math.PI).toFixed(1), "degrees, arm", Math.min(...list.map((p) => p.stretch)).toFixed(2), Math.max(...list.map((p) => p.stretch)).toFixed(2), "left hand off the grip", round([Math.min(...list.map((p) => p.left.distanceTo(grips.l.wrist))), Math.max(...list.map((p) => p.left.distanceTo(grips.l.wrist)))]));
}
/** Standing with the gun low: the middle of a low stride, with the breath of the man who stood and aimed. */
{ const [low, many] = table.low, [aim, count] = table.aim, take = (from, n) => rows.slice(from, from + n), still = names.map((_, k) => mean(take(low, many).map((p) => p.turns[k]))), calm = names.map((_, k) => mean(take(aim, count).map((p) => p.turns[k]))), mid = { hips: rows[aim].hips, left: middle(take(low, many).map((p) => p.left)), roll: mean(take(low, many).map((p) => p.roll)) }; add("rest", take(aim, count).map((p) => ({ ...mid, turns: p.turns.map((q, k) => q.clone().multiply(calm[k].clone().invert()).multiply(still[k])) }))); }
const cells = rows.flatMap((p) => [...p.turns.flatMap((q) => q.toArray()), ...p.hips.toArray(), ...p.left.toArray(), ...p.roll.toArray()]), wide = cells.length / rows.length, hold = grips.r.hold.clone().invert(), eye = rest("eye_l").clone().add(rest("eye_r")).multiplyScalar(0.5);
if (cells.some((v) => !Number.isFinite(v))) throw new Error("a number is missing");
writeFileSync(`${out}/${NAME}.bones`, new Uint16Array(cells.map(half)));
writeFileSync(`${out}/${NAME}.json`, JSON.stringify({ fps: FPS, wide, acts: table, bones: names, above, rest: kept.flatMap((b) => round(body.rest[b].toArray())), mount: [...round(grips.r.wrist.clone().negate().applyQuaternion(hold).toArray()), ...round(hold.toArray())], eye: round(eye.toArray()), hands: ["l", "r"].flatMap((s) => { const at = rest(`middle_01_${s}`), f = rest(`middle_03_${s}`).clone().sub(at).normalize(), a = rest(`index_01_${s}`).clone().sub(rest(`pinky_01_${s}`)), n = f.clone().cross(a).multiplyScalar(s === "l" ? 1 : -1).normalize(); return [at, f, n].map((p) => round(p.toArray())); }) }));

/** His bare arms for his own eyes: they hang on eight bones, and the fingers are closed already. */
const { parts } = JSON.parse(readFileSync(`${PEOPLE}/bound/${MINE.person}.json`, "utf8")), skin = parts.find((p) => p.slot.endsWith("_body")), FINGER = /^(thumb|index|middle|ring|pinky)/, LIMB = /^(upperarm|lowerarm|hand)/, limbs = names.flatMap((n, k) => (/^(clavicle|upperarm|lowerarm|hand)_/.test(n) ? [k] : [])), spots = new Map(), at = [], up = [], uv = [], joints = [], shares = [], index = [];
const homes = body.names.map((n, b) => { const s = n.at(-1), hand = of(`hand_${s}`); if (FINGER.test(n)) return { bone: limbs.indexOf(kept.indexOf(hand)), bent: moved[hand].clone().invert().multiply(moved[b]) }; let own = b; while (own >= 0 && !limbs.includes(kept.indexOf(own))) own = body.parents[own]; return own < 0 ? null : { bone: limbs.indexOf(kept.indexOf(own)), bent: new Matrix4() }; }), share = (k) => skin.bones[k].reduce((a, b, q) => a + (FINGER.test(body.names[b]) || LIMB.test(body.names[b]) ? skin.weights[k][q] : 0), 0);
for (const t of skin.t) {
  if (t.some((k) => share(k) < 0.6)) continue;
  for (const k of t) {
    if (!spots.has(k)) {
      const p = new Vector3(), n = new Vector3(), v = new Vector3(skin.v[k][0], skin.v[k][2], skin.v[k][1]).multiplyScalar(0.01), w = new Vector3(skin.n[k][0], skin.n[k][2], skin.n[k][1]), on = new Map(), sum = skin.bones[k].reduce((a, b, q) => a + (homes[b] ? skin.weights[k][q] : 0), 0);
      skin.bones[k].forEach((b, q) => { const by = skin.weights[k][q] / sum, home = homes[b]; if (!by || !home) return; p.addScaledVector(v.clone().applyMatrix4(home.bent), by); n.addScaledVector(w.clone().transformDirection(home.bent), by); on.set(home.bone, (on.get(home.bone) ?? 0) + by); });
      const best = [...on].sort((a, b) => b[1] - a[1]).slice(0, 4), all = best.reduce((a, [, s]) => a + s, 0);
      spots.set(k, at.length / 3);
      at.push(...p.toArray());
      up.push(...n.normalize().toArray());
      uv.push((Math.min(0.999, Math.max(0.001, skin.uv[k][0])) * 1024) / 1536, Math.min(0.999, Math.max(0.001, skin.uv[k][1])));
      for (let q = 0; q < 4; q += 1) { joints.push(best[q]?.[0] ?? 0); shares.push(best[q] ? best[q][1] / all : 0); }
    }
    index.push(spots.get(k));
  }
}
console.log(`arms ${await writer(io, false)(`${out}/${ARMS}.glb`, at, up, { TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false], JOINTS_0: ["VEC4", 4, Uint8Array, joints, false], WEIGHTS_0: ["VEC4", 4, Float32Array, shares, false] }, index)} triangles`, new Box3().setFromArray(at), `on ${limbs.map((k) => names[k]).join(" ")}`);
console.log(rows.length, "rows of", wide, "numbers,", cells.length * 2, "bytes");
