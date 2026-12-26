import assert from "node:assert/strict";
import { test } from "node:test";
import { along, birds, fearOf, type Flock, flown, geese, type Ground, type Him, type Home, homes, landing, longOf, manyAt, type Passer, settle, slot, steps } from "./flock.ts";
import { FAR, KINDS, loft, NEAR, tipOf } from "./loft.ts";
import { drey, habits, refuge, scurry, type Woods } from "./squirrel.ts";
import { poseOf } from "./pose.ts";

const DT = 1 / 30, luckOf = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const flat: Ground = { fits: () => true, height: () => 0, clear: () => 0 }, away: Him = { x: 500, y: 0, far: 500, speed: 0, rides: false, lift: 0 };
const flock = (seed: number, many = 12, month = 7): Flock => { const f = settle(geese, { of: "geese", name: "a", on: "lawn", at: [0, 0], r: 20, many: [many, many] }, many, month, flat, luckOf(seed)); assert.ok(f); return f; };
const run = (f: Flock, seconds: number, him: (t: number) => Him, from = 0, luck = luckOf(7), each: (t: number) => void = () => {}): string[] => { const heard: string[] = []; for (let t = from; t < from + seconds; t += DT) { steps(geese, f, DT, t, him(t), false, flat, luck, (what) => { heard.push(what); }); each(t); } return heard; };
const least = (f: Flock, h: Pick<Him, "x" | "y">): number => Math.min(...f.birds.map((b) => Math.hypot(b.x - h.x, b.y - h.y)));

