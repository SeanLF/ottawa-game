import assert from "node:assert/strict";
import { test } from "node:test";
import type { Parked } from "../../life/traffic/traffic.ts";
import { powers } from "../player/powers.ts";
import { before, fitted, hoist } from "./tow-lift.ts";

const car = { front: 2.3, rear: -2.3, wide: 1.85 },
  him = { x: 500, y: 900, z: 0, face: 0 },
  anywhere = () => true;
const town = (people: { x: number; y: number }[] = [], free: (x: number, y: number) => boolean = anywhere) => {
  const one = { model: "sedan", x: 500, y: 901.6, z: 0, face: 0, car: {} } as unknown as Parked,
    parked = [one],
    stays: Parked[] = [];
  const street = {
    parked,
    rides: [],
    make: () => car,
    park: () => null,
    lifts: (p: Parked) => {
      parked.splice(parked.indexOf(p), 1);
      return {
        at: () => {},
        down: (to: object) => {
          parked.push(Object.assign(p, to));
        },
      };
    },
  };
  return {
    one,
    parked,
    stays,
    strong: hoist({
      street: () => street,
      yard: () => null,
      free,
      ground: () => 0,
      people: () => people,
      may: () => true,
      stays: (p) => {
        stays.push(p);
      },
    }),
  };
};
const holds = (strong: ReturnType<typeof hoist>, seconds: number, keeps = true): void => {
  for (let t = 0; t < seconds; t += 1 / 60) strong.step(1 / 60, him, 0.53, keeps, t);
};
test("up with the first press, down before him with the second, and never on him", () => {
  const { one, parked, stays, strong } = town();
  assert.equal(strong.press(him), true);
  assert.equal(parked.length, 0);
  assert.equal(powers.holds, true);
  holds(strong, 2);
  assert.equal(strong.press(him), true);
  holds(strong, 2);
  assert.deepEqual([parked.length, powers.holds, stays.length], [1, false, 1]);
  assert.ok(one.x + car.rear > him.x + 0.5);
});
test("no car comes down on somebody, on a wall or on another car", () => {
  const spot = before(him, car);
  assert.ok(fitted(spot, car, anywhere, [], []));
  assert.ok(!fitted(spot, car, anywhere, [{ x: spot.x + 1, y: spot.y + 0.5 }], []));
  assert.ok(!fitted(spot, car, (x) => x < spot.x + 1, [], []));
  assert.ok(!fitted(spot, car, anywhere, [], [{ x: spot.x + 3, y: spot.y + 1 }]));
  const { strong } = town([{ x: spot.x, y: spot.y }]);
  strong.press(him);
  holds(strong, 2);
  assert.equal(strong.press(him), null);
  assert.equal(strong.holds(), true);
  holds(strong, 0.1, false);
});
test("when he may not hold it any longer it stands where it stood", () => {
  const { one, strong } = town();
  strong.press(him);
  holds(strong, 1);
  holds(strong, 0.1, false);
  assert.deepEqual([one.x, one.y, strong.holds()], [500, 901.6, false]);
});
test("nothing is lifted at the War Memorial", () => {
  const { strong } = town();
  assert.equal(strong.near({ x: 95, y: 374 }), null);
});
