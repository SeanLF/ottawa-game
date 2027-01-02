import assert from "node:assert/strict";
import { test } from "node:test";
import { drive } from "./drive.ts";
import { gripOn, onto, type Surface } from "./grip.ts";
import { parked } from "./move.ts";
import table from "./rides.json" with { type: "json" };

const DRY: Surface = { snow: 0, wet: 0, ice: false },
  engine = table.car.engine,
  stops = (on: Surface): number => {
    const m = { ...parked(), vx: 14 },
      still = { ahead: 0, side: 0, hurry: false, look: 0, go: 0, brake: 1 },
      e = onto(engine, gripOn(on));
    let far = 0;
    for (let k = 0; k < 6000 && m.vx > 0.05; k += 1) {
      drive(e, m, still, { slope: 0, most: 0 }, 1 / 60);
      far += m.vx / 60;
    }
    return far;
  };
test("a car needs more road to stop in the wet, more in snow and the most on ice", () => {
  const [dry, wet, snow, ice] = [DRY, { ...DRY, wet: 1 }, { ...DRY, snow: 1 }, { ...DRY, ice: true }].map(stops);
  assert.ok(dry < wet && wet < snow && snow < ice, `${dry} ${wet} ${snow} ${ice}`);
  assert.ok(snow > dry * 1.7 && ice < dry * 6, `${dry} ${snow} ${ice}`);
});
test("on a dry road the engine stays as it is", () => assert.equal(onto(engine, gripOn(DRY)), engine));
test("freezing rain makes every road as slippery as ice", () =>
  assert.equal(gripOn({ ...DRY, wet: 1, glaze: 1 }), gripOn({ ...DRY, ice: true })));
const swings = (on: Surface, speed: number): number => {
  const m = { ...parked(), vx: speed },
    e = onto(engine, gripOn({ ...on, speed })),
    turns = { ahead: 0, side: 1, hurry: false, look: 0, go: 0.3, brake: 0 };
  let most = 0;
  for (let k = 0; k < 90; k += 1) {
    drive(e, m, turns, { slope: 0, most: 0 }, 1 / 60);
    most = Math.max(most, m.drift);
  }
  return most;
};
test("a sudden turn at speed swings the tail out on snow, not on a dry road and not at walking pace", () => {
  const [dry, slow, snow] = [swings(DRY, 16), swings({ ...DRY, snow: 1 }, 5), swings({ ...DRY, snow: 1 }, 16)];
  assert.ok(snow > 0.16 && snow > dry * 1.5 && snow > slow * 1.5, `${dry} ${slow} ${snow}`);
});
test("on a wet road the tyres float only when he drives fast", () => {
  const wet = { ...DRY, wet: 1 };
  assert.equal(gripOn({ ...wet, speed: 14 }), gripOn(wet));
  assert.ok(gripOn({ ...wet, speed: 33 }) < gripOn({ ...DRY, snow: 1 }));
});
test("wet, snow and glaze outside their range grip as at the edge", () => {
  assert.equal(gripOn({ ...DRY, wet: 2 }), gripOn({ ...DRY, wet: 1 }));
  assert.equal(gripOn({ ...DRY, wet: -1 }), gripOn(DRY));
  assert.equal(gripOn({ ...DRY, snow: 2 }), gripOn({ ...DRY, snow: 1 }));
  assert.equal(gripOn({ ...DRY, snow: -1 }), gripOn(DRY));
  assert.equal(gripOn({ ...DRY, glaze: 2 }), gripOn({ ...DRY, glaze: 1 }));
  assert.equal(gripOn({ ...DRY, glaze: -1 }), gripOn(DRY));
});
