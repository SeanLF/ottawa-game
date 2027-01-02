import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { bodyOf, PEOPLE } from "../../../life/people/body.ts";
import rows from "./boaters.json" with { type: "json" };
import { hulls, ribs } from "./hulls.ts";
import {
  type Act,
  boats,
  heldAt,
  holds,
  idle,
  inHands,
  isPaddled,
  type Paddled,
  type Side,
  type Stroke,
  stroked,
  tipOf,
  tools,
  waterAt,
} from "./paddle-rules.ts";
import { paddler } from "./paddling-poses.ts";

const kinds = Object.keys(boats) as Paddled[],
  sides: Side[] = [1, -1],
  deepOf = (kind: Paddled): number => rows.kinds.find((k) => k.name === kind)?.deep ?? 0,
  water = (kind: Paddled): number => waterAt(kind, deepOf(kind));
const acts = (kind: Paddled): Act[] => [
  "rest",
  "takes",
  "pulls",
  "lays",
  "stows",
  ...(boats[kind].over ? ["over" as const] : []),
];
const tip = (kind: Paddled, side: Side, u: number, act: Act = "pulls") =>
  tipOf(kind, heldAt(kind, act, side, u, holds()), side);
const run = (kind: Paddled, seconds: number, go: number, turn = 0, s: Stroke = idle(), dt = 1 / 60) => {
  const seen: { t: number; s: Stroke; dips: boolean }[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const dips = stroked(s, kind, go, turn, dt);
    seen.push({ t, s: { ...s }, dips });
  }
  return seen;
};

