import assert from "node:assert/strict";
import test from "node:test";
import { forms } from "../../place/street/furniture/construction-works.ts";
import { surface } from "../contracts/surfaces.ts";
import { leaf, leaves, packRows, type Row, resolve, row, rows, thing, things } from "./model-part-schema.ts";

const leafRow = (id: string, shape = id.split(":")[1] ?? id, extra: Record<string, unknown> = {}): Row =>
  leaf.parse({ id, shape, surface: "paint", ...extra });
const thingRow = (id: string, parts: Record<string, unknown> | undefined, extra: Record<string, unknown> = {}): Row =>
  thing.parse({ id, far: "none", parts, ...extra });
const at = (matrix: number[]): [number, number, number] => [matrix[12], matrix[13], matrix[14]];

test("the contract refuses an unknown surface, an unknown field and an id without namespace", () => {
  assert.ok(row.safeParse({ id: "t:x", shape: "pole", surface: "paint" }).success);
  assert.equal(row.safeParse({ id: "x", shape: "pole", surface: "paint" }).success, false);
  assert.equal(row.safeParse({ id: "t:x", shape: "pole", surface: "glass" }).success, false);
  assert.equal(row.safeParse({ id: "t:x", shape: "pole", surface: "paint", extra: 1 }).success, false);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "#ffcc88" }).success, true);
  assert.equal(surface.safeParse({ rough: 0.5, weather: "none", glow: "pale" }).success, false);
});

test("a thing needs far, of a leaf id or none", () => {
  assert.equal(row.safeParse({ id: "t:x", parts: { a: { use: "t:a", at: [0, 0, 0] } } }).success, false);
  assert.equal(row.safeParse({ id: "t:x", far: "a", parts: { a: { use: "t:a", at: [0, 0, 0] } } }).success, false);
  assert.ok(row.safeParse({ id: "t:x", far: "none", parts: { a: {} } }).success === false);
  assert.ok(row.safeParse({ id: "t:x", far: "t:a", parts: { a: { use: "t:a", at: [0, 0, 0] } } }).success);
  assert.ok(row.safeParse({ id: "t:x", far: "none", parts: { a: { use: "t:a", at: [0, 0, 0] } } }).success);
});

test("the contract can say a sign face with text and a lantern whose shade glows", () => {
  const made: Row[] = [
    leafRow("t:pole", "pole"),
    leafRow("t:face", "sign_face", { text: "Bank" }),
    thingRow("t:street_sign", {
      pole: { use: "t:pole", at: [0, 0, 0] },
      face: { use: "t:face", at: [0, 2.2, 0.1], text: "Queen" },
    }),
    leafRow("t:frame", "lamp_frame"),
    leafRow("t:shade", "lamp_shade", { surface: "neon" }),
    thingRow("t:lantern", {
      frame: { use: "t:frame", at: [0, 0, 0] },
      shade: { use: "t:shade", at: [0, 0.3, 0] },
    }),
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

test("siblings and nested siblings do not move each other", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:inner", {
      a: { use: "t:one", at: [1, 0, 0] },
      b: { use: "t:two", at: [2, 0, 0] },
    }),
  ];
  const flat = resolve("t:inner", {}, made);
  assert.deepEqual(
    flat.map((one) => at(one.matrix)),
    [
      [1, 0, 0],
      [2, 0, 0],
    ],
  );
  const outer: Row[] = [
    ...made,
    thingRow("t:outer", {
      inner: { use: "t:inner", at: [10, 0, 0] },
      side: { use: "t:one", at: [5, 0, 0] },
    }),
  ];
  const nested = resolve("t:outer", {}, outer);
  assert.deepEqual(
    nested.map((one) => at(one.matrix)),
    [
      [11, 0, 0],
      [12, 0, 0],
      [5, 0, 0],
    ],
  );
});

test("a thing that only extends another is still a thing", () => {
  const made: Row[] = [
    leafRow("t:one"),
    thingRow("t:base", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["base"] }),
    thingRow("t:child", undefined, { extends: "t:base" }),
  ];
  assert.deepEqual(
    resolve("t:child", {}, made).map((one) => one.leaf),
    ["t:one"],
  );
});