test("all kinds have the same corners in the same order, for one draw call", () => {
  for (const g of [NEAR, FAR]) { const all = KINDS.map((k) => loft(k, g, poseOf(k, "stand").turns)); for (const l of all) { assert.equal(l.count, all[0].count); assert.deepEqual(l.index, all[0].index); assert.ok(l.cells.every(Number.isFinite)); } }
});
test("a grazing bill reaches the grass and an alarmed head stands high", () => {
  for (const kind of KINDS) {
    const down = poseOf(kind, "graze"), up = poseOf(kind, "up"), low = tipOf(kind, down.turns, down.pitch).y, high = tipOf(kind, up.turns, up.pitch).y;
    assert.ok(low > -0.02 && low < 0.045, `${kind} grazes at ${low.toFixed(3)}`);
    assert.ok(high > low + 0.8 * tipOf(kind, poseOf(kind, "stand").turns, poseOf(kind, "stand").pitch).y, `${kind} looks from ${high.toFixed(2)}`);
  }
});
test("a slow walker comes nearer than a runner, and a car not near at all", () => {
  const at = (far: number, speed: number, rides = false) => fearOf(geese.shy, { far, speed, rides });
  assert.deepEqual([at(20, 1.4), at(10, 1.4), at(5, 1.4), at(8, 5), at(12, 9, true), at(12, 0, true), at(18, 9, true)], ["none", "heads", "walk", "fly", "fly", "none", "heads"]);
});
test("in summer they are everywhere, in winter only on the ice, in the neon city never", () => {
  const own = homes.filter((h) => h.of === "geese"), at = (month: number, city = "today") => own.filter((h) => manyAt(geese, h, month, city, 0.5) > 0);
  assert.equal(at(7).length, own.length - 1);
  assert.deepEqual(at(1).map((h) => h.on), ["ice"]);
  assert.equal(at(7, "cyberpunk").length, 0);
  assert.ok(own.every((h) => manyAt(geese, h, 7, "solarpunk", 1) <= geese.most));
});
test("he walks at them: they go out of his way and nobody flies", () => {
  const f = flock(3);
  f.rests = 1e9;
  const him = (t: number): Him => ({ x: -16 + Math.min(t * 1.2, 16), y: 0, far: 0, speed: 1.2, rides: false, lift: 0 }), heard = run(f, 22, him);
  assert.ok(least(f, him(22)) > 2.5, `${least(f, him(22))}`);
  assert.ok(!heard.includes("up"));
});
test("he stays too close: one comes at him low, only one, and gives up", () => {
  const f = flock(3), him: Him = { x: f.birds[0].x + 1.5, y: f.birds[0].y, far: 0, speed: 0.4, rides: false, lift: 0 };
  let most = 0, near = 99;
  const heard = run(f, 6, () => him, 0, luckOf(7), () => { const angry = f.birds.filter((b) => b.mood === "hiss"); most = Math.max(most, angry.length); for (const b of angry) near = Math.min(near, Math.hypot(b.x - him.x, b.y - him.y)); });
  assert.equal(most, 1);
  assert.ok(near < 1.3 && near > 0.6, `${near}`);
  assert.ok(heard.includes("chased"));
  run(f, 20, () => away, 6);
  assert.ok(f.birds.every((b) => b.mood !== "hiss"));
});
test("a runner puts all of them into the air, and they come down 60 to 150 m off", () => {
  const f = flock(5, 16), him: Him = { x: f.birds[0].x - 6, y: f.birds[0].y, far: 0, speed: 6, rides: false, lift: 0 }, was = f.birds.map((b) => [b.x, b.y]);
  assert.deepEqual(run(f, 1.2, () => him), ["up"]);
  assert.ok(f.birds.every((b) => b.mood === "fly" && b.z > 0));
  run(f, 20, () => away, 1.2);
  f.birds.forEach((b, k) => { const d = Math.hypot(b.x - was[k][0], b.y - was[k][1]); assert.ok(d > 40 && d < 175, `${d}`); assert.ok(b.z === 0 && !b.aloft && b.open < 0.05, `${b.z} ${b.open}`); });
});
test("a shot far off lifts them, and those with goslings run", () => {
  const f = flock(4, 14, 5), young = f.birds.filter((b) => b.kind === "gosling").length;
  assert.ok(young >= 3);
  steps(geese, f, DT, 1, away, false, flat, luckOf(1), () => {}, 100);
  assert.ok(f.birds.every((b) => b.mood === (b.family ? "away" : "fly")));
});
test("goslings stay with their mother", () => {
  const f = flock(4, 12, 5);
  let far = 0;
  run(f, 90, () => away, 0, luckOf(9), (t) => { if (t > 5) for (const b of f.birds) if (b.parent) far = Math.max(far, Math.hypot(b.x - b.parent.x, b.y - b.parent.y)); });
  assert.ok(far < 6, `${far}`);
});
test("they cross the road one behind the other and all arrive", () => {
  const f = flock(6), end = [30, 40];
  f.home = { ...f.home, path: [[2, 5], end] };
  f.next = 0.01;
  let crossed = 0, side = 0;
  run(f, 150, () => ({ ...away, x: 60 }), 1, luckOf(2), () => { if (!f.line) return; crossed += 1; if (f.line.s > 12 && f.line.s < f.line.long) for (const b of f.birds) { const [ax, ay] = [2, 5], dx = 28, dy = 35, l = Math.hypot(dx, dy); side = Math.max(side, Math.abs((b.x - ax) * dy - (b.y - ay) * dx) / l); } });
  assert.ok(crossed > 0);
  assert.ok(side < 0.6, `${side}`);
  assert.ok(f.birds.every((b) => Math.hypot(b.x - end[0], b.y - end[1]) < 16), "all are over");
});
test("they do not land on him, nor where nothing fits", () => {
  const luck = luckOf(3);
  for (let k = 0; k < 40; k += 1) { const p = landing(geese, [0, 0], { x: 8, y: 0 }, flat, "lawn", luck); assert.ok(p && Math.hypot(p.x - 8, p.y) > geese.flight.keeps && Math.hypot(p.x, p.y) >= 60 && Math.hypot(p.x, p.y) <= 150); }
  assert.equal(landing(geese, [0, 0], { x: 8, y: 0 }, { fits: () => false }, "lawn", luck), null);
});
test("a flight begins and ends on the ground and goes over the roofs", () => {
  const f = { from: [0, 0, 1], to: [90, 0, 3], high: 20 };
  assert.deepEqual([flown(f, 0), flown(f, 1)].map((p) => [p.x, Math.round(p.z * 100) / 100]), [[0, 1], [90, 3]]);
  assert.ok(flown(f, 0.4).z > 18);
});
test("in a V nobody flies in another's place, and a line goes on past its end", () => {
  const all = Array.from({ length: 25 }, (_, k) => slot(k, geese.skein ?? { back: 0, side: 0 }));
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.back - b.back, a.side - b.side) > 1.2);
  assert.deepEqual([longOf([[0, 0], [3, 4]]), along([[0, 0], [3, 4]], 10).x, along([[0, 0], [3, 4]], -5).y], [5, 6, -4]);
});
test("every place has a sort that knows what to do on its ground", () => {
  for (const h of homes) { const g = birds[h.of]; assert.ok(h.of === "squirrels" ? h.on === "lawn" : g?.does[h.on], `${h.of} on ${h.on} at ${h.name}`); assert.ok(h.many[0] >= 2 && h.many[1] >= h.many[0], h.name); }
});
test("only pigeons and gulls live in the neon city, and Solarpunk has more of the others", () => {
  const lives = (city: string): string[] => Object.entries(birds).filter(([, g]) => (g.cities[city] ?? 0) > 0).map(([of]) => of);
  assert.deepEqual(lives("cyberpunk").sort(), ["gulls", "pigeons"]);
  assert.equal(habits.cities.cyberpunk, 0);
  for (const city of ["today", "old", "solarpunk"]) assert.equal(lives(city).length, 4, city);
  assert.ok(habits.cities.solarpunk > habits.cities.today && birds.ducks.cities.solarpunk > birds.ducks.cities.today);
});
test("pigeons step out of the way of the crowd and stay, and never come down on water", () => {
  const paved: Ground = { ...flat, fits: (_x, _y, on) => !!birds.pigeons.does[on] }, home: Home = { of: "pigeons", name: "b", on: "square", at: [0, 0], r: 6, many: [16, 16] }, f = settle(birds.pigeons, home, 16, 7, paved, luckOf(5)), passer = { x: -9, y: 0 };
  assert.ok(f);
  f.folk = [passer];
  let near = 9;
  for (let t = 0; t < 14; t += DT) { passer.x += 1.3 * DT; steps(birds.pigeons, f, DT, t, away, false, paved, luckOf(3), () => {}); if (t > 1) near = Math.min(near, least(f, passer)); }
  assert.ok(near > 0.12, `${near}`);
  assert.ok(f.birds.every((b) => b.mood !== "fly"));
  steps(birds.pigeons, f, DT, 15, away, false, paved, luckOf(3), () => {}, 50);
  assert.ok(f.birds.every((b) => b.mood === "fly") && (f.on === "square" || f.on === "lawn"));
});
test("a goose goes for somebody of the crowd who walks into the flock, he makes room, and it is not his feat", () => {
  const f = flock(3), at = f.birds[0], passer: Passer = { x: at.x + 1, y: at.y };
  at.mood = "graze"; at.until = 99;
  f.folk = [passer];
  const heard = run(f, 1, () => away, 1);
  assert.ok(f.angry?.at === passer && passer.shy && passer.shy.left > 0);
  assert.ok(heard.includes("honk") && !heard.includes("chased"));
  f.folk = [];
  run(f, 12, () => away, 2);
  assert.equal(f.angry, null);
});
test("in June a hen leads her ducklings", () => {
  const f = settle(birds.ducks, { of: "ducks", name: "d", on: "water", at: [0, 0], r: 20, many: [6, 6] }, 6, 6, flat, luckOf(8));
  assert.ok(f);
  const young = f.birds.filter((b) => b.coat === "duckling");
  assert.ok(young.length >= 4 && young.every((b) => b.parent?.coat === "hen"));
});
const oak = { x: 6, y: 0, r: 0.3 }, woods: Woods = { fits: () => true, height: () => 0, trees: (x, y, room) => (Math.hypot(oak.x - x, oak.y - y) < room ? [oak] : []) };
test("a squirrel runs up the far side of a tree before he is there and comes down when he is gone", () => {
  const [s] = drey(habits, { at: [2, 0], r: 1 }, 1, woods, luckOf(4)), luck = luckOf(6);
  assert.ok(s);
  const him: Him = { x: s.x - 5, y: 0, far: 0, speed: 1.4, rides: false, lift: 0 };
  let least1 = 99, high = 0, t = 0;
  for (; t < 5; t += DT) { him.x = Math.min(5, him.x + 1.4 * DT); scurry(habits, s, DT, t, him, [], woods, luck); high = Math.max(high, s.z); if (s.z < 1) least1 = Math.min(least1, Math.hypot(s.x - him.x, s.y - him.y)); }
  assert.ok(high > 2 && least1 > 1.5, `${high} ${least1}`);
  assert.ok(Math.abs(Math.hypot(s.x - oak.x, s.y - oak.y) - oak.r) < 0.05 && s.x > oak.x, "it clings to the far side");
  for (; t < 9; t += DT) scurry(habits, s, DT, t, him, [], woods, luck);
  assert.ok(s.z > 2, "it stays while he waits");
  for (; t < 45; t += DT) scurry(habits, s, DT, t, away, [], woods, luck);
  assert.ok(s.z < 0.1 && s.lean === 0 && !s.aloft, `${s.z} ${s.does}`);
});
test("a squirrel rather takes a tree on its own side than one behind him, and none lives where no tree is", () => {
  assert.equal(refuge([{ x: 4, y: 0, r: 0.3 }, { x: -6, y: 0, r: 0.3 }], { x: 0, y: 0 }, { x: 3, y: 0 })?.x, -6);
  assert.equal(drey(habits, { at: [90, 0], r: 3 }, 4, woods, luckOf(4)).length, 0);
});
