import { readFileSync, writeFileSync } from "node:fs";
import { Euler, Vector3 } from "three";
import frame from "./bikes.json" with { type: "json" };
import { bodyOf, half, keptOf, PEOPLE } from "./body.mjs";
import { cell, skeleton, STOP } from "./pose.ts";

const [to] = process.argv.slice(2), TURNS = 20, STEPS = 7, SAME = 0.004, rows = {}, people = {}, tables = [];
Object.keys(frame.fits).forEach((fit, k) => { rows[fit] = { ride: [k * (TURNS + STEPS), TURNS], stop: [k * (TURNS + STEPS) + TURNS, STEPS] }; });
const skullOf = (id, body) => {
  const { parts } = JSON.parse(readFileSync(`${PEOPLE}/bound/${id}.json`, "utf8")), eye = body.rest[body.names.indexOf("eye_l")], head = body.rest[body.names.indexOf("head")], own = parts.filter((p) => /head|opacity/.test(p.slot)).flatMap((p) => p.v).map(([x, y, z]) => [x / 100, z / 100, y / 100]).filter((p) => p[1] > eye.y + 0.035);
  const most = (list, share) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)], front = most(own.map((p) => p[2]), 0.99), back = most(own.map((p) => p[2]), 0.02), top = most(own.map((p) => p[1]), 0.99), wide = most(own.map((p) => Math.abs(p[0])), 0.97), y = eye.y + 0.04, deep = Math.min(0.105, (front - back) / 2);
  return { at: [0, y - head.y, front - deep - head.z].map((v) => +v.toFixed(3)), size: [wide, top - y, deep].map((v) => +v.toFixed(3)) };
};
for (const { id } of JSON.parse(readFileSync(`${to}/folk/index.json`, "utf8"))) {
  const body = bodyOf(id), kept = keptOf(body.names).map((n) => body.names.indexOf(n)), { pose, raiseFor, of } = skeleton(body), table = [], head = of("head"), heads = {}, raise = {};
  for (const fit of Object.keys(frame.fits)) {
    const poses = [...Array.from({ length: TURNS }, (_, k) => pose(fit, k / TURNS * Math.PI * 2)), ...Array.from({ length: STEPS }, (_, k) => pose(fit, STOP, k / (STEPS - 1)))];
    raise[fit] = +raiseFor(fit).toFixed(3);
    heads[fit] = poses.slice(TURNS).map((p) => [...p.at[head].toArray(), new Euler().setFromQuaternion(p.turn[head]).x].map((v) => +v.toFixed(3)));
    for (const p of poses) for (const k of kept) table.push(...cell(body, p, k));
  }
  let own = tables.findIndex((t) => t.every((v, k) => Math.abs(v - table[k]) < SAME));
  if (own < 0) { own = tables.length; tables.push(table); writeFileSync(`${to}/folk/seat-${own}.pose`, new Uint16Array(table.map(half))); }
  people[id] = { table: own, raise, heads, skull: skullOf(id, body) };
  console.log(id, "table", own, JSON.stringify(raise), JSON.stringify(people[id].skull));
}
writeFileSync(`${to}/folk/seats.json`, JSON.stringify({ rows, stop: STOP, people }));
console.log(tables.length, "tables of", tables[0].length * 2, "bytes");