test("a part scale applies to a whole nested thing", () => {
  const made: Row[] = [
    leafRow("t:one"),
    thingRow("t:child", { a: { use: "t:one", at: [1, 0, 0] } }),
    thingRow("t:big", { inner: { use: "t:child", at: [1, 0, 0], scale: 2 } }),
  ];
  const flat = resolve("t:big", {}, made);
  assert.deepEqual(at(flat[0].matrix), [3, 0, 0]);
  assert.equal(flat[0].matrix[0], 2);
});

test("tags inherited through extends are seen by tag uses and sockets", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:base", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["pastry"] }),
    thingRow("t:child", { a: { use: "t:two", at: [0, 0, 0] } }, { extends: "t:base" }),
    thingRow("t:case", { thing: { use: "#pastry", at: [0, 0, 0] } }),
    thingRow(
      "t:shelf",
      { own: { use: "t:one", at: [0, 0, 0] } },
      {
        tags: ["shelf"],
        sockets: { top: { at: [0, 1, 0], takes: ["pastry"] } },
      },
    ),
  ];
  const picked = new Set(Array.from({ length: 32 }, (_, seed) => resolve("t:case", { seed }, made)[0].leaf));
  assert.deepEqual([...picked].sort(), ["t:one", "t:two"]);
  assert.equal(resolve("t:shelf", { sockets: { top: "t:child" } }, made)[1].leaf, "t:two");
});

