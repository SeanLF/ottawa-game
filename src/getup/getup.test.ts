import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { cellsOf, frame, hipsOf, LIMBS, type Placed, piecesOf, placed, type Root, strung } from "../physics/body.ts";
import { chosen } from "./choose.ts";
import { getup, takesFrom, WIDE } from "./getup.ts";

const HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  HIPS = LIMBS.indexOf("pelvis"),
  CHEST = LIMBS.indexOf("chest"),
  UP = new Vector3(0, 1, 0),
  sort = "Male_Adult";
/** A stiff body: `nod` lays it on its back or its front, `roll` turns it over along its length, `way` turns it on the ground. */
const laid = (nod: number, roll: number, way: number, high: number, at: [number, number] = [0, 0]): Placed[] => {
  const all = placed(),
    q = new Quaternion()
      .setFromAxisAngle(UP, way)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), nod))
      .multiply(new Quaternion().setFromAxisAngle(UP, roll));
  for (const p of all) p.turn.copy(q);
  all[HIPS].at.set(at[0], high, at[1]);
  strung(sort, 1, all);
  return all;
};
const cells = (pieces: Placed[], root = HERE): Float32Array => {
    const out = new Float32Array(WIDE);
    cellsOf(sort, pieces, root, out);
    return out;
  },
  BACK = -Math.PI / 2,
  FRONT = Math.PI / 2,
  TALL = frame(sort).holds[HIPS].y;
/** Two takes for everybody and one for the old: he lies, sits half up and stands. */
const table = {
    fps: 10,
    takes: {
      back: { first: 0, count: 9, lies: 3 },
      front: { first: 9, count: 9, lies: 3 },
      "old-back": { first: 18, count: 9, lies: 3, old: true as const },
    },
  },
  film = (nod: number): Float32Array[] =>
    Array.from({ length: 9 }, (_, k) => {
      const u = Math.max(0, k - 3) / 5;
      return cells(laid(nod * (1 - u), 0, 0, 0.12 + (TALL - 0.12) * u, [0, 0.5 * (1 - u)]));
    });
const takes = takesFrom(sort, table, Float32Array.from([BACK, FRONT, BACK].flatMap(film).flatMap((c) => [...c]))),
  LAY: Root = { x: 30, y: 2, z: -12, turn: 0.4, size: 1 };
const lies = (nod: number, roll: number, way: number): Float32Array =>
  cells(laid(nod, roll, way, 2.12, [30.2, -12.3]), LAY);
test("who lies on his back gets up from the back and who lies on his front from the front, whichever way he lies on the ground", () => {
  for (let k = 0; k < 24; k += 1)
    for (const roll of [-0.6, 0, 0.6]) {
      const way = (k * Math.PI) / 12;
      assert.equal(getup(sort, takes, lies(BACK, roll, way), LAY)?.take, "back", `${way} ${roll}`);
      assert.equal(getup(sort, takes, lies(FRONT, roll, way), LAY)?.take, "front", `${way} ${roll}`);
    }
});
test("his hips stay where they are until he lies as in the take, and he neither spins nor jumps", () => {
  const out = new Float32Array(WIDE),
    now = placed(),
    was = placed();
  for (let k = 0; k < 24; k += 1)
    for (const nod of [BACK, FRONT]) {
      const bones = lies(nod, 0.5, (k * Math.PI) / 12),
        up = getup(sort, takes, bones, LAY)!,
        from = hipsOf(bones, LAY);
      piecesOf(sort, bones, LAY, was);
      const long = new Vector3().copy(was[CHEST].at).sub(was[HIPS].at).setY(0).normalize();
      for (let age = 0; age <= up.lasts; age += 1 / 60) {
        up.at(age, out);
        piecesOf(sort, out, up.root, now);
        now.forEach((p, i) => {
          assert.ok(p.at.distanceTo(was[i].at) < 0.12, `${LIMBS[i]} jumps ${p.at.distanceTo(was[i].at)} at ${age}`);
          was[i].at.copy(p.at);
        });
        if (age > up.over) continue;
        const hips = hipsOf(out, up.root);
        assert.ok(Math.hypot(hips.x - from.x, hips.z - from.z) < 0.01, `the hips slide at ${age}`);
        assert.ok(
          new Vector3().copy(now[CHEST].at).sub(now[HIPS].at).setY(0).normalize().dot(long) > 0.95,
          `he spins at ${age}`,
        );
      }
      assert.ok(now[HIPS].at.y - 2 > TALL - 0.06, "he stands in the end");
    }
});
test("the old get up in their own way, slower when they have to do it like the others, and nobody else does it like them", () => {
  const back = lies(BACK, 0, 1),
    front = lies(FRONT, 0, 1);
  assert.equal(getup(sort, takes, back, LAY, { manner: "old" })?.take, "old-back");
  assert.equal(getup(sort, takes, front, LAY, { manner: "old" })?.take, "front");
  assert.ok(getup(sort, takes, front, LAY, { manner: "old" })!.lasts > getup(sort, takes, front, LAY)!.lasts);
  assert.ok(getup(sort, takes, back, LAY, { rate: 0.8 })!.lasts > getup(sort, takes, back, LAY)!.lasts);
});
test("he does not stand up into a wall when another way is nearly as good", () => {
  const on = laid(BACK, Math.PI / 2, 0, 0.12),
    first = chosen(on, 1, takes.starts)!,
    wall = Math.sign(first.root.z - on[HIPS].at.z),
    free = (_: number, z: number): boolean => Math.sign(z - on[HIPS].at.z) !== wall,
    other = chosen(on, 1, takes.starts, undefined, free)!;
  assert.notEqual(other.start.take, first.start.take);
  assert.ok(free(other.root.x, other.root.z));
  assert.ok(
    chosen(on, 1, takes.starts, undefined, () => false),
    "he gets up all the same when there is no room anywhere",
  );
});
