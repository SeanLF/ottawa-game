import assert from "node:assert/strict";
import { test } from "node:test";
import { corrected } from "../city/shops.ts";
import { table as day } from "../day/shape.ts";
import { facet } from "../drape.ts";
import { standing } from "../houses/lot.ts";
import { outlines } from "../houses/outline.ts";
import type { Sign } from "../signs.ts";
import { tradeOf } from "../shops/rules.ts";
import { apart, planOf as hallPlan } from "./blueprint.ts";
import type { Piece, Put } from "./furnish.ts";
import { guests } from "./guests.ts";
import { HALLS } from "./halls.ts";
import { layout, planOf, sillAt } from "./layout.ts";
import places from "./places.json" with { type: "json" };
import { on, type Plan, type Point, type Segment } from "./plan.ts";
import { boxOf, crosses, idOf, kindOf, kinds, paged, premises, type Front, type House, type Premise } from "./premises.ts";
import table from "./premises.json" with { type: "json" };
import { ground as circles } from "./rounds.ts";
import { tillAt } from "./till.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318", up = await fetch(`${CITY}/frame`).then((r) => r.ok, () => false), skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>, floats = (s: string): Float32Array => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3))); };
const SIZE = 128, WEST = -12, EAST = 11, SOUTH = -13, NORTH = 11, FREE = 0.45, CELL = 0.1;
interface Raw { i: number; j: number; n: number; own: number[]; signs: Sign[]; walls: string; feet: string; ground: string }
const read = (t: Raw) => { const walls = floats(t.walls), feet = floats(t.feet), stands = standing(walls); return { ...t, signs: corrected(t.signs), walls, soil: floats(t.ground), stands, houses: t.own.map((own, k): House => ({ own, sides: outlines(walls, feet, k).filter((r) => r.from === 0).flatMap((r) => r.sides) })).filter((h) => h.sides.length) }; };
/** Every block of the city with a shop on it, and one more on each side. */
const blocks = up ? await (async () => { const out: ReturnType<typeof read>[] = [], rows = Array.from({ length: NORTH - SOUTH + 1 }, (_, k) => k + SOUTH); for (let i = WEST; i <= EAST; i += 1) out.push(...(await Promise.all(rows.map((j) => ask<Raw>(`/tile/${i}/${j}`)))).map(read)); return out; })() : [];
const at = new Map(blocks.map((b) => [`${b.i},${b.j}`, b])), tile = (x: number, y: number) => at.get(`${Math.floor(x / SIZE)},${Math.floor(y / SIZE)}`), ground = (x: number, y: number): number | null => { const t = tile(x, y); return t ? facet(t.soil, t.n, x - t.i * SIZE, y - t.j * SIZE) : null; };
const mall = up ? (await ask<Plan>("/indoor")).outline : [], halls = [mall, ...HALLS.map((h) => hallPlan(h).outline)], shut = (x: number, y: number, but: number): boolean => { const t = tile(x, y); return halls.some((o) => apart(o, x, y) < 0.5) || (t?.stands(x, y, t.own.indexOf(but)) ?? false); };
const inner = blocks.filter((b) => [-1, 1].every((d) => at.has(`${b.i + d},${b.j}`) && at.has(`${b.i},${b.j + d}`))), round = (b: (typeof blocks)[number]) => [-1, 0, 1].flatMap((p) => [-1, 0, 1].flatMap((q) => at.get(`${b.i + p},${b.j + q}`) ?? []));
const fronts = inner.flatMap((b) => b.signs), all: Premise[] = inner.flatMap((b) => { const near = round(b), mine = new Set(b.signs.map(idOf)); return premises({ fronts: near.flatMap((n) => n.signs), houses: near.flatMap((n) => n.houses), ground, shut }).filter((p) => mine.has(p.id)); });
const pieces = up ? [...(await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat(), ...(places.kit as unknown as Piece[])] : [], filled = new Map<Premise, Put[]>(all.map((p) => [p, layout(p, pieces)])), off = ([ax, ay, bx, by]: Segment, x: number, y: number): number => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * u, y - ay - dy * u); };
const own = (p: Premise, x: number, y: number): Point => { const c = Math.cos(p.facing), s = Math.sin(p.facing), dx = x - p.at[0], dy = y - p.at[1]; return [s * dx - c * dy, c * dx + s * dy]; };

