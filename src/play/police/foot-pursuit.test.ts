import assert from "node:assert/strict";
import { test } from "node:test";
import motions from "../player/rides.json" with { type: "json" };
import {
  apart,
  aside,
  departs,
  duty,
  gait,
  gripped,
  missing,
  patience,
  post,
  RING,
  ROOMY,
  sees,
  waitsRound,
} from "./foot-pursuit.ts";
import { comes, rules } from "./law.ts";

const me = { x: 0, y: 0 },
  open = () => false;
test("an officer sees him down the street, but not through a house nor from too far off", () => {
  const house = (x: number, y: number) => x > 10 && x < 14 && Math.abs(y) < 5;
  assert.ok(sees({ x: 30, y: 0 }, me, rules.eyes, open));
  assert.ok(!sees({ x: 30, y: 0 }, me, rules.eyes, house));
  assert.ok(sees({ x: 30, y: 20 }, me, rules.eyes, house));
  assert.ok(!sees({ x: rules.eyes + 5, y: 0 }, me, rules.eyes, open));
});
test("at one leaf the officer walks and calls in turn, from two on he runs, and near enough he lays a hand on the shoulder", () => {
  const at = (leaves: number, far: number, t: number, seen = true) =>
      duty({ leaves, far, since: 0, t, sees: seen }, rules).does,
    does = new Set(Array.from({ length: 80 }, (_, k) => at(1, 30, k / 10)));
  assert.deepEqual([...does].sort(), ["hails", "walks"]);
  assert.equal(at(1, 30, 0), "hails");
  assert.ok(Array.from({ length: 80 }, (_, k) => at(1, 30, k / 10, false)).every((d) => d === "walks"));
  assert.equal(at(3, 30, 0), "runs");
  assert.equal(at(1, rules.holds - 0.1, 9), "catches");
  assert.notEqual(at(1, rules.holds - 0.1, 9, false), "catches");
});
test("an officer on foot is slower than a bike, a galloping horse is faster than an easy ride and slower than a hurried one", () => {
  const { cruise, hurry } = motions.bike;
  assert.ok(rules.runs < cruise && rules.trots < cruise && rules.gallops > cruise && rules.gallops < hurry);
  assert.deepEqual(
    [gait(60, true, 0, rules), gait(40, false, 0, rules), gait(3, true, 0, rules)],
    [rules.gallops, rules.trots, 0],
  );
  assert.ok(gait(4, true, 5, rules) > 5 && gait(6, true, 0, rules) < rules.trots);
});
test("more leaves send more officers, never fewer, and horses only from two leaves on", () => {
  const sent = (leaves: number) => {
    const out = { foot: 0, horse: 0 };
    for (let who = missing(comes, leaves, out); who; who = missing(comes, leaves, out)) out[who] += 1;
    return out;
  };
  assert.equal(comes.length, rules.most);
  assert.deepEqual(sent(1), { foot: 1, horse: 0 });
  const all = [1, 2, 3, 4, 5].map(sent),
    many = all.map(({ foot, horse }) => foot + horse);
  assert.ok(all[1].horse > 0 && many.every((n, k) => !k || n > many[k - 1]), JSON.stringify(all));
});
test("a rider who has turned back vanishes only out of sight", () => {
  const open = () => false,
    house = (x: number) => x > 10 && x < 14,
    at = (x: number) => ({ x, y: 0 });
  assert.deepEqual(
    [
      departs(at(0), at(30), open),
      departs(at(0), at(61), open),
      departs(at(0), at(30), house),
      departs(at(0), at(8), () => true),
    ],
    [false, true, true, false],
  );
});
test("six horses that ride at him from one side do not end up inside one another", () => {
  const herd = Array.from({ length: 6 }, (_, k) => ({ x: -30 - k * 0.4, y: k * 0.3 })),
    him = { x: 0, y: 0 },
    off = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);
  for (let t = 0; t < 20; t += 0.05)
    for (const p of herd) {
      const others = herd.filter((o) => o !== p);
      if (off(p) < rules.leans || waitsRound(off(p), others.map(off), RING.horse)) continue;
      const way = apart(p, him, others, ROOMY.horse);
      p.x += Math.cos(way) * 5.8 * 0.05;
      p.y += Math.sin(way) * 5.8 * 0.05;
    }
  const gaps = herd.flatMap((p, k) => herd.slice(k + 1).map((o) => Math.hypot(p.x - o.x, p.y - o.y)));
  assert.ok(Math.min(...gaps) > 1.3, String(Math.min(...gaps)));
  assert.equal(herd.filter((p) => off(p) < rules.leans + 0.3).length, 1);
});
test("they must stay near him for a moment, and longer while he rides fast", () => {
  assert.deepEqual([gripped(null, true, 7), gripped(7, true, 7.2), gripped(7, false, 7.3)], [7, 7, null]);
  assert.ok(patience(9, rules) > 1 && patience(0.5, rules) < 1);
});
test("the first officer comes from ahead, the next one from the other end of the street", () => {
  const ends = [
      { x: 55, y: 0 },
      { x: -55, y: 0 },
      { x: 6, y: 0 },
      { x: 200, y: 0 },
    ],
    first = post(ends, me, 0, rules.arrives, []);
  assert.equal(first, ends[0]);
  assert.equal(post(ends, me, 0, rules.arrives, first ? [first] : []), ends[1]);
  assert.equal(post(ends.slice(2), me, 0, rules.arrives, []), null);
});
test("an arrow shows the side of an officer who is out of the picture", () => {
  assert.equal(aside(me, 0, { x: 20, y: 1 }, 0.7), null);
  assert.ok((aside(me, 0, { x: 0, y: 20 }, 0.7) ?? 0) < -1.5);
  assert.ok((aside(me, 0, { x: -5, y: -20 }, 0.7) ?? 0) > 1.5);
});
test("from three leaves on a Mountie on foot stops and aims, a rider rides on, and beside him it is still a hand on the shoulder", () => {
  const aim = { leaves: 3, range: 26 },
    does = (leaves: number, far: number, rides = false, seen = true) =>
      duty({ leaves, far, since: 0, t: 0, sees: seen, rides }, rules, aim).does;
  assert.deepEqual(
    [does(2, 15), does(3, 15), does(3, 40), does(3, 15, true), does(3, 15, false, false), does(5, 1)],
    ["runs", "aims", "runs", "runs", "runs", "catches"],
  );
});
