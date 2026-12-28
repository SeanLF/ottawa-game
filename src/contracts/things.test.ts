import assert from "node:assert/strict";
import test from "node:test";
import { surface } from "./surfaces.ts";
import { leaf, resolve, row, rows, thing, type Row } from "./things.ts";

const leafRow = (id: string, shape = id, extra: Record<string, unknown> = {}): Row =>
  leaf.parse({ id, shape, surface: "paint", ...extra });
const thingRow = (id: string, parts: unknown[], extra: Record<string, unknown> = {}): Row =>
  thing.parse({ id, parts, ...extra });
const at = (matrix: number[]): [number, number, number] => [matrix[12], matrix[13], matrix[14]];

test("the contract refuses an unknown surface and an unknown field", () => {
  assert.ok(row.safeParse({ id: "x", shape: "pole", surface: "paint" }).success);
  assert.equal(row.safeParse({ id: "x", shape: "pole", surface: "glass" }).success, false);
  assert.equal(row.safeParse({ id: "x", shape: "pole", surface: "paint", extra: 1 }).success, false);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "#ffcc88" }).success, true);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "pale" }).success, false);
});

test("the contract can say a sign face with text and a lantern whose shade glows", () => {
  const made: Row[] = [
    leafRow("pole", "pole"),
    leafRow("face", "sign_face", { text: "Bank" }),
    thingRow("street_sign", [
      { use: "pole", at: [0, 0, 0] },
      { use: "face", at: [0, 2.2, 0.1], text: "Queen" },
    ]),
    leafRow("frame", "lamp_frame"),
    leafRow("shade", "lamp_shade", { surface: "neon" }),
    thingRow("lantern", [
      { use: "frame", at: [0, 0, 0] },
      { use: "shade", at: [0, 0.3, 0] },
    ]),
  ];
  const sign = resolve("street_sign", {}, made).find((one) => one.leaf === "face");
  assert.equal(sign?.text, "Queen");
  const lantern = resolve("lantern", {}, made);
  assert.deepEqual(
    lantern.map((one) => [one.leaf, one.surface]),
    [
      ["frame", "paint"],
      ["shade", "neon"],
    ],
  );
});

test("resolve nests parts, composes their matrices, and keeps a flat list", () => {
  const made: Row[] = [
    leafRow("pole"),
    leafRow("cloth", "cloth_shape"),
    thingRow("flagpole", [
      { use: "pole", at: [0, 0, 0] },
      { use: "cloth", at: [0.5, 8, 0], turn: 0.25, scale: 2 },
    ]),
  ];
  const flat = resolve("flagpole", {}, made);
  assert.deepEqual(
    flat.map((one) => one.leaf),
    ["pole", "cloth"],
  );
  assert.deepEqual(at(flat[0].matrix), [0, 0, 0]);
  assert.deepEqual(at(flat[1].matrix), [0.5, 8, 0]);
  assert.equal(flat[1].matrix[0], Math.cos(0.25) * 2);
  assert.equal(flat[1].matrix[2], -Math.sin(0.25) * 2);
});

test("a thing resolves any variant by changing parts by key", () => {
  const made: Row[] = [
    leafRow("pole"),
    leafRow("canada"),
    leafRow("ontario"),
    thingRow(
      "flagpole",
      [
        { use: "pole", at: [0, 0, 0] },
        { use: "canada", at: [0, 7, 0] },
      ],
      { variants: { canada: { "0": {} }, ontario: { "1": { use: "ontario" } } } },
    ),
  ];
  assert.equal(resolve("flagpole", { variant: "canada" }, made)[1].leaf, "canada");
  assert.equal(resolve("flagpole", { variant: "ontario" }, made)[1].leaf, "ontario");
  assert.throws(() => resolve("flagpole", { variant: "ottawa" }, made), /unknown variant/);
});

test("a socket takes things by tag, chosen by a row or by the same seed", () => {
  const made: Row[] = [
    leafRow("one"),
    leafRow("two"),
    thingRow("lamp_a", [{ use: "one", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("lamp_b", [{ use: "two", at: [0, 0, 0] }], { tags: ["lamp"] }),
    thingRow("shelf", [{ use: "one", at: [0, 0, 0] }], {
      tags: ["shelf"],
      sockets: { top: { at: [0, 1, 0], takes: ["lamp"] } },
    }),
  ];
  const first = resolve("shelf", { seed: 11 }, made);
  assert.deepEqual(first, resolve("shelf", { seed: 11 }, made));
  assert.equal(first.length, 2);
  assert.deepEqual(at(first[1].matrix), [0, 1, 0]);
  const chosen = new Set(Array.from({ length: 32 }, (_, seed) => resolve("shelf", { seed }, made)[1].leaf));
  assert.deepEqual([...chosen].sort(), ["one", "two"]);
  assert.equal(resolve("shelf", { seed: 1, sockets: { top: "lamp_b" } }, made)[1].leaf, "two");
  assert.throws(() => resolve("shelf", { sockets: { top: "shelf" } }, made), /refuses/);
});

test("resolve refuses cycles, unknown ids and depth over six", () => {
  const made: Row[] = [
    leafRow("end"),
    thingRow("a", [{ use: "b", at: [0, 0, 0] }]),
    thingRow("b", [{ use: "a", at: [0, 0, 0] }]),
  ];
  assert.throws(() => resolve("a", {}, made), /cycle/);
  assert.throws(() => resolve("missing", {}, made), /unknown id/);
  assert.throws(() => resolve("a", {}, [thingRow("a", [{ use: "missing", at: [0, 0, 0] }])]), /unknown id/);
  const chain = Array.from({ length: 7 }, (_, k) =>
    thingRow(`t${k}`, [{ use: k === 6 ? "end" : `t${k + 1}`, at: [0, 0, 0] }]),
  );
  assert.equal(resolve("t0", {}, [...chain, leafRow("end")]).length, 1);
  const deep = Array.from({ length: 8 }, (_, k) =>
    thingRow(`t${k}`, [{ use: k === 7 ? "end" : `t${k + 1}`, at: [0, 0, 0] }]),
  );
  assert.throws(() => resolve("t0", {}, [...deep, leafRow("end")]), /too deep/);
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
    const flat = resolve("flagpole", { variant });
    assert.deepEqual(
      flat.map((one) => one.leaf),
      ["flagpole_pole", `flag_${variant}`],
    );
  }
});
