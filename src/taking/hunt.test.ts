import assert from "node:assert/strict";
import { test } from "node:test";
import { clear, downed, type Him, type Hunt, hunted, NONE, paceAt, type Top } from "./hunt.ts";
import { drones as rules } from "./law.ts";

const flat: Top = () => 0,
  STEP = 1 / 30,
  dice = (): (() => number) => {
    let k = 7;
    return () => (k = (k * 16807) % 2147483647) / 2147483647;
  };
const him = (more: Partial<Him> = {}): Him => ({
  x: 0,
  y: 0,
  z: 30,
  vx: 0,
  vy: 0,
  leaves: 1,
  lift: 30,
  covered: false,
  ...more,
});
interface Seen {
  hunt: Hunt;
  t: number;
  seen: boolean;
  fired: number;
  hits: number;
  broke: number;
  near: number;
  far: number;
}
/** So many seconds of it, with the nearest and the farthest of those that see him in the last third. */
const run = (
  secs: number,
  who: (t: number) => Him,
  top: Top = flat,
  from: { hunt: Hunt; t: number } = { hunt: NONE, t: 100 },
): Seen => {
  const luck = dice(),
    out: Seen = { ...from, seen: false, fired: 0, hits: 0, broke: 0, near: Infinity, far: 0 },
    begun = from.t;
  for (; out.t < begun + secs; out.t += STEP) {
    const now = who(out.t - begun),
      next = hunted(out.hunt, now, top, out.t, STEP, luck);
    Object.assign(out, {
      hunt: next.hunt,
      seen: next.seen,
      fired: out.fired + next.fired.length,
      hits: out.hits + next.hits.length,
      broke: out.broke + next.broke.length,
    });
    if (out.t > begun + (secs * 2) / 3)
      for (const d of next.hunt.all)
        if (d.sees) {
          const far = Math.hypot(d.x - now.x, d.y - now.y, d.z - now.z);
          out.near = Math.min(out.near, far);
          out.far = Math.max(out.far, far);
        }
  }
  return out;
};
const up = (h: Hunt): number => h.all.filter((d) => d.fell === null && !d.home).length;

