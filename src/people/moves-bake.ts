// @ts-nocheck
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { DataUtils, Euler, Matrix4 } from "three";
import { bodyOf, half, keptOf, skullOf } from "./body.ts";
import { holder, HOLDS } from "./holds.ts";
import { MOVES, mover } from "./moves.ts";
import { DEEDS, doer } from "./deeds.ts";
import { cell } from "./pose.ts";
import { sitter } from "./sitting.ts";

const [to, out = `${to}/folk`] = process.argv.slice(2),
  NAME = "strides-4",
  SAME = 0.004,
  read = (name) => JSON.parse(readFileSync(`${to}/folk/${name}.json`, "utf8")),
  tables = [],
  people = {},
  palms = {},
  perched = {},
  necks = {};
if (existsSync(`${out}/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in bodies.ts`);
const flat = (m) => {
  const e = m.elements;
  return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]];
};
for (const { id, acts: own, bones: wide } of [...read("index"), ...read("young")]) {
  const body = bodyOf(id),
    kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
    { pose } = mover(body),
    carry = holder(body),
    raw = readFileSync(`${to}/folk/${id}.bones`),
    clips = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)),
    acts = {},
    rows = [],
    spine = kept.indexOf(carry.of("spine_05"));
  const add = (name, list, fps, speed) => {
    acts[name] = [rows.length, list.length, fps, speed];
    rows.push(...list);
  };
  for (const [name, { frames, fps, speed }] of Object.entries(MOVES))
    add(
      name,
      Array.from({ length: frames }, (_, k) => pose(name, k)).map((p) => kept.flatMap((q) => cell(body, p, q))),
      fps,
      speed,
    );
  for (const [name, { base, most = 999 }] of Object.entries(HOLDS)) {
    const [first, count, fps, speed] = own[base],
      arms = carry.armsOf(name),
      one = (k) => {
        const row = Array.from(
            clips.slice((first + k) * wide * 12, (first + k + 1) * wide * 12),
            DataUtils.fromHalfFloat,
          ),
          c = row.slice(spine * 12, spine * 12 + 12),
          chest = new Matrix4().set(...c, 0, 0, 0, 1);
        for (const [bone, m] of arms) row.splice(kept.indexOf(bone) * 12, 12, ...flat(chest.clone().multiply(m)));
        return row;
      },
      ahead = Array.from({ length: Math.min(count, most) }, (_, k) => one(k));
    add(name, most < count ? [...ahead, ...ahead.slice(1, -1).reverse()] : ahead, fps, speed);
  }
  const deed = doer(body),
    child = id.includes("Child");
  for (const [name, { frames, fps, who }] of Object.entries(DEEDS))
    if (who === "all" || (who === "child") === child)
      add(
        name,
        Array.from({ length: frames }, (_, k) => deed.pose(name, k)).map((p) => kept.flatMap((q) => cell(body, p, q))),
        fps,
        0,
      );
  const perch = sitter(body).pose("sit", 0);
  add(
    "perch",
    [perch, perch].map((p) => kept.flatMap((q) => cell(body, p, q))),
    1,
    0,
  );
  if (id.includes("Child")) {
    const head = carry.of("head");
    perched[id] = {
      head: [...perch.at[head].toArray(), new Euler().setFromQuaternion(perch.turn[head]).x].map((q) => +q.toFixed(3)),
      skull: skullOf(id, body),
    };
    console.log(id, JSON.stringify(perched[id]));
  }
  const table = rows.flat();
  let mine = tables.findIndex(
    (t) => t.table.length === table.length && t.table.every((v, k) => Math.abs(v - table[k]) < SAME),
  );
  if (mine < 0) {
    mine = tables.push({ table, acts }) - 1;
    writeFileSync(`${out}/${NAME}-${mine}.pose`, new Uint16Array(table.map(half)));
  }
  people[id] = mine;
  necks[id] = body.rest[carry.of("head")].toArray().map((q) => +q.toFixed(4));
  palms[id] = ["l", "r"].map((s) => [
    kept.indexOf(carry.of(`hand_${s}`)),
    ...carry
      .palm(s)
      .toArray()
      .map((q) => +q.toFixed(4)),
  ]);
}
writeFileSync(
  `${out}/${NAME}.json`,
  JSON.stringify({ tables: tables.map((t) => t.acts), people, palms, necks, perched }),
);
console.log(tables.map((t, k) => `${NAME}-${k} ${t.table.length * 2} bytes`).join(", "));
