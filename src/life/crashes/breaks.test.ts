import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { meetsPart, stuffOf } from "../../place/street/furniture/aimed-surface.ts";
import { guns } from "../../play/games/zombies/guns.ts";
import { blades } from "../../play/melee/blades.ts";
import { shots, things, type Worn, wears, windows } from "./damage-rules.ts";
import { bitAt, ends, type Spill } from "./debris-motion.ts";
import { type Broken, broken, isSame, type Pane, packed, plainPane } from "./pane-breaking.ts";

const strikes = (name: string, much: number, times: number, apart = 1): number | null => {
  let was: Worn | undefined;
  for (let k = 0; k < times; k += 1) {
    const now = wears(things[name], was, much, k * apart);
    if (now.falls) return k + 1;
    was = now;
  }
  return null;
};
test("a bin and a sign give way to a few bullets, and no lamp post, traffic light or hydrant ever does", () => {
  const { breaks } = guns.pistol;
  assert.ok((strikes("bin", breaks, 20) ?? 99) <= 3 && (strikes("stop_sign", breaks, 20) ?? 99) <= 8);
  for (const [name, { deed, holds }] of Object.entries(things))
    if (deed === "lamp" || deed === "signal" || holds > shots.thin)
      assert.equal(strikes(name, guns.rifle.breaks, 500), null, name);
});
test("what he shot at long ago counts from the beginning again", () =>
  assert.equal(strikes("stop_sign", guns.pistol.breaks, 50, shots.rests + 1), null));
const pane: Pane = { x: 10, y: 20, z: 5, ax: 0, ay: 1, wide: 1, high: 1.2 },
  hits = (much: number, times: number): Broken => {
    let now: Broken | undefined;
    for (let k = 0; k < times; k += 1) now = broken(now, pane, { u: k ? 0.9 : 0.1, v: 0 }, much, k);
    return now!;
  };
test("the first shot cracks a window where it hit, the second brings it down, and every blade does it at once", () => {
  const once = hits(guns.pistol.breaks, 1),
    twice = hits(guns.pistol.breaks, 2);
  assert.ok(!once.open && twice.open && once.u === 0.1 && twice.u === 0.1);
  for (const [name, { breaks }] of Object.entries(blades)) assert.ok(hits(breaks, 1).open, name);
  assert.equal(broken(twice, pane, { u: 0, v: 0 }, 9, 7), twice);
  assert.ok(isSame(once, twice) && packed(twice).length === 12 && packed(twice)[10] === 2);
});
test("a window of a plain wall holds the place he aims at, lies within the wall and is the same one from everywhere on it", () => {
  for (const kind of [0, 1, 2, 4, 5])
    for (const seed of [0.13, 0.6, 0.91]) {
      const wall = { long: 13.4, top: 9.6, foot: 0.2, part: 0, seed, kind },
        seen = new Map<string, number>();
      for (let u = 0.05; u < 13.4; u += 0.11)
        for (let v = 0.3; v < 9.6; v += 0.13) {
          const hole = plainPane(wall, u, v);
          if (!hole) continue;
          assert.ok(
            hole.from <= u &&
              u <= hole.to &&
              hole.low <= v &&
              v <= hole.high &&
              hole.from >= 0 &&
              hole.to <= 13.4 &&
              hole.high <= 9.6,
          );
          const key = Object.values(hole)
            .map((n) => n.toFixed(3))
            .join();
          seen.set(key, (seen.get(key) ?? 0) + 1);
        }
      const all = [...seen.keys()].map((k) => k.split(",").map(Number));
      assert.ok(all.length > 1, String(kind));
      for (const [k, a] of all.entries())
        for (const b of all.slice(k + 1))
          assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `${a} ${b}`);
    }
  assert.equal(plainPane({ long: 1.2, top: 9, foot: 0, part: 0, seed: 0.2, kind: 0 }, 0.6, 1.5), null);
});
const spill = (of: Spill["of"]): Spill => ({
  of,
  x: 3,
  y: 4,
  z: 6.4,
  ax: 1,
  ay: 0,
  wide: 1.5,
  high: 1,
  out: [0, -1],
  push: 1.4,
  floor: 4.8,
  t: 77,
  many: 40,
  size: 0.3,
});
test("splinters and letters come down, never go through the ground, and lie flat where they stopped", () => {
  for (const kind of ["glass", "letters"] as const) {
    const s = spill(kind),
      last = ends(s);
    for (let k = 0; k < s.many; k += 1) {
      for (let t = 0; t < last; t += 0.05) {
        const a = bitAt(k, s, t),
          b = bitAt(k, s, t + 0.01);
        assert.ok(a.z >= s.floor - 1e-6 && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.15, `${kind} ${k} at ${t}`);
      }
      const lies = bitAt(k, s, last),
        later = bitAt(k, s, last + 60);
      assert.ok(
        Math.abs(lies.z - s.floor) < 1e-6 && lies.tip === 0 && Math.hypot(later.x - lies.x, later.y - lies.y) < 1e-6,
        `${kind} ${k}`,
      );
      assert.ok((lies.y - s.y) * s.out[1] > (kind === "glass" ? 0 : -3));
    }
  }
});
test("a shot meets the near face of a part, that face looks back at him, and snow on it stops nothing", () => {
  const box = new THREE.BoxGeometry(1, 2, 1),
    look = (code: number): void => {
      box.setAttribute(
        "dye",
        new THREE.BufferAttribute(new Uint8Array(box.getAttribute("position").count * 4).fill(code * 16 + 8), 4, true),
      );
    },
    place = new THREE.Matrix4().compose(
      new THREE.Vector3(5, 1, -3),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.4),
      new THREE.Vector3(2, 1, 2),
    ).elements;
  look(5);
  const met = meetsPart(box, place, [5, 1, 10], [0, 0, -1], 50)!;
  assert.ok(
    met.far > 11.5 &&
      met.far < 12.6 &&
      met.normal[2] > 0.3 &&
      Math.abs(Math.hypot(...met.normal) - 1) < 1e-6 &&
      stuffOf(met.look) === "glass",
  );
  assert.equal(meetsPart(box, place, [5, 1, 10], [0, 0, 1], 50), null);
  assert.equal(meetsPart(box, place, [5, 1, 10], [0, 0, -1], 8), null);
  look(13);
  assert.equal(meetsPart(box, place, [5, 1, 10], [0, 0, -1], 50), null);
});
test("a mailbox is a deed of its own and loses its letters", () =>
  assert.ok(things.post.deed === "mailbox" && things.post.spills === "letters" && windows.most <= 16));
