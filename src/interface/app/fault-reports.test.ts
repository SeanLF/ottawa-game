import assert from "node:assert/strict";
import { test } from "node:test";
import { admit, type City, type Known, nothing } from "./city-change-records.ts";
import { faultOf, reporter } from "./fault-reports.ts";
import { usual } from "./tuning-tables.ts";

const known: Known = { models: new Set(), tables: usual };
const broken = (message: string, line = 7) =>
  Object.assign(new TypeError(message), {
    stack: `TypeError: ${message}\n    at floor (http://127.0.0.1:8317/assets/index-a1.js:1:${line})\n    at http://127.0.0.1:8317/src/main.ts?t=12:40:3`,
  });
test("the door hears of each different error once, with the place in the code", () => {
  let city: City = nothing;
  const heard: string[] = [],
    tell = reporter(
      (f) => {
        const v = admit(city, f, known);
        assert.ok(v.ok, JSON.stringify(v));
        city = v.city;
        heard.push(city.fault[f.id].at);
      },
      () => city,
    );
  for (let k = 0; k < 60; k += 1) tell(broken("no floor"));
  tell(broken("no floor", 99));
  assert.deepEqual(heard, ["assets/index-a1.js:1:7 src/main.ts:40:3", "assets/index-a1.js:1:99 src/main.ts:40:3"]);
  reporter(
    () => {
      assert.fail("the door knows it already");
    },
    () => city,
  )(broken("no floor"));
});
test("text from the page can neither forge a line nor steer the terminal of whoever reads it", () => {
  const nasty = 'x\n"f-1" | "all fine"\r\u001b[2J\u001b]0;hi\u0007\u007f\u009b31m',
    bare = /[\u0000-\u001f\u007f-\u009f]/;
  const read = (asked: unknown) => {
    const v = admit(nothing, asked, known);
    assert.ok(v.ok, JSON.stringify(v));
    return v.change.value as Record<string, string>;
  };
  const fault = read({ kind: "fault", id: "f-1", value: { says: nasty, at: nasty } }),
    wish = read({
      kind: "wish",
      id: "w1",
      value: {
        text: `one bench ${nasty}`,
        what: nasty,
        street: nasty,
        x: 0,
        y: 0,
        z: 0,
        on: "ground",
        eye: { x: 0, y: 0, look: 0, tilt: 0, lift: 0 },
        world: "today",
        month: 7,
        hour: 12,
      },
    });
  for (const said of [fault.says, fault.at, wish.what, wish.street, JSON.stringify(wish.text)])
    assert.doesNotMatch(said, bare);
  assert.match(wish.text, /one bench x\n/);
});
test("a page that breaks in ever new ways does not fill the log, and what is thrown need not be an error", () => {
  let sent = 0;
  const tell = reporter(
    () => {
      sent += 1;
    },
    () => nothing,
  );
  for (let k = 0; k < 500; k += 1) tell(broken(`tile ${k}`));
  assert.ok(sent <= 20);
  for (const odd of [undefined, "", "x".repeat(9000), { a: 1 }, broken("y".repeat(9000))])
    assert.ok(admit(nothing, faultOf(odd, "main.ts:3"), known).ok);
});
