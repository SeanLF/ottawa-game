// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Matrix4, Quaternion } from "three";
import { bodyOf, half, keptOf } from "./body.ts";
import { holder } from "./holds.ts";
import { cell } from "./pose.ts";
import { facing } from "./stance.ts";

const flat = ({ elements: e }) => [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]];
/** How much of a bow a bone takes part in; the legs do not. */
const UPPER = [
  [/^spine_01/, 0.3],
  [/^spine_02/, 0.5],
  [/^spine_03/, 0.75],
  [/^(spine|clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|neck|head|eye|jaw|lid)/, 1],
];
const at = (row, k) => new Matrix4().set(...row.slice(k * 12, k * 12 + 12), 0, 0, 0, 1),
  about = (spot, turn) =>
    new Matrix4()
      .makeTranslation(spot)
      .multiply(new Matrix4().makeRotationFromQuaternion(turn))
      .multiply(new Matrix4().makeTranslation(spot.clone().negate()));
/** The same step with the body bent from the hips up. `u` runs from 0 to 1 over the clip. */
const bowed = (row, body, kept, { nod, roll, sways, head }, u) => {
  const names = kept.map((k) => body.names[k]),
    joint = (name) => body.rest[body.names.indexOf(name)].clone().applyMatrix4(at(row, names.indexOf(name))),
    hips = joint("pelvis"),
    whole = facing([0, nod, -(roll + sways * Math.sin(u * Math.PI * 2))]),
    out = [...row];
  names.forEach((name, k) => {
    const share = UPPER.find(([of]) => of.test(name))?.[1];
    if (share) out.splice(k * 12, 12, ...flat(about(hips, new Quaternion().slerp(whole, share)).multiply(at(row, k))));
  });
  const neck = body.rest[body.names.indexOf("neck_01")].clone().applyMatrix4(at(out, names.indexOf("neck_01")));
  names.forEach((name, k) => {
    if (/^(neck|head|eye|jaw|lid)/.test(name))
      out.splice(
        k * 12,
        12,
        ...flat(
          about(neck, new Quaternion().slerp(facing([0, head, -4]), name === "neck_01" ? 0.5 : 1)).multiply(at(out, k)),
        ),
      );
  });
  return out;
};
/** Writes a lesson of movements for each sort of skeleton. Grown people keep their own walk and stand and only the arms change; a walk that is `turned` runs from its end to its beginning, for whoever goes backwards. What `made` lists is drawn anew, frame by frame, for the children or for the grown people. */
export const lesson = (name, folk, out, holds, made = {}, drawn = null, who = "children") => {
  const read = (file) => JSON.parse(readFileSync(`${folk}/${file}.json`, "utf8")),
    sorts = {},
    tables = {};
  if (existsSync(`${out}/${name}.json`))
    throw new Error(`${name} is there already and the page may read it: choose a new name here and in habits.json`);
  for (const { id, acts, bones: wide } of [...read("index"), ...(drawn && who === "children" ? read("young") : [])]) {
    const body = bodyOf(id),
      kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
      sort = id.replace(/_\d+$/, ""),
      own = {},
      rows = [],
      add = (act, list, fps, speed) => {
        own[act] = [rows.length, list.length, fps, speed];
        rows.push(...list);
      },
      child = id.includes("Child");
    if (drawn && child === (who === "children"))
      for (const [act, { frames, fps, speed }] of Object.entries(made)) {
        const { pose } = drawn(body);
        add(
          act,
          Array.from({ length: frames }, (_, k) => pose(act, k)).map((p) => kept.flatMap((q) => cell(body, p, q))),
          fps,
          speed,
        );
      }
    if (!child) {
      const raw = readFileSync(`${folk}/${id}.bones`),
        clips = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)),
        carry = holder(body),
        spine = kept.indexOf(carry.of("spine_05"));
      for (const [act, { base, most = 999, arms, turned, bow }] of Object.entries(holds)) {
        const [first, count, fps, speed] = acts[base],
          ahead = Array.from({ length: Math.min(count, most) }, (_, k) => {
            const own = Array.from(
                clips.slice((first + k) * wide * 12, (first + k + 1) * wide * 12),
                DataUtils.fromHalfFloat,
              ),
              row = bow ? bowed(own, body, kept, bow, k / count) : own,
              chest = at(row, spine);
            for (const [bone, m] of carry.armsOf(act, arms))
              row.splice(kept.indexOf(bone) * 12, 12, ...flat(chest.clone().multiply(m)));
            return row;
          });
        add(
          act,
          most < count ? [...ahead, ...ahead.slice(1, -1).reverse()] : turned ? ahead.reverse() : ahead,
          fps,
          speed,
        );
      }
    }
    const table = rows.flat();
    if (!tables[sort]) {
      tables[sort] = table;
      sorts[sort] = own;
      writeFileSync(`${out}/${name}-${sort}.pose`, new Uint16Array(table.map(half)));
    } else if (table.some((v, k) => Math.abs(v - tables[sort][k]) > 0.004))
      throw new Error(`${id} has another skeleton than the rest of ${sort}`);
  }
  writeFileSync(`${out}/${name}.json`, JSON.stringify(sorts));
  console.log(
    Object.entries(tables)
      .map(([sort, t]) => `${sort} ${t.length * 2} bytes`)
      .join(", "),
  );
};
