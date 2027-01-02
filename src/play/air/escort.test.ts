import assert from "node:assert/strict";
import { test } from "node:test";
import {
  arrive,
  type Body,
  type Escort,
  escort,
  escorts,
  type Flown,
  flown,
  mayFire,
  NONE,
  slot,
  type Wing,
} from "./escort.ts";

const DT = 0.1,
  HIM: Flown = {
    x: 9000,
    y: -9000,
    up: true,
    shoots: true,
    lift: 900,
    turns: 0,
    obeys: false,
    dead: false,
    beside: false,
  };
const flies = (him: (t: number, s: Escort) => Partial<Flown>, to: number, state: Escort = NONE, from = 0) => {
  const said: [number, string][] = [],
    fired: [number, string][] = [];
  for (let t = from; t < to; t += DT) {
    const next = escorts(state, { ...HIM, beside: t > 75, ...him(t, state) }, t, DT);
    state = next.state;
    if (next.says) said.push([t, next.says]);
    if (next.fires) fired.push([t, next.fires]);
  }
  return { state, said, fired };
};
test("an airliner is escorted and told to land, and never shot at", () => {
  assert.ok(escort.kinds.filter((k) => k.kind < 2).every((k) => !k.shoots));
  const { said, fired, state } = flies(() => ({ shoots: false }), 600);
  assert.equal(state.phase, "first");
  assert.deepEqual(fired, []);
  assert.ok(said.length > 5 && said.every(([, what]) => what === "follow"));
});
test("a fighter gets two warnings, then a burst past the nose, and only then hits", () => {
  const { said, fired } = flies(() => ({}), 160);
  assert.deepEqual(said.map(([, what]) => what).slice(0, 3), ["follow", "last", "warned"]);
  assert.ok(said[0][0] >= 60 && said[0][0] <= 90, String(said[0][0]));
  assert.equal(fired[0][1], "past");
  assert.ok(fired[0][0] - said[0][0] > 30);
  assert.ok(fired.slice(1).length > 3 && fired.slice(1).every(([, what]) => what === "hit"));
  assert.ok(
    flies(() => ({ turns: 1 }), 160)
      .fired.slice(1)
      .every(([, what]) => what === "miss"),
  );
});
test("no shot falls within 3 km of the Hill or over downtown", () => {
  for (const at of [
    { x: -52, y: 387 },
    { x: 95, y: 374 },
    { x: 2300, y: -1700 },
    { x: -2100, y: 2100 },
    { x: -52, y: 3300 },
  ]) {
    assert.equal(mayFire(at), false);
    assert.deepEqual(flies(() => at, 300).fired, []);
  }
  assert.equal(mayFire(HIM), true);
});
test("whoever turns to the airport is not shot at, and gets no shot at once when he turns away", () => {
  assert.deepEqual(flies(() => ({ obeys: true }), 400).fired, []);
  const { fired } = flies((t) => ({ obeys: t > 130 && t < 160 }), 170);
  assert.ok(fired.every(([t]) => t <= 130.1 || t > 160.5));
});
test("half a minute low and they have lost him; a moment low is not enough", () => {
  assert.equal(flies(() => ({ lift: 80 }), 200).state.phase, "home");
  assert.notEqual(flies((t) => ({ lift: t % 25 < 20 ? 80 : 400 }), 200).state.phase, "home");
  const lost = flies(() => ({ lift: 80 }), 120);
  assert.deepEqual(flies(() => ({}), 400, lost.state, 120).fired, []);
});
test("on the ground they go home, and somebody whose engine is dead is left alone", () => {
  assert.equal(flies((t) => ({ up: t < 100 }), 110).state.phase, "home");
  assert.equal(flies((t) => ({ up: t < 30 }), 40).state.phase, "none");
  assert.deepEqual(
    flies((t) => ({ dead: t > 130 }), 400).fired.filter(([t]) => t > 130.2),
    [],
  );
});
test("they reach him within 25 seconds, stay beside him in a turn and never touch him or the ground", () => {
  for (const v of [90, 240, 600]) {
    let him: Body = { x: 0, y: 0, z: 900, face: 0, vx: v, vy: 0, up: 0 },
      wings: Wing[] = arrive(him),
      least = Infinity;
    for (let t = 0; t < 70; t += 1 / 30) {
      const face = him.face + (t > 35 ? 0.08 / 30 : 0);
      him = {
        ...him,
        face,
        vx: Math.cos(face) * v,
        vy: Math.sin(face) * v,
        x: him.x + (Math.cos(face) * v) / 30,
        y: him.y + (Math.sin(face) * v) / 30,
        z: t > 50 ? Math.max(5, him.z - 3) : him.z,
      };
      wings = wings.map((w, k) => flown(w, slot(him, k ? -1 : 1, false), him, escort.floor, 1 / 30));
      const far = wings.map((w) => Math.hypot(w.x - him.x, w.y - him.y, w.z - him.z));
      least = Math.min(least, ...far);
      if (t > 25 && t < 50) assert.ok(Math.max(...far) < 120, `${v} ${t}: ${far}`);
      assert.ok(wings.every((w) => w.z >= escort.floor - 20));
    }
    assert.ok(least > 22, `${v}: ${least}`);
  }
});
