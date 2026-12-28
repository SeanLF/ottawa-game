import assert from "node:assert/strict";
import test from "node:test";
import { surface } from "./surfaces.ts";
import { leaf, packRows, resolve, row, rows, thing, type Row } from "./things.ts";

const leafRow = (id: string, shape = id.split(":")[1] ?? id, extra: Record<string, unknown> = {}): Row =>
  leaf.parse({ id, shape, surface: "paint", ...extra });
const thingRow = (id: string, parts: unknown[] | undefined, extra: Record<string, unknown> = {}): Row =>
  thing.parse({ id, parts, ...extra });
const at = (matrix: number[]): [number, number, number] => [matrix[12], matrix[13], matrix[14]];

test("the contract refuses an unknown surface, an unknown field and an id without namespace", () => {
  assert.ok(row.safeParse({ id: "t:x", shape: "pole", surface: "paint" }).success);
  assert.equal(row.safeParse({ id: "x", shape: "pole", surface: "paint" }).success, false);
  assert.equal(row.safeParse({ id: "t:x", shape: "pole", surface: "glass" }).success, false);
  assert.equal(row.safeParse({ id: "t:x", shape: "pole", surface: "paint", extra: 1 }).success, false);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "#ffcc88" }).success, true);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "pale" }).success, false);
});

test("the contract can say a sign face with text and a lantern whose shade glows", () => {
  const made: Row[] = [
    leafRow("t:pole", "pole"),
    leafRow("t:face", "sign_face", { text: "Bank" }),
    thingRow("t:street_sign", [
      { use: "t:pole", at: [0, 0, 0] },
      { use: "t:face", at: [0, 2.2, 0.1], text: "Queen" },
    ]),
    leafRow("t:frame", "lamp_frame"),
    leafRow("t:shade", "lamp_shade", { surface: "neon" }),
    thingRow("t:lantern", [
      { use: "t:frame", at: [0, 0, 0] },
      { use: "t:shade", at: [0, 0.3, 0] },
    ]),
  ];
  const sign = resolve("t:street_sign", {}, made).find((one) => one.leaf === "t:face");
  assert.equal(sign?.text, "Queen");
  assert.deepEqual(
    resolve("t:lantern", {}, made).map((one) => [one.leaf, one.surface]),
    [
      ["t:frame", "paint"],
      ["t:shade", "neon"],
    ],
  );
});

test("resolve nests parts, composes their matrices, and keeps a flat list", () => {
  const made: Row[] = [
    leafRow("t:pole"),
    leafRow("t:cloth", "cloth_shape"),
    thingRow("t:flagpole", [
      { use: "t:pole", at: [0, 0, 0] },
      { use: "t:cloth", at: [0.5, 8, 0], turn: 0.25, scale: 2 },
    ]),
  ];
  const flat = resolve("t:flagpole", {}, made);
  assert.deepEqual(
    flat.map((one) => one.leaf),
    ["t:pole", "t:cloth"],
  );
  assert.deepEqual(at(flat[0].matrix), [0, 0, 0]);
  assert.deepEqual(at(flat[1].matrix), [0.5, 8, 0]);
  assert.equal(flat[1].matrix[0], Math.cos(0.25) * 2);
  assert.equal(flat[1].matrix[2], -Math.sin(0.25) * 2);
});

test("a thing resolves any variant by changing parts by key", () => {
  const made: Row[] = [
    leafRow("t:pole"),
    leafRow("t:canada"),
    leafRow("t:ontario"),
    thingRow(
      "t:flagpole",
      [
        { use: "t:pole", at: [0, 0, 0] },
        { use: "t:canada", at: [0, 7, 0] },
      ],
      { variants: { canada: { "0": {} }, ontario: { "1": { use: "t:ontario" } } } },
    ),
  ];
  assert.equal(resolve("t:flagpole", { variant: "canada" }, made)[1].leaf, "t:canada");
  assert.equal(resolve("t:flagpole", { variant: "ontario" }, made)[1].leaf, "t:ontario");
  assert.throws(() => resolve("t:flagpole", { variant: "ottawa" }, made), /unknown variant/);
});