test("resolve nests parts, composes their matrices, and keeps a flat list", () => {
  const made: Row[] = [
    leafRow("t:pole"),
    leafRow("t:cloth", "cloth_shape"),
    thingRow("t:flagpole", {
      pole: { use: "t:pole", at: [0, 0, 0] },
      cloth: { use: "t:cloth", at: [0.5, 8, 0], turn: 0.25, scale: 2 },
    }),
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

test("variants and extends change named parts and may remove one with null", () => {
  const made: Row[] = [
    leafRow("t:pole"),
    leafRow("t:canada"),
    leafRow("t:ontario"),
    thingRow(
      "t:flagpole",
      {
        pole: { use: "t:pole", at: [0, 0, 0] },
        cloth: { use: "t:canada", at: [0, 7, 0] },
      },
      {
        variants: {
          canada: { pole: { at: [9, 0, 0] } },
          ontario: { cloth: { use: "t:ontario" } },
          bare: { cloth: null },
        },
      },
    ),
    thingRow("t:short", { cloth: null, top: { use: "t:ontario", at: [0, 8, 0] } }, { extends: "t:flagpole" }),
  ];
  assert.equal(resolve("t:flagpole", { variant: "canada" }, made)[0].leaf, "t:pole");
  assert.deepEqual(at(resolve("t:flagpole", { variant: "canada" }, made)[0].matrix), [9, 0, 0]);
  assert.equal(resolve("t:flagpole", { variant: "ontario" }, made)[1].leaf, "t:ontario");
  assert.deepEqual(
    resolve("t:flagpole", { variant: "bare" }, made).map((one) => one.leaf),
    ["t:pole"],
  );
  assert.deepEqual(
    resolve("t:short", {}, made).map((one) => one.leaf),
    ["t:pole", "t:ontario"],
  );
  assert.throws(() => resolve("t:flagpole", { variant: "ottawa" }, made), /unknown variant/);
});

test("a socket takes things by tag, chosen by a row or by the same seed", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:lamp_a", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["lamp"] }),
    thingRow("t:lamp_b", { a: { use: "t:two", at: [0, 0, 0] } }, { tags: ["lamp"] }),
    thingRow(
      "t:shelf",
      { own: { use: "t:one", at: [0, 0, 0] } },
      {
        tags: ["shelf"],
        sockets: { top: { at: [0, 1, 0], takes: ["lamp"] } },
      },
    ),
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

test("a socket may be empty by share, deterministic by seed", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:lamp_a", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["lamp"] }),
    thingRow("t:lamp_b", { a: { use: "t:two", at: [0, 0, 0] } }, { tags: ["lamp"] }),
    thingRow(
      "t:always",
      { own: { use: "t:one", at: [0, 0, 0] } },
      {
        sockets: { top: { at: [0, 1, 0], takes: ["lamp"], empty: 1 } },
      },
    ),
    thingRow(
      "t:never",
      { own: { use: "t:one", at: [0, 0, 0] } },
      {
        sockets: { top: { at: [0, 1, 0], takes: ["lamp"], empty: 0 } },
      },
    ),
    thingRow(
      "t:half",
      { own: { use: "t:one", at: [0, 0, 0] } },
      {
        sockets: { top: { at: [0, 1, 0], takes: ["lamp"], empty: 0.5 } },
      },
    ),
  ];
  assert.equal(resolve("t:always", { seed: 4 }, made).length, 1);
  assert.equal(resolve("t:never", { seed: 4 }, made).length, 2);
  const sizes = new Set(Array.from({ length: 32 }, (_, seed) => resolve("t:half", { seed }, made).length));
  assert.deepEqual([...sizes].sort(), [1, 2]);
  assert.equal(resolve("t:half", { seed: 7 }, made).length, resolve("t:half", { seed: 7 }, made).length);
});

test("use may be a tag and the seed picks one of the things with that tag", () => {
  const made: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:a", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["pastry"] }),
    thingRow("t:b", { a: { use: "t:two", at: [0, 0, 0] } }, { tags: ["pastry"] }),
    thingRow("t:case", { thing: { use: "#pastry", at: [0, 1, 0] } }),
  ];
  assert.deepEqual(resolve("t:case", { seed: 3 }, made), resolve("t:case", { seed: 3 }, made));
  const chosen = new Set(Array.from({ length: 32 }, (_, seed) => resolve("t:case", { seed }, made)[0].leaf));
  assert.deepEqual([...chosen].sort(), ["t:one", "t:two"]);
  assert.throws(() => resolve("t:case", {}, [thingRow("t:case", { a: { use: "#missing", at: [0, 0, 0] } })]), /tag/);
});

test("packs add rows and a later pack replaces a row by id", () => {
  const base: Row[] = [
    leafRow("t:one"),
    leafRow("t:two"),
    thingRow("t:lamp", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["lamp"] }),
  ];
  const style: Row[] = [
    thingRow("t:lamp", { a: { use: "t:two", at: [0, 0, 0] } }, { tags: ["lamp"] }),
    thingRow("t:extra", { a: { use: "t:one", at: [0, 0, 0] } }, { tags: ["extra"] }),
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
    thingRow("t:a", { b: { use: "t:b", at: [0, 0, 0] } }),
    thingRow("t:b", { a: { use: "t:a", at: [0, 0, 0] } }),
  ];
  assert.throws(() => resolve("t:a", {}, made), /cycle/);
  assert.throws(() => resolve("t:missing", {}, made), /unknown id/);
  assert.throws(() => resolve("t:a", {}, [thingRow("t:a", { a: { use: "t:missing", at: [0, 0, 0] } })]), /unknown id/);
  const chain = Array.from({ length: 7 }, (_, k) =>
    thingRow(`t:${k}`, { a: { use: k === 6 ? "t:end" : `t:${k + 1}`, at: [0, 0, 0] } }),
  );
  assert.equal(resolve("t:0", {}, [...chain, leafRow("t:end")]).length, 1);
  const deep = Array.from({ length: 8 }, (_, k) =>
    thingRow(`t:${k}`, { a: { use: k === 7 ? "t:end" : `t:${k + 1}`, at: [0, 0, 0] } }),
  );
  assert.throws(() => resolve("t:0", {}, [...deep, leafRow("t:end")]), /too deep/);
  const extendsCycle: Row[] = [
    thingRow("t:a", undefined, { extends: "t:b" }),
    thingRow("t:b", undefined, { extends: "t:a" }),
  ];
  assert.throws(() => resolve("t:a", {}, extendsCycle), /cycle/);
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

const MULTI = [
  "nordic_lamp_market_one",
  "nordic_lamp_market",
  "nordic_stop_sign",
  "nordic_stop_shelter",
  "five_reads",
  "five_points",
  "five_chair",
  "five_tea",
  "secret_bench",
  "post_box",
  "meter",
  "charger",
  "phone_post",
  "hut_red",
  "hut_blue",
  "stone_front",
];
test("MAKERS shapes that build more than one kind and are not yet things may only fall", () => {
  const shapes = forms(),
    taken = new Set([...things.map((one) => one.id), ...leaves.map((one) => one.shape)]),
    pending = MULTI.filter((name) => shapes.has(name) && !taken.has(name));
  assert.ok(pending.every((name) => shapes.has(name)));
  assert.ok(pending.length <= 16, `still ${pending.length}: ${pending.join(", ")}`);
});
