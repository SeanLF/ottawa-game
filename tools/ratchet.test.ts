import assert from "node:assert/strict";
import { test } from "node:test";
import { type Counts, countAll, countsIn, judge, shrunk } from "./ratchet.ts";

const kept: Counts = {
  casts: 2,
  moduleLets: 2,
  swallowed: 2,
  jsonUnread: 2,
  decisions: 2,
  twins: 2,
  privates: 2,
  long: { "src/a.ts": 1300 },
};

test("double casts, module lets and swallowed errors are counted where they are", () => {
  const found = countsIn(
    "src/a/a.ts",
    `let one = 1, two = 2;
export let three = 3;
function f() { let inner = 0; return inner; }
const x = one as unknown as string, y = (one as unknown) as string, z = one as string;
go().catch(() => {});
go().catch(() => undefined);
go().catch((why) => console.error(why));
try { f(); } catch {}
try { f(); } catch { two = 0; }`,
  );
  assert.deepEqual(found, { casts: 2, moduleLets: 3, swallowed: 3, decisions: 0, privates: 0, unread: [] });
});

test("every reach into a private field of a library counts, in the game and not in its tests", () => {
  const source = `interface Inner { _nodes: object; _draw(): void; open: number }
class City extends Renderer { declare _queue: Map<string, string>; override _render() { return this._queue.size; } }
const { _pipelines: line, scene } = real;
real._version = 1;
const tile = geometry.attributes._tile, other = geometry.attributes["_seed"], skip = (_left: number, right: number) => right;`;
  assert.equal(countsIn("src/a/a.ts", source).privates, 7);
  assert.equal(
    countAll([
      ["src/a.ts", source],
      ["src/b.test.ts", source],
      ["tools/c.ts", source],
    ]).privates,
    7,
  );
});

test("a json file counts when a page module reads it past no schema", () => {
  const found = countsIn(
    "src/a/a.ts",
    `import raw from "./read.json" with { type: "json" };
import bare from "@/b/bare.json" with { type: "json" };
const rows = z.array(word).parse(raw.rows);
const other = JSON.parse(bare.text);
const late = import("../late.json");`,
  );
  assert.deepEqual(found.unread, ["src/late.json", "src/b/bare.json"]);
});

test("one json file read twice counts once, and a test does not count", () => {
  const read = 'import raw from "./a.json";\nuse(raw);\n';
  assert.equal(
    countAll([
      ["src/a.ts", read],
      ["src/b.ts", read],
      ["src/c.test.ts", 'import raw from "./c.json";\n'],
    ]).jsonUnread,
    1,
  );
});

test("every branch and loop in main.ts counts, and none in another file", () => {
  const wiring = `if (a) b();
const c = d ? e : f, g = h && i, j = k || l, m = n ?? o;
for (const p of q) r();
for (let s = 0; s < 1; s++) t();
for (const u in v) w();
while (x) y();
do z(); while (x);
switch (a) { case 1: break; default: break; }
a ??= b;
const plain = a?.b;`;
  assert.equal(countAll([["src/main.ts", wiring]]).decisions, 13);
  assert.equal(countAll([["src/a.ts", wiring]]).decisions, 0);
});

test("only a file over 1200 lines is listed", () => {
  assert.deepEqual(
    countAll([
      ["a.py", "x\n".repeat(1200)],
      ["b.py", "x\n".repeat(1201)],
    ]).long,
    { "b.py": 1201 },
  );
});

test("a higher number or a new long file fails as risen", () => {
  assert.deepEqual(judge(kept, { ...kept, casts: 3, long: { "src/a.ts": 1301, "src/b.ts": 1201 } }), {
    rose: ["casts: 3, at most 2", "src/a.ts lines: 1301, at most 1300", "src/b.ts: 1201 lines, at most 1200"],
    fell: [],
  });
});

test("a lower number asks to be written down, and shrinking never raises one", () => {
  const now: Counts = { ...kept, casts: 1, swallowed: 5, long: { "src/b.ts": 1201 } };
  assert.deepEqual(judge(kept, now).fell, [
    "casts: 1, lower it from 2",
    "src/a.ts: no longer over 1200 lines, remove it",
  ]);
  assert.deepEqual(shrunk(kept, now), { ...kept, casts: 1, long: {} });
});

test("two functions whose variables have other names are one twin group, but a number or method breaks it", () => {
  const withMethod = (method: string, variable: string) =>
    `export function ${variable}Call(values: number[], ${variable}: number, other: number) {
  const sum = ${variable} + other;
  values.${method}(sum);
  if (sum > 2) return sum * 3;
  return sum - other;
}`;
  assert.equal(
    countAll([
      ["src/a/a.ts", withMethod("push", "alpha")],
      ["src/b/b.ts", withMethod("push", "beta")],
    ]).twins,
    1,
  );
  assert.equal(
    countAll([
      ["src/a/a.ts", withMethod("push", "alpha")],
      ["src/b/b.ts", withMethod("push", "beta").replace("sum > 2", "sum > 3")],
    ]).twins,
    0,
  );
  assert.equal(
    countAll([
      ["src/a/a.ts", withMethod("push", "alpha")],
      ["src/b/b.ts", withMethod("includes", "beta")],
    ]).twins,
    0,
  );
});
