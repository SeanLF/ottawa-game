import { existsSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";
import { bodyOf, half, keptOf } from "../people/body.mjs";
import { cell, rig } from "../people/pose.ts";
import { STICK } from "./stick.ts";

/** Bakes how he flies: `node src/fly/poses.mjs <folk folder>`. The numbers are metres in his own frame: x to his left, y up, z ahead. */
const [folk] = process.argv.slice(2), TAKE = 1, NAME = `me-fly-${TAKE}`, body = bodyOf("Male_Adult_08"), { rest, arm, start, grip } = rig(body), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), RAD = Math.PI / 180;
if (existsSync(`${folk}/${NAME}.bones`) && !process.argv.includes("--again")) throw new Error(`${NAME} is there already and the page may read it: choose a new number here and in the page`);
const v = (x, y, z) => new Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, between = (a, b, t) => a.clone().lerp(b, t), pitch = (deg) => new Quaternion().setFromAxisAngle(v(1, 0, 0), deg * RAD), SIDES = [["l", 1], ["r", -1]];
const reached = (now, s, sign, { hold, wrist }, pole) => { const from = now.at[body.names.indexOf(`upperarm_${s}`)], way = wrist.clone().sub(from), most = (arm(s)[0] + arm(s)[1]) * 0.985; now.hand(s, sign, hold, way.length() > most ? from.clone().add(way.setLength(most)) : wrist, pole); };
const stretched = (t) => {
  const now = start(), swing = mix(8, 172, t) * RAD, reach = mix(0.5, 0.545, t);
  now.trunk(rest("pelvis").clone(), pitch(mix(-2, 4, t)), (share) => pitch(mix(-2 - 3 * share, 4 - 14 * share, t)));
  now.head(pitch(mix(2, -58, t)));
  for (const [s, sign] of SIDES) {
    const way = v(sign * mix(0.42, -0.14, t), -Math.cos(swing), Math.sin(swing)).normalize(), from = now.at[body.names.indexOf(`upperarm_${s}`)];
    reached(now, s, sign, grip(s, sign, from.clone().addScaledVector(way, reach), way.clone().add(v(0, 0, mix(0.15, 0, t))).normalize(), between(v(0, 0, 1), v(-sign, 0, 0), Math.min(1, t * 2))), v(sign, 0, mix(-0.9, -0.2, t)));
    const bent = s === "r" ? v(-0.1, 0.47, 0.1) : v(0.1, 0.14, -0.03);
    now.step(s, between(bent, v(sign * 0.055, 0.1, -0.05), t), pitch(mix(s === "r" ? 48 : 34, 66, t)), v(sign * 0.15, 0.1, 1));
  }
  return now.pose;
};
const astride = (t) => {
  const now = start(), lean = mix(24, 52, t);
  now.trunk(v(0, STICK + 0.1, -0.05), pitch(lean * 0.6), (share) => pitch(lean * (0.6 + 0.4 * share)));
  now.head(pitch(mix(4, 8, t)));
  for (const [s, sign] of SIDES) {
    reached(now, s, sign, grip(s, sign, v(sign * 0.012, STICK + 0.02, sign > 0 ? 0.5 : 0.39), v(-sign * 0.85, -0.55, 0.25).normalize(), v(0, 0.1, 1)), v(sign * 0.9, -0.5, -0.3));
    now.step(s, v(sign * 0.1, mix(0.46, 0.56, t), mix(-0.36, -0.52, t)), pitch(mix(46, 70, t)), v(sign * 0.35, 0.1, 1));
  }
  return now.pose;
};
const falling = (first) => {
  const now = start();
  now.trunk(rest("pelvis").clone(), pitch(8), (share) => pitch(8 + 10 * share));
  now.head(pitch(24));
  for (const [s, sign] of SIDES) {
    const high = (s === "l") === first, way = high ? v(sign * 0.55, 0.8, 0.2) : v(sign * 0.95, 0.1, 0.3), from = now.at[body.names.indexOf(`upperarm_${s}`)];
    way.normalize();
    reached(now, s, sign, grip(s, sign, from.clone().addScaledVector(way, 0.5), way, v(-sign * 0.3, 0.6, 1)), v(sign * 0.2, -1, -0.4));
    now.step(s, high ? v(sign * 0.2, 0.2, -0.28) : v(sign * 0.2, 0.42, 0.24), pitch(high ? 50 : 10), v(sign * 0.3, 0.1, 1));
  }
  return now.pose;
};
const acts = { arms: Array.from({ length: 9 }, (_, k) => stretched(k / 8)), broom: Array.from({ length: 5 }, (_, k) => astride(k / 4)), falls: [falling(true), falling(false)] }, all = Object.values(acts).flat(), rows = {};
let first = 0;
for (const [name, list] of Object.entries(acts)) { rows[name] = [first, list.length, 0, 0]; first += list.length; }
const cells = Uint16Array.from(all.flatMap((p) => kept.flatMap((k) => cell(body, p, k).map(half))));
writeFileSync(`${folk}/${NAME}.bones`, cells);
writeFileSync(`${folk}/${NAME}.json`, JSON.stringify({ id: "me", poses: NAME, bones: kept.length, frames: all.length, acts: rows }));
console.log(NAME, all.length, "poses", cells.byteLength, "bytes, sharpest knee and elbow", ...Object.entries(acts).map(([n, l]) => `${n} ${l.map(({ bend }) => `${Math.round(bend.knee / RAD)}/${Math.round(bend.elbow / RAD)}`).join(" ")}`));