test("they come for his leaves and only after he was up for a while: one, one, two, two, three", () => {
  assert.equal(run(20, () => him({ leaves: 0 })).hunt.all.length, 0);
  assert.equal(run(20, () => him({ lift: rules.over - 1, z: 7 })).hunt.all.length, 0);
  assert.equal(run(20, (t) => him({ lift: t % 2.5 < 2.2 ? 20 : 1 })).hunt.all.length, 0);
  assert.equal(run(rules.after - 0.2, () => him()).hunt.all.length, 0);
  const first = run(rules.after + 0.2, () => him()).hunt.all;
  assert.equal(first.length, 1);
  assert.ok(Math.hypot(first[0].x, first[0].y) > rules.from - 5);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((leaves) => up(run(20, () => him({ leaves })).hunt)),
    rules.comes,
  );
});
test("they stay between nine and fourteen metres off him, also while he flies at twenty", () => {
  for (const v of [0, 12, 20]) {
    const { near, far, seen } = run(30, (t) => him({ leaves: 5, x: v * t, vx: v }));
    assert.ok(
      seen && near > rules.near - 0.5 && far < rules.far + 0.5,
      `${v} m/s: ${near.toFixed(1)} to ${far.toFixed(1)}`,
    );
  }
});
test("whoever darts at one can reach it with a bat", () => {
  const luck = dice(),
    begun = run(20, () => him());
  let { hunt } = begun,
    near = Infinity,
    x = 0,
    y = 0,
    v = 0;
  for (let k = 0; k < 90; k += 1) {
    const [d] = hunt.all,
      way = Math.atan2(d.y - y, d.x - x);
    v = Math.min(34, v + 40 * STEP);
    x += Math.cos(way) * v * STEP;
    y += Math.sin(way) * v * STEP;
    hunt = hunted(
      hunt,
      him({ x, y, vx: Math.cos(way) * v, vy: Math.sin(way) * v }),
      flat,
      begun.t + k * STEP,
      STEP,
      luck,
    ).hunt;
    near = Math.min(near, Math.hypot(hunt.all[0].x - x, hunt.all[0].y - y));
  }
  assert.ok(near < 1.5, `${near.toFixed(1)} m`);
});
test("whoever is faster than they are is lost, and nobody new is sent after a jet", () => {
  const v = paceAt(5) * 4,
    begun = run(12, () => him({ leaves: 5 })),
    jet = run(15, (t) => him({ leaves: 5, x: v * t, vx: v }), flat, begun);
  assert.equal(begun.seen, true);
  assert.equal(jet.seen, false);
  assert.equal(jet.hunt.all.length, 0);
});
test("indoors and under a roof they lose him, look for a while and fly home", () => {
  const begun = run(12, () => him({ leaves: 3 })),
    inside = (): Him => him({ leaves: 3, lift: 0, z: 0, covered: true });
  const soon = run(5, inside, flat, begun),
    late = run(rules.gives + 15, inside, flat, begun);
  assert.equal(begun.seen, true);
  assert.equal(soon.seen, false);
  assert.ok(up(soon.hunt) > 0);
  assert.equal(late.hunt.all.length, 0);
});
test("a house between them hides him, until they are over it", () => {
  const house: Top = (x) => (x > 20 && x < 40 ? 50 : 0);
  assert.equal(clear({ x: 60, y: 0, z: 30 }, { x: 0, y: 0, z: 30 }, house), false);
  assert.equal(clear({ x: 60, y: 0, z: 90 }, { x: 0, y: 0, z: 30 }, house), true);
});
test("none ever flies through a house: in a narrow street they stay over him", () => {
  const street: Top = (_, y) => (Math.abs(y) > 5 ? 24 : 0);
  let hunt = NONE,
    seen = 0;
  const luck = dice();
  for (let k = 0; k < 900; k += 1) {
    const next = hunted(hunt, him({ z: 9, lift: 9, x: k * STEP * 8, vx: 8, leaves: 5 }), street, k * STEP, STEP, luck);
    hunt = next.hunt;
    for (const d of hunt.all) assert.ok(d.z > street(d.x, d.y), `${k}: ${d.z.toFixed(1)}`);
    if (k > 450) seen += Number(next.seen);
  }
  assert.ok(seen > 400, `seen ${seen} of 449`);
});
test("with one leaf they only watch, from two on they shoot, and never from afar", () => {
  assert.equal(run(30, () => him()).fired, 0);
  const two = run(30, () => him({ leaves: 2 })),
    v = paceAt(2) - 1;
  assert.ok(two.fired > 8 && two.hits > 0 && two.hits < two.fired);
  assert.ok(run(30, (t) => him({ leaves: 2, x: v * t, vx: v })).hits < two.hits);
});
test("who crouches is seen from half as far, and what covers him takes the shots", () => {
  const near = (seen: number): number => {
    let far = 0;
    for (let x = 0; x < 130; x += 5) {
      const { hunt } = hunted(
        {
          ...NONE,
          up: 90,
          called: true,
          seen: 100,
          all: [
            {
              id: 0,
              x,
              y: 0,
              z: 40,
              vx: 0,
              vy: 0,
              vz: 0,
              face: 0,
              ring: 0,
              sees: false,
              looks: 0,
              fires: Infinity,
              home: false,
              fell: null,
              lies: null,
            },
          ],
        },
        him({ seen }),
        flat,
        100,
        STEP,
        dice(),
      );
      if (hunt.all[0].sees) far = x;
    }
    return far;
  };
  assert.ok(near(0.5) > 0 && near(0.5) < near(1) * 0.6);
  const open = run(40, () => him({ leaves: 5 })),
    safe = run(40, () => him({ leaves: 5, hides: () => true }));
  assert.ok(open.hits > 0 && safe.fired > 0);
  assert.equal(safe.hits, 0);
});
test("one that is hit falls, breaks once, lies there and is gone, and the next one takes its time", () => {
  const begun = run(12, () => him({ leaves: 1 })),
    [one] = begun.hunt.all,
    down = { hunt: downed(begun.hunt, one.id, { x: 1, y: 0 }, 1, begun.t), t: begun.t };
  const soon = run(rules.again - 1, () => him(), flat, down),
    later = run(rules.again + 1, () => him(), flat, down),
    last = run(rules.lies + 5, () => him(), flat, down);
  assert.equal(soon.broke, 1);
  assert.equal(up(soon.hunt), 0);
  assert.equal(soon.hunt.all[0].z, 0);
  assert.equal(up(later.hunt), 1);
  assert.ok(!last.hunt.all.some((d) => d.id === one.id));
});
test("without leaves all of them go home", () => {
  const begun = run(12, () => him({ leaves: 5 }));
  assert.equal(run(10, () => him({ leaves: 0 }), flat, begun).hunt.all.length, 0);
});
