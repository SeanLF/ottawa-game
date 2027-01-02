import assert from "node:assert/strict";
import { test } from "node:test";
import { all } from "../../interface/command-wheel/slots.ts";
import gives from "../../play/police/law.json" with { type: "json" };
import { aloft, breaks, type Helm, next, parked, type Run, stands } from "./flying-physics.ts";
import { HELI, helis, KINDS, NAMES } from "./helicopter-kinds.ts";
import { rotor } from "./helicopter-physics.ts";

const STILL: Helm = { ahead: 0, side: 0, hurry: false, up: 0, tilt: 0, look: 0 },
  DT = 1 / 60;
const flies = (
  run: Run,
  helm: Partial<Helm>,
  seconds: number,
): { run: Run; far: number; aside: number; touched: number | null } => {
  let far = 0,
    aside = 0,
    touched: number | null = null;
  for (let t = 0; t < seconds; t += DT) {
    const got = next(run, { ...STILL, ...helm }, DT);
    run = got.run;
    far += (Math.cos(run.face) * run.v - Math.sin(run.face) * run.slip) * DT;
    aside += (Math.sin(run.face) * run.v + Math.cos(run.face) * run.slip) * DT;
    touched ??= got.touched;
  }
  return { run, far, aside, touched };
};
test("it stands on the ground until he pulls it up, and then stands in the air", () => {
  const waits = flies(parked(0, "rotor"), { ahead: 1 }, 3);
  assert.ok(waits.run.down && waits.far === 0 && stands(waits.run));
  const up = flies(parked(0, "rotor"), { up: 1 }, 4).run,
    hangs = flies(up, {}, 20);
  assert.ok(!up.down && up.lift > 15);
  assert.ok(Math.abs(hangs.run.up) < 0.01 && hangs.run.lift > up.lift && Math.abs(hangs.far) < 0.5);
});
test("it tips over to where it goes and carries on for a while when he lets go", () => {
  const goes = flies(aloft(0, 60, "rotor"), { ahead: 1 }, 2).run,
    fast = flies(goes, { ahead: 1 }, 12).run,
    coasts = flies(fast, {}, 2);
  assert.ok(goes.pitch < -0.1, String(goes.pitch));
  assert.ok(fast.v > rotor.speed * 0.95 && coasts.run.v > 15 && coasts.far > 50);
  assert.ok(flies(fast, { ahead: -1 }, 1).run.pitch > 0.05, "it leans back to brake");
});
test("slow it slides sideways, and what it had of speed keeps its way while the nose turns", () => {
  const slides = flies(aloft(0, 60, "rotor"), { side: 1 }, 4);
  assert.ok(slides.aside < -15 && Math.abs(slides.far) < 3 && slides.run.bank > 0.1);
  const was = { ...aloft(0, 60, "rotor"), v: 40 },
    turned = flies(was, { look: Math.PI / 2 }, 0.8);
  assert.ok(turned.aside < 8 && turned.far > 22, `${turned.far} ${turned.aside}`);
});
test("going down it lands softly by itself, and in a hurry it breaks", () => {
  const soft = flies(aloft(0, 60, "rotor"), { up: -1 }, 30),
    hard = flies(aloft(0, 60, "rotor"), { up: -1, hurry: true }, 30);
  assert.ok(
    soft.run.down && soft.touched !== null && soft.touched < 2.5 && !breaks(soft.touched, "rotor"),
    String(soft.touched),
  );
  assert.ok(hard.touched !== null && breaks(hard.touched, "rotor"), String(hard.touched));
  const slides = flies({ ...aloft(0, 1, "rotor"), v: 50 }, { up: -1, ahead: 1 }, 20);
  assert.ok(slides.touched !== null && breaks(slides.touched, "rotor"), "fast over the ground");
});
test("every helicopter has a deed, a slot on the wheel and a name of its own, and only cities with helicopters have one", () => {
  assert.equal(new Set(NAMES).size, KINDS.length);
  assert.equal(helis[0].says, KINDS[HELI].says);
  for (const h of helis) {
    assert.ok(h.gives in gives.gives);
    const slot = [...all.values()].find((s) => s.found?.includes(h.says));
    assert.ok(slot, h.says);
    for (const style of ["today", "cyberpunk", "solarpunk", "old"] as const)
      assert.equal(slot.not?.includes(style) ?? false, !h.cities.includes(style), `${h.says} in ${style}`);
  }
  assert.ok(helis.every((h) => !h.cities.includes("old") && !h.cities.includes("solarpunk")));
});
