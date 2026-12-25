import { readFileSync, writeFileSync } from "node:fs";
import { bent } from "../bent.ts";
const frame = await (await fetch("http://127.0.0.1:8318/frame")).json(), { toLocal } = bent(frame);
const d = JSON.parse(readFileSync(process.argv[3], "utf8"));
const out        = [];
for (const f of d.features) {
  const p = f.properties, g = f.geometry, name = p.names?.primary ?? p.names ?? "", rings = g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : g.type === "LineString" ? [g.coordinates] : [];
  if (!rings.length) continue;
  const local = rings.map((r            ) => r.map(([a, b]) => (toLocal       )(a, b))), xs = local.flat().map((q          ) => q[0]), ys = local.flat().map((q          ) => q[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round);
  if (box[2] < -1900 || box[0] > 1500 || box[1] > 700 || p.subtype === "human_made") continue;
  out.push({ type: g.type, sub: p.subtype, name, n: local.map((r     ) => r.length), box });
  if (/canal|lake/.test(p.subtype)) writeFileSync(`${process.argv[2]}/${g.type}_${out.length}.json`, JSON.stringify({ name, sub: p.subtype, type: g.type, local }));
}
console.log(out.map((o) => JSON.stringify(o)).join("\n"));
let n = 0; const lanes           = [];
for (let j = -24; j < 5; j += 1) for (let i = -12; i < 10; i += 1) {
  const t = await (await fetch(`http://127.0.0.1:8318/tile/${i}/${j}`)).json();
  if (t.lane) { const f = new Float32Array(Uint8Array.fromBase64(t.lane).buffer); for (const v of f) lanes.push(v); }
  n += 1;
}
const rows             = []; for (let k = 0; k < lanes.length; k += 9) rows.push(lanes.slice(k, k + 9));
rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
writeFileSync(`${process.argv[2]}/lane.json`, JSON.stringify(rows));
const by = new Map                    (); for (const r of rows) by.set(r[0], [...(by.get(r[0]) ?? []), r]);
for (const [l, r] of by) console.log("line", l, "n", r.length, "k", r[0][1], r.at(-1) [1], "from", r[0].slice(2, 9).map((v) => +v.toFixed(1)).join(), "to", r.at(-1) .slice(2, 9).map((v) => +v.toFixed(1)).join(), "gaps", r.filter((q, k) => k && q[1] !== r[k - 1][1] + 1).map((q) => q[1]).join());
