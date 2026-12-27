// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { bodyOf, half, keptOf } from "../people/body.ts";
import { cell, rig } from "../people/pose.ts";
import { handAt } from "./hold.ts";
import { DOES } from "./ranks.ts";

/** Bakes how a band marches: node src/parade/marching.ts <folder of the people> <out folder> <name> <who> [who ...]. Three acts for each: `-stands`, `-marks` on the spot, and `-walks`, the recorded walk with its left heel down at the first frame. The arms hang on the chest. `fits.json` says where that chest is. */
const [folk, out, name, ...who] = process.argv.slice(2),
  ROUND = 24,
  SORTS = { Male_Adult: "Male_Adult_08", Female_Adult: "Female_Adult_09" },
  LIFTS = 0.17,
  UPPER = 0.56;
const v = ([x, y, z]) => new Vector3(x, y, z),
  flat = ({ elements: e }) => [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]],
  at = (row, k) => new Matrix4().set(...row.slice(k * 12, k * 12 + 12), 0, 0, 0, 1);
if (existsSync(`${out}/${name}.json`))
  throw new Error(`${name} is there already and the page may read it: choose a new name here and in band.json`);
const index = JSON.parse(readFileSync(`${folk}/index.json`, "utf8")),
  acts = {},
  fits = {};
for (const [sort, id] of Object.entries(SORTS)) {
  const {
      acts: {
        walk: [first, count, fps, speed],
      },
      bones: wide,
    } = index.find((k) => k.id === id),
    body = bodyOf(id),
    kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
    names = kept.map((k) => body.names[k]),
    { rest, arm, start, grip, foot } = rig(body),
    spine = names.indexOf("spine_05"),
    shoulder = rest("upperarm_l"),
    size = (arm("l")[0] + arm("l")[1]) / UPPER;
  const raw = readFileSync(`${folk}/${id}.bones`),
    clips = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)),
    frame = (k) =>
      Array.from(
        clips.slice((first + (k % count)) * wide * 12, (first + (k % count) + 1) * wide * 12),
        DataUtils.fromHalfFloat,
      );
  const ankle = (row, s) =>
      rest(`foot_${s}`)
        .clone()
        .applyMatrix4(at(row, names.indexOf(`foot_${s}`))),
    strike = Array.from({ length: count }, (_, k) => ankle(frame(k), "l").z).reduce(
      (best, z, k, all) => (z > all[best] ? k : best),
      0,
    );
  const walk = Array.from({ length: ROUND }, (_, k) => {
    const u = strike + (k / ROUND) * count,
      a = frame(Math.floor(u)),
      b = frame(Math.floor(u) + 1),
      t = u % 1;
    return a.map((q, j) => q * (1 - t) + b[j] * t);
  });
  const still = (marks) =>
    Array.from({ length: ROUND }, (_, k) => {
      const now = start(),
        u = k / ROUND,
        sway = marks ? 0.012 * Math.sin(u * Math.PI * 2) : 0;
      now.trunk(
        rest("pelvis")
          .clone()
          .add(v([sway, -0.012, 0])),
        new Quaternion(),
        () => new Quaternion(),
      );
      now.head(new Quaternion());
      for (const [s, sign, from] of [
        ["l", 1, 0.5],
        ["r", -1, 0],
      ]) {
        const t = (u - from) * 2,
          up = marks && t > 0 && t < 1 ? Math.sin(t * Math.PI) ** 1.5 : 0,
          spot = rest(`foot_${s}`).clone(),
          hips = rest(`thigh_${s}`).x;
        spot.x = hips * 0.85;
        now.step(s, spot.add(v([0, up * LIFTS, up * 0.03])), foot(s, up * 0.5).turn, v([sign * 0.06, 0, 1]));
        const hang = v([sign * 0.1, -0.99, 0.06])
            .multiplyScalar((arm(s)[0] + arm(s)[1]) * 0.975)
            .add(rest(`upperarm_${s}`)),
          held = grip(s, sign, hang, v([0, -1, 0.05]), v([0, 0.05, 1]));
        now.hand(s, sign, held.hold, hang, v([sign * 0.4, 0, -1]));
      }
      return kept.flatMap((q) => cell(body, now.pose, q));
    });
  const worst = {};
  const armed = (row, does, beat) => {
    const chest = at(row, spine),
      done = [...row];
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const hand = handAt(does, sign, beat);
      if (!hand) continue;
      const now = start(),
        spot = v(hand.spot)
          .multiplyScalar(size)
          .add(v([0, shoulder.y, shoulder.z])),
        fingers = v(hand.fingers).normalize(),
        palm = v(hand.palm),
        face = palm.addScaledVector(fingers, -palm.dot(fingers)).normalize(),
        { hold, wrist } = grip(
          s,
          sign,
          spot,
          fingers,
          sign > 0 ? face.clone().cross(fingers) : fingers.clone().cross(face),
        );
      now.trunk(rest("pelvis").clone(), new Quaternion(), () => new Quaternion());
      const reach = wrist.clone().sub(rest(`upperarm_${s}`)),
        most = (arm(s)[0] + arm(s)[1]) * 0.985;
      worst[`${does} ${s}`] = Math.max(worst[`${does} ${s}`] ?? 0, +(reach.length() - most).toFixed(3));
      now.hand(
        s,
        sign,
        hold,
        reach.length() > most ? reach.setLength(most).add(rest(`upperarm_${s}`)) : wrist,
        v(hand.elbow),
      );
      names.forEach((bone, k) => {
        if (new RegExp(`^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_.*${s}$`).test(bone))
          done.splice(
            k * 12,
            12,
            ...flat(chest.clone().multiply(new Matrix4().set(...cell(body, now.pose, kept[k]), 0, 0, 0, 1))),
          );
      });
    }
    return done;
  };
  const own = {},
    rows = [];
  for (const does of DOES.filter((d) => who.includes(d)))
    for (const [how, base] of [
      ["stands", still(false)],
      ["marks", still(true)],
      ["walks", walk],
    ]) {
      own[`${does}-${how}`] = [rows.length, ROUND * 2, 0, 0];
      for (let k = 0; k < ROUND * 2; k += 1) rows.push(armed(base[k % ROUND], does, (k / ROUND) * 2));
    }
  acts[sort] = own;
  fits[sort] = {
    chest: spine,
    at: [0, +shoulder.y.toFixed(4), +shoulder.z.toFixed(4)],
    size: +size.toFixed(4),
    stride: +((speed * count) / fps / 2).toFixed(4),
  };
  writeFileSync(`${out}/${name}-${sort}.pose`, new Uint16Array(rows.flat().map(half)));
  console.log(
    sort,
    rows.length,
    "rows",
    rows.length * wide * 24,
    "bytes; left heel at frame",
    strike,
    "of",
    count,
    "; out of reach, metres:",
    JSON.stringify(worst),
    JSON.stringify(fits[sort]),
  );
}
writeFileSync(`${out}/${name}.json`, JSON.stringify(acts));
writeFileSync(new URL("./fits.json", import.meta.url), `${JSON.stringify(fits)}\n`);
