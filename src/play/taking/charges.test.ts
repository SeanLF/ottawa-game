import assert from "node:assert/strict";
import { test } from "node:test";
import { BLANK, bill, charged, due, owed, recalled, type Sheet, summed, wreck, wreckOf } from "./charges.ts";
import { again, gives, insurance } from "./law.ts";

const did = (...all: (keyof typeof gives)[]): Sheet => all.reduce(charged, BLANK);
test("the bill names each deed once with how often, and its sum is what the lines add up to", () => {
  const rows = bill(did("ran", "ran", "ride"), gives, again, insurance).filter((r) => !r.aside),
    sum = (v: string) => Number(v.replace("−", "-").replace(/[$,]/g, ""));
  assert.equal(rows.filter((r) => r.says.startsWith(gives.ran.charge)).length, 1);
  assert.ok(rows.find((r) => r.says.startsWith(gives.ran.charge))?.says.endsWith("× 2"));
  assert.equal(
    sum(rows.at(-1)!.value),
    rows.slice(0, -1).reduce((n, r) => n + sum(r.value), 0),
  );
});
test("a hundred shots are one noise complaint at one price", () => {
  const shots = did(...Array.from({ length: 149 }, () => "bang" as const)),
    [row] = bill(shots, gives, again, insurance);
  assert.deepEqual([row.says, row.value], [gives.bang.charge, `$${gives.bang.fine}`]);
  assert.equal(due(shots, gives, again), gives.bang.fine);
});
test("a long night still fits on the screen, and a clean sheet costs nothing", () => {
  const all = did(...(Object.keys(gives) as (keyof typeof gives)[]));
  assert.ok(bill(all, gives, again, insurance).length <= 9);
  assert.equal(bill(all, gives)[0].says, gives.memorial.charge);
  assert.deepEqual(bill(BLANK, gives), []);
});
test("running somebody over is worse than taking a bike, a shot is worse than both, and a habit costs more each time", () => {
  assert.ok(
    gives.ran.fine > gives.ride.fine * 10 && gives.shot.fine > gives.ran.fine && gives.mountie.fine > gives.shot.fine,
  );
  const prices = [1, 2, 3].map((n) => owed(gives.ran.fine, n, again));
  assert.ok(prices[1] - prices[0] > prices[0] && prices[2] - prices[1] > prices[1] - prices[0]);
});
test("the insurance pays a bent car and the first accident with a person, and never a shot, a blow or a hurt Mountie", () => {
  assert.equal(due(did("vehicle", "vehicle"), gives, again), 0);
  assert.equal(due(did("ran"), gives, again), 0);
  assert.ok(due(did("ran", "ran"), gives, again) >= gives.ran.fine);
  for (const what of ["shot", "blow", "mountie"] as const) assert.equal(due(did(what), gives, again), gives[what].fine);
});
test("who only bent a car hears no remark, who shot somebody hears one under the sum, and at the War Memorial nobody jokes", () => {
  const rows = (...all: Parameters<typeof did>) => bill(did(...all), gives, again, insurance);
  assert.ok(rows("vehicle").every((r) => !r.aside) && rows("vehicle").at(-1)?.value === "$0");
  assert.ok(rows("shot").at(-1)?.aside);
  assert.ok(rows("shot", "memorial").every((r) => !r.aside));
});
test("saying sorry takes a little off, once, and never makes money", () => {
  const last = (sorry: boolean, ...all: Parameters<typeof did>) =>
    bill(did(...all), gives, again, insurance, { regrets: sorry })
      .filter((r) => !r.aside)
      .at(-1)?.value;
  assert.notEqual(last(true, "ride"), last(false, "ride"));
  assert.equal(last(true, "vehicle"), "$0");
});
test("in the 1890s the same bill is in the dollars of that time, and no insurance pays it", () => {
  const values = (old: boolean) =>
    bill(charged(BLANK, "ran"), gives, again, insurance, { old })
      .filter((r) => !r.aside)
      .map((r) => r.value);
  assert.equal(values(true)[0], "$250");
  assert.equal(values(false)[0], "$7,500");
});
test("every line of the receipt stands there in both languages", () => {
  const all = (Object.keys(gives) as (keyof typeof gives)[]).reduce(charged, charged(BLANK, "ran"));
  assert.ok(
    bill(all, gives, again, insurance, { regrets: true, sent: 5 })
      .filter((r) => !r.aside)
      .every((r) => r.dit),
  );
});
test("a bill that comes by mail is never for nothing: he got one of $0, and it said not paid", () => {
  const last = (old: boolean, sent: number) =>
    bill(did("ran"), gives, again, insurance, { old, sent })
      .filter((r) => !r.aside)
      .slice(-2)
      .map((r) => r.value);
  assert.deepEqual(last(false, 5), ["$5", "$5"]);
  assert.equal(last(true, 1)[0], "3¢");
});
test("each vehicle costs what it suffered, on one line, and the insurance pays only for those he did not mean to hit", () => {
  const all = {
      ...gives,
      vehicle: {
        ...gives.vehicle,
        ...summed([
          { cost: 800, meant: false },
          { cost: 4300, meant: true },
        ]),
      },
    },
    sheet = did("vehicle", "vehicle"),
    rows = bill(sheet, all, again, insurance);
  assert.deepEqual([rows[0].says, rows[0].value], [`${gives.vehicle.charge} × 2`, "$5,100"]);
  assert.equal(due(sheet, all, again), 4300);
  assert.equal(due(sheet, all, again, true), 5100);
});
test("more harm to the same vehicle makes it the last line again and counts it once", () => {
  const sheet = recalled(did("vehicle", "window"), "vehicle");
  assert.deepEqual(
    [...sheet],
    [
      ["window", 1],
      ["vehicle", 1],
    ],
  );
  assert.deepEqual([...recalled(did("window"), "vehicle")], [["window", 1]]);
});
test("whatever he breaks in the street costs him something, also when he does it only once", () => {
  for (const what of ["sign", "lamp", "signal", "fence", "thing", "mailbox", "window"] as const)
    assert.ok(due(charged(BLANK, what), gives, again) > 0, what);
});
test("every plane he wrecks is on the bill, and a jet costs millions", () => {
  const cost = (kind?: number) => due(charged(BLANK, wreckOf(kind)), gives, again);
  assert.ok(cost(0) > 5e7 && cost(3) > 5e7 && cost(2) > 1e5 && cost(2) < 5e6, "airliner, fighter and small plane");
  for (const kind of [undefined, 0, 1, 2, 3, 9]) {
    assert.ok(cost(kind) > 0, String(kind));
    assert.ok(wreck(charged(BLANK, wreckOf(kind))));
  }
  assert.ok(!wreck(charged(BLANK, "ride")));
});