test("a thing may extend another and change its fields, and extends cycles are refused", () => {
  const made: Row[] = [
    leafRow("t:one", "one"),
    leafRow("t:two", "two"),
    thingRow("t:base", [{ use: "t:one", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("t:red", undefined, {
      extends: "t:base",
      parts: [{ use: "t:two", at: [1, 0, 0] }],
      tags: ["lamp", "red"],
    }),
  ];
  const flat = resolve("t:red", {}, made);
  assert.equal(flat[0].leaf, "t:two");
  assert.deepEqual(at(flat[0].matrix), [1, 0, 0]);
  const cycle: Row[] = [
    thingRow("t:a", undefined, { extends: "t:b", tags: ["a"] }),
    thingRow("t:b", undefined, { extends: "t:a", tags: ["b"] }),
  ];
  assert.throws(() => resolve("t:a", {}, cycle), /cycle/);
});

test("a socket takes things by tag, chosen by a row or by the same seed", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:lamp_a", [{ use: "t:one", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("t:lamp_b", [{ use: "t:two", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("t:shelf", [{ use: "t:one", at: [0, 0, 0] }], {
      tags: ["shelf"],
      sockets: { top: { at: [0, 1, 0], takes: ["lamp"] } },
    }),
  ];
  const first = resolve("t:shelf", { seed: 11 }, made);
  assert.deepEqual(first, resolve("t:shelf", { seed: 11 }, made));
  assert.equal(first.length, 2);
  assert.deepEqual(at(first[1].matrix), [0, 1, 0]);
  const chosen = new Set(Array.from({ length: 32 }, (_, seed) => resolve("t:shelf", { seed }, made)[1].leaf));
  assert.deepEqual([...chosen].sort(), ["t:one", "t:two"]);
  assert.equal(resolve("t:shelf", { seed: 1, sockets: { top: "t:lamp_b" } }, made)[1].leaf, "t:two");
  assert.throws(() => resolve("t:shelf", { sockets: { top: "t:shelf" } }, made), /refuses/);
});

test("use may be a tag and the seed picks one of the things with that tag", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:a", [{ use: "t:one", at: [0, 0, 0] }], { tags: ["pastry"] }),
    thingRow("t:b", [{ use: "t:two", at: [0, 0, 0] }], { tags: ["pastry"] }),
    thingRow("t:case", [{ use: "#pastry", at: [0, 1, 0] }]),
  ];
  assert.deepEqual(resolve("t:case", { seed: 3 }, made), resolve("t:case", { seed: 3 }, made));
  const chosen = new Set(Array.from({ length: 32 }, (_, seed) => resolve("t:case", { seed }, made)[0].leaf));
  assert.deepEqual([...chosen].sort(), ["t:one", "t:two"]);
  assert.throws(() => resolve("t:case", {}, [thingRow("t:case", [{ use: "#missing", at: [0, 0, 0] }])]), /tag/);
});

test("packs add rows and a later pack replaces a row by id", () => {
  const base: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:lamp", [{ use: "t:one", at: [0, 0, 0] }], { tags: ["lamp"] }),
  ];
  const style: Row[] = [
    thingRow("t:lamp", [{ use: "t:two", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("t:extra", [{ use: "t:one", at: [0, 0, 0] }], { tags: ["extra"] }),
  ];
  const merged = packRows(base, style);
  assert.equal(merged.length, 4);
  assert.equal(resolve("t:lamp", {}, merged)[0].leaf, "t:two");
  assert.equal(resolve("t:extra", {}, merged)[0].leaf, "t:one");
  assert.equal(resolve("t:lamp", {}, base)[0].leaf, "t:one");
});

test("resolve refuses cycles, unknown ids and depth over six", () => {
  const made: Row[] = [
    leafRow("t:end"),
    thingRow("t:a", [{ use: "t:b", at: [0, 0, 0] }]),
    thingRow("t:b", [{ use: "t:a", at: [0, 0, 0] }]),
  ];
  assert.throws(() => resolve("t:a", {}, made), /cycle/);
  assert.throws(() => resolve("t:missing", {}, made), /unknown id/);
  assert.throws(() => resolve("t:a", {}, [thingRow("t:a", [{ use: "t:missing", at: [0, 0, 0] }])]), /unknown id/);
  const chain = Array.from({ length: 7 }, (_, k) =>
    thingRow(`t:${k}`, [{ use: k === 6 ? "t:end" : `t:${k + 1}`, at: [0, 0, 0] }]),
  );
  assert.equal(resolve("t:0", {}, [...chain, leafRow("t:end")]).length, 1);
  const deep = Array.from({ length: 8 }, (_, k) =>
    thingRow(`t:${k}`, [{ use: k === 7 ? "t:end" : `t:${k + 1}`, at: [0, 0, 0] }]),
  );
  assert.throws(() => resolve("t:0", {}, [...deep, leafRow("t:end")]), /too deep/);
});

test("every row and every variant in the table resolves", () => {
  for (const item of rows) {
    assert.ok(resolve(item.id, { seed: 1 }).length > 0, item.id);
    if ("variants" in item && item.variants)
      for (const variant of Object.keys(item.variants))
        assert.ok(resolve(item.id, { variant, seed: 1 }).length > 0, `${item.id}/${variant}`);
  }
});

test("every flag of the table is the same pole with its own cloth", () => {
  for (const variant of ["canada", "ontario", "ottawa"]) {
    const flat = resolve("street:flagpole", { variant });
    assert.deepEqual(
      flat.map((one) => one.leaf),
      ["flag:pole", `flag:${variant}`],
    );
  }
});