test("most shop fronts of the city can be entered", { skip }, () => {
  const sells = fronts.filter((f) => kindOf(f[6], f[7]));
  console.log(`${fronts.length} fronts, ${sells.length} of a kind that has a room, ${all.length} open`);
  assert.ok(sells.length > 1000 && all.length > sells.length * 0.75);
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
});
test("a room lies in its own house and in no other house or hall, and no two rooms share ground", { skip }, () => {
  const wrong: string[] = [];
  for (const b of inner) for (const p of all.filter((q) => tile(...q.at) === b)) {
    const house = round(b).flatMap((n) => n.houses).find((h) => h.own === p.own) as House, within = (x: number, y: number): boolean => house.sides.reduce((odd, { a, b: e }) => (a[1] > y !== e[1] > y && x < a[0] + ((y - a[1]) / (e[1] - a[1])) * (e[0] - a[0]) ? !odd : odd), false);
    for (let u = 0; u <= 1; u += 0.125) for (let v = 0.02; v <= 1; v += 0.098) { const [x, y] = paged(p, (u * 2 - 1) * p.half, v * p.deep); if (!within(x, y)) { wrong.push(`${p.id}: ${u} ${v.toFixed(2)}`); u = v = 2; } }
  }
  for (const [k, p] of all.entries()) for (const q of all.slice(k + 1)) if (Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 40 && crosses(boxOf(p), boxOf(q))) wrong.push(`${p.id} and ${q.id}`);
  assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} wrong`);
});
test("one comes to every door from the street without a step", { skip }, () => {
  for (const p of all) for (let far = 0.6; far <= 2.4; far += 0.3) { const [x, y] = paged(p, 0, -far), z = ground(x, y); assert.ok(z !== null && Math.abs(z - p.street) <= table.step + 0.01, `${p.id}: ${z} beside ${p.street}`); assert.ok(!shut(x, y, p.own), `${p.id}: a house stands ${far} m before its door`); }
});
test("a shop is the same whoever asks: with fewer blocks round it, and in another order", { skip }, () => {
  for (const b of inner.filter((_, k) => k % 7 === 0)) {
    const near = round(b), again = premises({ fronts: near.flatMap((n) => n.signs).reverse(), houses: near.flatMap((n) => n.houses).reverse(), ground, shut });
    for (const p of all.filter((q) => tile(...q.at) === b)) { const q = again.find((o) => o.id === p.id); assert.ok(q && q.deep === p.deep && q.half === p.half, p.id); assert.deepEqual(layout(q, pieces), filled.get(p)); }
  }
});
test("everything in a shop stands in its room, nothing in the way in, and no two things in one place", { skip }, () => {
  for (const [p, puts] of filled) {
    const boxes = puts.map((q) => { const c = Math.cos(q.turn), s = Math.sin(q.turn), at = (a: number, b: number): Point => [q.x - s * a * q.w / 2 + c * b * q.d / 2, q.y + c * a * q.w / 2 + s * b * q.d / 2]; return { q, box: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] }; });
    for (const { q, box } of boxes) for (const [x, y] of box) { const [a, b] = own(p, x, y); assert.ok(Math.abs(a) < p.half + 0.06 && b > -0.05 && b < p.deep + 0.03, `${p.id}: ${q.id} at ${a.toFixed(2)} ${b.toFixed(2)} of ${p.half.toFixed(2)} ${p.deep}`); assert.ok(b > sillAt + 0.6 || Math.abs(a) > table.door.open - 0.02, `${p.id}: ${q.id} in the way in`); }
    for (const [k, a] of boxes.entries()) for (const b of boxes.slice(k + 1)) assert.ok(!crosses(a.box, b.box), `${p.id}: ${a.q.id} in ${b.q.id}`);
  }
});
test("from the door a way as wide as 0.9 m leads to the till of every shop, and somebody stands behind it", { skip }, () => {
  const shutOff: string[] = [], alone: string[] = [], thin: string[] = [];
  for (const [p, puts] of filled) {
    const plan = planOf(p, puts), [s] = plan.stories, till = puts.find((q) => q.id === "till" || q.id === "counter_till");
    if (!till) { alone.push(`${p.id}: no till`); continue; }
    const wide = Math.ceil(p.half * 2 / CELL), deep = Math.ceil(p.deep / CELL), posts = puts.flatMap(circles).map((q) => ({ at: own(p, q.x, q.y), r: q.r + FREE })), free = (i: number, j: number): boolean => { const x = (i + 0.5) * CELL - p.half, y = (j + 0.5) * CELL; return Math.abs(x) < p.half - FREE + 0.02 && y < p.deep - FREE && (y > sillAt + FREE || Math.abs(x) < table.door.open - FREE + 0.02) && posts.every((q) => Math.hypot(q.at[0] - x, q.at[1] - y) > q.r - 0.02); };
    const came = new Uint8Array(wide * deep), todo = [Math.floor(wide / 2) + Math.floor(sillAt / CELL) * wide], goal = own(p, till.x, till.y);
    let there = false;
    while (todo.length && !there) { const k = todo.pop() as number, i = k % wide, j = Math.floor(k / wide); if (i < 0 || j < 0 || j >= deep || came[k]) continue; came[k] = 1; if (!free(i, j)) continue; const x = (i + 0.5) * CELL - p.half, y = (j + 0.5) * CELL; there = Math.hypot(x - goal[0], y - goal[1]) < 1.5 && y < goal[1] - 0.3; if (i) todo.push(k - 1); if (i < wide - 1) todo.push(k + 1); todo.push(k + wide, k - wide); }
    if (!there) shutOff.push(`${p.id} (${p.kind.id}) ${(p.half * 2).toFixed(1)} x ${p.deep.toFixed(1)}`);
    const people = guests(s, puts, plan, p.seed % 9973 + 1), spot = paged(p, own(p, till.x, till.y)[0], own(p, till.x, till.y)[1] - 1.2);
    if (!tillAt(puts, people, { x: spot[0], y: spot[1], z: p.street, look: p.facing })) alone.push(`${p.id}: nobody at the till`);
    for (const g of people) if (!on(s.plates, g.x, g.y)) alone.push(`${p.id}: somebody outside`);
    if (puts.length < p.half * 2 * p.deep / 14) thin.push(`${p.id} (${p.kind.id}): ${puts.length} things on ${Math.round(p.half * 2 * p.deep)} m2`);
    assert.ok(s.rooms[0].solid.every((w) => people.every((g) => off(w, g.x, g.y) > 0.15)), p.id);
  }
  assert.deepEqual([shutOff.slice(0, 8), shutOff.length], [[], 0]);
  assert.deepEqual([alone.slice(0, 8), alone.length], [[], 0]);
  assert.deepEqual([thin.slice(0, 8), thin.length], [[], 0]);
});
test("every kind names pieces, colours, hours and a trade that exist", () => {
  const list = new Set([...pieces.map((p) => p.id), ...(up ? [] : kinds.flatMap((k) => [...k.sides, ...k.rows, ...k.counter, ...k.behind, ...k.window]))]);
  for (const k of kinds) {
    for (const id of [...k.sides, ...k.rows, ...k.counter, ...k.behind, ...k.window]) assert.ok(list.has(id), `${k.id}: ${id}`);
    for (const w of k.walls) assert.ok(w in table.walls, `${k.id}: ${w}`);
    for (const f of k.floors) assert.ok(f in table.floors, `${k.id}: ${f}`);
    assert.ok(k.id === "bar" ? k.hours === 0 : day.rooms.some((r) => r.room === k.hours), `${k.id}: hours ${k.hours}`);
    assert.ok(!k.trade || k.trade === "bar" || tradeOf(k.trade), `${k.id}: nothing to sell as ${k.trade}`);
  }
});
test("two rooms that only touch do not cross", () => {
  const p = { at: [0, 0] as Point, facing: Math.PI / 2, half: 3, deep: 8 };
  assert.ok(!crosses(boxOf(p), boxOf({ ...p, at: [6, 0] })));
  assert.ok(crosses(boxOf(p), boxOf({ ...p, at: [5.8, 0] })));
  assert.ok(crosses(boxOf(p), boxOf({ ...p, at: [3, 5], facing: Math.PI })));
});
const front = (name: string, sort: string): Front => [0, 0, 6, 0, 70, 9, name, sort];
test("a name says more than its sort", () => {
  assert.equal(kindOf("Scrim's Flowers", "shopping/flowers_and_gifts_store")?.id, "flowers");
  assert.equal(kindOf("Moulin de Provence Bakery", "food_and_drink/restaurant")?.id, "bakery");
  assert.equal(kindOf("Bank of Montreal", "services_and_business/bank_or_credit_union")?.id, "bank");
  assert.equal(kindOf("Main Barber", "lifestyle_services/personal_or_beauty_service")?.id, "hairdresser");
  assert.equal(kindOf("GoodLife", "sports_and_recreation/gym"), null);
  assert.equal(idOf(front("Café 1", "food_and_drink/cafe")), "café-1 3 0");
});