test("a blade works under the water from ahead to behind, and comes back over it", () => {
  for (const kind of kinds)
    for (const side of sides) {
      let was = tip(kind, side, 0.08);
      for (let u = 0.12; u < 0.38; u += 0.04) {
        const now = tip(kind, side, u);
        assert.ok(now[1] < water(kind) - 0.1, `${kind} ${u}: ${now[1]}`);
        assert.ok((now[2] - was[2]) * (boats[kind].back ? -1 : 1) < 0 && Math.sign(now[0]) === side);
        was = now;
      }
      for (let u = boats[kind].out; u < (boats[kind].tool === "double" ? 0.94 : 0.96); u += 0.04)
        assert.ok(tip(kind, side, u)[1] > water(kind), `${kind} ${u}`);
    }
});
test("the shaft never goes through the side of the boat", () => {
  for (const kind of kinds) {
    const [ahead, top] = boats[kind].seat,
      r = ribs(hulls[kind], 60);
    for (const act of acts(kind))
      for (const side of sides)
        for (let u = 0; u <= 1; u += 0.02) {
          const { at, way } = heldAt(kind, act, side, u, holds());
          for (let s = boats[kind].tool === "double" ? -1.1 : 0; s < 1.4; s += 0.03) {
            const [x, y, z] = [0, 1, 2].map((k) => at[k] + way[k] * s),
              there = ahead + (boats[kind].back ? -z : z),
              rib = r.reduce((a, b) => (Math.abs(b[0][0] - there) < Math.abs(a[0][0] - there) ? b : a)),
              half = Math.abs(rib[0][1]),
              high = rib[0][2] - top;
            if (Math.abs(rib[0][0] - there) < 0.06 && Math.abs(Math.abs(x) - half) < 0.03)
              assert.ok(
                y > high - 0.005,
                `${kind} ${act} ${side} ${u.toFixed(2)}: ${(y - high).toFixed(3)} at ${z.toFixed(2)}`,
              );
          }
        }
  }
});
const AWAY = process.env.CITY || existsSync(PEOPLE) ? false : "needs the models of the people";
test("both hands of a man and of a woman reach the shaft all the time, and no elbow breaks", { skip: AWAY }, () => {
  for (const id of ["Male_Adult_08", "Female_Adult_01"]) {
    const draw = paddler(bodyOf(id));
    for (const kind of kinds)
      for (const act of acts(kind))
        for (const side of sides)
          for (let u = 0; u <= 1; u += 1 / 24) {
            const { off, bend } = draw(kind, act, side, u);
            assert.ok(off < 0.02, `${id} ${kind} ${act} ${side} ${u.toFixed(2)}: ${off.toFixed(3)}`);
            assert.ok(bend.elbow > 0.5, `${id} ${kind} ${act} ${u.toFixed(2)}: elbow ${bend.elbow.toFixed(2)}`);
          }
  }
});
test("one hand at most is off the shaft, and only while he changes sides", () => {
  for (const kind of kinds)
    for (const act of acts(kind))
      for (let u = 0; u <= 1; u += 0.02)
        assert.ok(act === "over" || Math.abs(heldAt(kind, act, 1, u, holds()).lift) < 1e-6);
});
test("the blade goes in on the beat of the sound, and there is no sound between", () => {
  const dips = run("kayak", 10, 1)
    .filter((o) => o.dips)
    .map((o) => o.t);
  assert.ok(dips.length >= 11);
  for (let k = 1; k < dips.length; k += 1)
    assert.ok(Math.abs(dips[k] - dips[k - 1] - rows.helm.rules.stroke) < 0.02, `${dips[k] - dips[k - 1]}`);
  for (const { s, dips: d } of run("canoe", 12, 1)) if (d) assert.ok(s.act === "pulls" && s.u < 0.05);
});
test("in a canoe he makes a few strokes on one side and then changes, in a kayak every time", () => {
  const sidesOf = (kind: Paddled) =>
      run(kind, 30, 1)
        .filter((o) => o.dips)
        .map((o) => o.s.side),
    canoe = sidesOf("canoe"),
    kayak = sidesOf("kayak");
  assert.deepEqual(canoe.slice(0, 11), [1, 1, 1, 1, 1, -1, -1, -1, -1, -1, 1]);
  kayak.forEach((s, k) => {
    if (k) assert.equal(s, -kayak[k - 1]);
  });
});
test("in a bend he works on the outer side, and on the inner one when he goes back", () => {
  for (const turn of [1, -1])
    for (const go of [1, -1]) {
      const last = run("canoe", 14, go, turn)
        .filter((o) => o.s.act === "pulls")
        .slice(-60);
      assert.ok(
        last.every((o) => o.s.side === turn * go),
        `${turn} ${go}`,
      );
    }
});
test("when he brakes the blade goes the other way", () => {
  const all = run("canoe", 4, -1).filter((o) => o.s.act === "pulls");
  for (let k = 1; k < all.length; k += 1) assert.ok(all[k].s.u < all[k - 1].s.u || all[k - 1].s.u < 0.05);
  assert.ok(all.some((o) => o.dips && Math.abs(o.s.u - boats.canoe.out) < 0.05));
});
test("the paddle never jumps, however he starts, turns, brakes and stops, and it ends across his knees", () => {
  for (const kind of kinds)
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      const s = idle(),
        was = heldAt(kind, s.act, s.side, s.u, holds()),
        now = holds();
      for (let t = 0; t < 60; t += dt) {
        const go = t > 56 ? 0 : Math.round(Math.sin(t * 0.7) + Math.sin(t * 0.31)),
          turn = Math.sin(t * 0.23) > 0.3 ? 1 : 0;
        stroked(s, kind, go, turn, dt);
        heldAt(kind, s.act, s.side, s.u, now);
        const [a, b] = [was, now].map((h) => h.at.map((v, q) => v + h.way[q] * 0.9)),
          far = Math.hypot(...a.map((v, q) => v - b[q]));
        assert.ok(far < 6 * dt + 0.02, `${kind} ${t.toFixed(2)} ${s.act} ${s.u.toFixed(2)}: ${far.toFixed(3)} m`);
        Object.assign(was, { at: [...now.at], way: [...now.way] });
      }
      assert.equal(s.act, "rest");
    }
});
test("only boats that are paddled have a paddle, and each has a seat inside of it", () => {
  assert.ok(!isPaddled("tour"));
  for (const kind of kinds)
    assert.ok(
      Math.abs(boats[kind].seat[0]) < rows.helm.kinds[kind].long / 2 &&
        (boats[kind].tool === "oars" || boats[kind].beat === rows.helm.rules.stroke),
    );
});
test("oars go through their locks all the time, both alike, and lie over the water when he rests", () => {
  const lock = boats.rowing.rest[0].slice(4, 7),
    [x, y] = lock,
    { inner } = tools.oars;
  for (const act of acts("rowing"))
    for (const side of sides)
      for (let u = 0; u <= 1; u += 0.02) {
        const { at, way } = heldAt("rowing", act, side, u, holds());
        [x * side, y, lock[2]].forEach((q, k) => {
          assert.ok(Math.abs(at[k] + way[k] * inner! - q) < 1e-6, `${act} ${side} ${u}`);
        });
      }
  for (const side of sides) assert.ok(tip("rowing", side, 0, "rest")[1] > water("rowing") + 0.05);
  assert.deepEqual([inHands("rowing", 1).length, inHands("canoe", 1).length, inHands("kayak", -1)[0]], [2, 1, -1]);
});
test("his hands pass over his knees when he rows, and his back moves with them", { skip: AWAY }, () => {
  const draw = paddler(bodyOf("Male_Adult_08")),
    names = bodyOf("Male_Adult_08").names,
    at = (u: number, bone: string) => draw("rowing", "pulls", 1, u).pose.at[names.indexOf(bone)];
  for (let u = 0; u < 1; u += 0.04) {
    const hand = at(u, "hand_l"),
      knee = at(u, "calf_l");
    if (Math.abs(hand.z - knee.z) < 0.2)
      assert.ok(hand.y > knee.y + 0.07, `${u.toFixed(2)}: ${(hand.y - knee.y).toFixed(3)}`);
  }
  assert.ok(at(0, "head").z > at(0.45, "head").z + 0.3);
});
