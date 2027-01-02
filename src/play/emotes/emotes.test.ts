import assert from "node:assert/strict";
import { test } from "node:test";
import { pages } from "../../interface/command-wheel/slots.ts";
import feats from "../achievements/feats.json" with { type: "json" };
import { begun, goneAt, LEAD, LEAVE, type Move, much, next, type Playing, pictureAt, rows } from "./emote-table.ts";
import { answer, honker, type Other } from "./reply-rules.ts";

const DT = 1 / 60,
  calm = { stops: false, off: false };
const run = (from: Playing, seconds: number, now = calm): Playing | null => {
  let p: Playing | null = from;
  for (let t = 0; p && t < seconds; t += DT) p = next(p, DT, now);
  return p;
};
const him = { x: 0, y: 0, look: 0 },
  grown: Other = { x: 5, y: 0, face: Math.PI, own: 0.3, child: false, spared: false, officer: false },
  many = Array.from({ length: 300 }, (_, k) => ({ ...grown, own: k * 1.37 + 0.11 }));

test("a move comes in and goes out softly and ends by itself, a dance goes on", () => {
  for (const [id, { lasts }] of Object.entries(rows) as [Move, (typeof rows)[Move]][]) {
    assert.equal(much(begun(id)), 0, id);
    assert.equal(run(begun(id), (lasts ?? 60) + LEAVE + 0.1) === null, lasts !== undefined, id);
    let was = 0;
    for (let p: Playing | null = begun(id); p && p.t < 5; p = next(p, DT, calm)) {
      const now = much(p);
      assert.ok(Math.abs(now - was) < 0.15, `${id} jumps at ${p.t}`);
      was = now;
    }
  }
});
test("a stick ends what takes his whole body and leaves a wave alone", () => {
  assert.equal(run(begun("dance"), LEAVE + 0.1, { stops: true, off: false }), null);
  assert.equal(run(run(begun("cartwheel"), 0.5)!, LEAVE + 0.1, { stops: true, off: false }), null);
  assert.notEqual(run(begun("wave"), 1, { stops: true, off: false }), null);
  assert.equal(run(begun("wave"), LEAVE + 0.1, { stops: false, off: true }), null);
});
test("nothing of him moves while the camera goes outside", () => {
  assert.equal(much(run(begun("cartwheel", LEAD), LEAD - 0.05)!), 0);
  assert.equal(next(begun("cartwheel", LEAD), DT, { stops: true, off: false }), null);
});
test("a cartwheel never plays past its last picture, a dance goes round", () => {
  assert.equal(pictureAt({ id: "cartwheel", t: 99, ends: 99 }, 53, 30), 52);
  assert.ok(pictureAt({ id: "dance", t: 99.5, ends: Infinity }, 60, 30) < 60);
  assert.deepEqual([goneAt([0, 1, 3], 0.5), goneAt([0, 1, 3], 1.5), goneAt([0, 1, 3], 9)], [0.5, 2, 3]);
});
test("grown people in front of him wave back, not everybody", () => {
  const back = many.filter((p) => answer("wave", him, p)?.does === "greets").length;
  assert.ok(back > 200 && back < 300, `${back}`);
  for (const p of many)
    for (const no of [{ x: -5 }, { x: 40 }, { face: 0 }, { child: true }])
      assert.equal(answer("wave", him, { ...p, ...no }), null);
});
test("a finger gets all three answers from people, and only a shake of the head from an officer", () => {
  assert.deepEqual([...new Set(many.map((p) => answer("rude", him, p)?.does))].sort(), ["fist", "looks", "shocked"]);
  for (const p of many) assert.equal(answer("rude", him, { ...p, officer: true })?.does, "refuses");
});
test("a child and somebody in religious dress never react to a finger", () => {
  for (const p of many)
    for (const who of [{ child: true }, { spared: true }]) assert.equal(answer("rude", him, { ...p, ...who }), null);
});
test("the nearest driver in front of him honks", () => {
  const near = { x: 9, y: 1 },
    far = { x: 20, y: 0 },
    behind = { x: -3, y: 0 };
  assert.equal(honker(him, [far, behind, near]), near);
  assert.equal(honker(him, [behind, { x: 60, y: 0 }]), null);
});
test("the wheel has every move that is not a second part of another, each once", () => {
  assert.deepEqual(
    pages.flatMap(({ slots }) => slots.flatMap((s) => s.move ?? [])).sort(),
    Object.entries(rows)
      .filter(([, r]) => !r.hidden)
      .map(([id]) => id)
      .sort(),
  );
});
test("no achievement asks for a finger at anybody but an officer", () => {
  for (const { id, when } of feats)
    if (when.event === "gestured")
      assert.ok("kinds" in when && when.kinds?.every((k) => ["officer", "cartwheel hill"].includes(k)), id);
});
