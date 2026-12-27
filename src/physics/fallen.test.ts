import assert from "node:assert/strict";
import { test } from "node:test";
import { takesFrom } from "../getup/getup.ts";
import { fallen, type Lent } from "./fallen.ts";
import { hurls, mayBeHit } from "./hit.ts";
import type { Physics, Pose } from "./index.ts";

const upright = (): Float32Array => {
  const c = new Float32Array(300);
  for (let b = 0; b < 25; b += 1) for (const k of [0, 5, 10]) c[b * 12 + k] = 1;
  return c;
};
const somebody = () => ({ x: 0, y: 0, z: 5, face: 0, size: 1 });
type Body = ReturnType<typeof somebody>;
interface Says {
  act: string;
  since?: number;
  lies?: boolean;
  high?: number;
  pace?: number;
  row?: number;
}
/** One take: he lies for a picture and stands in the second, a second later. */
const takes = takesFrom(
  "Male_Adult",
  { fps: 1, takes: { back: { first: 0, count: 2, lies: 0 } } },
  Float32Array.from([...upright(), ...upright()]),
);
const street = (rows = 2, knows = true, treads: (() => number | null) | undefined = undefined) => {
  const free = Array.from({ length: rows }, (_, k) => 100 + k),
    dropped: number[] = [],
    written: Float32Array[] = [];
  let tells: ((p: Pose) => void) | null = null,
    t = 0;
  const lent: Lent<Body> = {
    sort: () => "Male_Adult",
    take: () => free.shift() ?? null,
    give: (_, row) => {
      free.push(row);
    },
    now: upright,
    write: (_, __, cells) => {
      written.push(cells.slice());
    },
  };
  const world = {
    begin: (_: object, __: object, then: (p: Pose) => void) => {
      tells = then;
      return 0;
    },
    drop: (slot: number) => {
      dropped.push(slot);
    },
  } as unknown as Physics;
  const all = fallen<Body>(
    world,
    lent,
    { takes: () => (knows ? takes : null), old: () => false, level: (_, __, z) => z, free: () => true, treads },
    () => t,
  );
  return {
    all,
    says: (p: Body, order: Says): Says | null => all.order(p, order),
    free,
    dropped,
    written,
    at: (now: number): void => {
      t = now;
    },
    lands: (falls: boolean, x = 4): void => {
      tells?.({ falls, x, y: 1, z: 5, face: 2, size: 1, chest: 5.2, age: 1, cells: upright() });
    },
  };
};
test("he is where the physics leaves him, and is drawn from his own row as long as the city says that he lies", () => {
  const s = street(),
    p = somebody(),
    lies = { act: "struck", lies: true, high: 1 };
  assert.ok(s.all.begin(p, { speed: [0, 0, 0] }));
  assert.equal(s.all.rested(p), null);
  s.at(3);
  s.lands(false);
  assert.deepEqual([p.x, p.y, p.face, s.all.rested(p)], [4, 1, 2, 3]);
  assert.deepEqual(s.says(p, lies), { ...lies, high: 0, row: 100 });
  for (const act of ["holds", "lie"]) assert.equal(s.says(p, { act, lies: true })?.row, 100, act);
});
test("he gets up in his own time, whatever the city tells him meanwhile, and then belongs to the crowd again and his row is free", () => {
  const s = street(),
    p = somebody();
  s.all.begin(p, { speed: [0, 0, 0] });
  s.at(9);
  assert.equal(s.says(p, { act: "walk", pace: 2 })?.row, 100, "first he lands");
  s.lands(false);
  s.at(10);
  assert.equal(s.all.wakes(p), null);
  assert.equal(s.says(p, { act: "wake", since: 10 })?.row, 100);
  const lasts = s.all.wakes(p)!;
  assert.ok(lasts > 1.2);
  s.at(10 + lasts / 2);
  assert.notEqual(s.says(p, { act: "walk", pace: 2 })?.since, undefined, "without it the crowd moves his legs");
  assert.deepEqual([s.all.order(p, null as Says | null)?.row, s.says(p, { act: "walk", pace: 2 })?.pace], [100, 0]);
  s.at(10.01 + lasts);
  const walks = { act: "walk", pace: 2 };
  assert.equal(s.says(p, walks), walks);
  assert.ok(!s.all.has(p) && s.free.length === 2);
  assert.equal(s.all.wakes(p), lasts, "the rules still ask how long it was");
});
test("whoever lies there without the physics gets up in the same way, and as recorded when nobody has learnt it", () => {
  const s = street(),
    p = somebody(),
    wakes = { act: "wake", since: 0 };
  assert.equal(s.says(p, wakes)?.row, 100);
  assert.equal(street(2, false).says(p, wakes), wakes);
});
test("without a free row he falls as recorded, and whoever is gone gives his back", () => {
  const s = street(1),
    p = somebody(),
    q = somebody();
  assert.ok(s.all.begin(p, { speed: [0, 0, 0] }));
  assert.equal(s.all.begin(q, { speed: [0, 0, 0] }), false);
  assert.deepEqual(s.says(q, { act: "struck", lies: true }), { act: "struck", lies: true });
  s.all.step([q]);
  assert.deepEqual([s.free, s.dropped], [[100], [0]]);
});
test("children, prams, whoever is spared and everybody at the War Memorial are never thrown", () => {
  const no = { child: false, spared: false, pram: false, grave: false };
  assert.ok(mayBeHit(no));
  for (const one of ["child", "spared", "pram", "grave"] as const)
    assert.equal(mayBeHit({ ...no, [one]: true }), false, one);
});
test("a blast throws those near it most, and nobody far away", () => {
  assert.ok(hurls(2, 1) > hurls(6, 1) && hurls(6, 1) > 0 && hurls(12, 1) === 0 && hurls(12, 3) > 0);
});
test("in the water he does not get up but turns upright, whatever he was told, and whoever was shot floats on", () => {
  const s = street(2, true, () => -1.45),
    p = somebody(),
    lies = { act: "struck", lies: true };
  s.all.begin(p, { speed: [0, 0, 0] });
  s.lands(false);
  s.at(4);
  assert.deepEqual([s.says(p, { act: "holds", lies: true })?.high, s.all.wakes(p)], [0, null]);
  const o = s.says(p, lies);
  assert.deepEqual([o?.act, o?.high, o?.row], ["stand", -1.45, 100]);
  s.at(4.5);
  assert.equal(s.says(p, lies)?.high, -1.45);
  s.at(6);
  assert.equal(s.says(p, lies), lies);
  assert.ok(!s.all.has(p) && s.free.length === 2 && s.all.wakes(p) === null);
});
