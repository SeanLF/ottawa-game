import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { stood } from "../old-town/surviving-buildings.ts";
import type { Ring, Spot } from "./footprint-sides.ts";
import rules from "./house-kinds.json" with { type: "json" };
import type { Shop, Site } from "./house-lots.ts";
import { kindTable, rows, SURE } from "./house-schema.ts";
import type { Made, Told } from "./houses.worker.ts";
import { buffers } from "./mesh-packing.ts";
import expected from "./prints.json" with { type: "json" };
import { told } from "./taught-houses.ts";

const list = rows.parse(told).filter((r) => r.sure >= SURE),
  made: Made[] = [],
  ears: ((e: { data: Told }) => Promise<void>)[] = [];
Object.assign(globalThis, {
  self: {
    addEventListener: (_: string, heard: (typeof ears)[number]) => {
      ears.push(heard);
    },
  },
  postMessage: (m: Made) => made.push(m),
});
await import("./houses.worker.ts");
const tell = async (data: Told): Promise<void> => {
  assert.equal(ears.length, 1);
  await ears[0]({ data });
};

const ring = (at: readonly Spot[], top: number, from = 0): Ring => ({
    base: 70,
    from,
    top,
    sides: at.map((a, k) => ({ a, b: at[(k + 1) % at.length], foot: 0.2 * (k % 3) })),
  }),
  SHAPES: readonly (readonly Spot[])[] = [
    [
      [0, 0],
      [12, 0],
      [12, 9],
      [0, 9],
    ],
    [
      [0, 0],
      [14, 0],
      [14, 7],
      [6, 7],
      [6, 15],
      [0, 15],
    ],
    [
      [0, 0],
      [9, 1],
      [11, 8],
      [5, 13],
      [-1, 9],
    ],
  ],
  siteAt = (k: number, own: number, more: Partial<Site> = {}): Site => {
    const at: Spot = [-300 + (k % 20) * 30, -600 + Math.floor(k / 20) * 30],
      top = 7 + (k % 5) * 3.5,
      corners = SHAPES[k % 3].map(([x, y]): Spot => [at[0] + x, at[1] + y]),
      rings = [ring(corners, top), ...(k % 7 ? [] : [ring(corners, top + 12, top)])];
    return {
      own,
      kind: k % 7,
      top,
      area: 110,
      at,
      rings,
      shut: rings.map((r) => r.sides.map((_, n) => (k + n) % 4 === 1)),
      street: corners.map((_, n) => (n ? null : 8)),
      seed: (k * 7.77) % 97,
      ...more,
    };
  },
  photographed = list.map(({ own, pictures: [{ line }] }, k) => {
    const s = siteAt(k, own);
    return k % 2
      ? s
      : {
          ...s,
          rings: [
            ring(
              SHAPES[k % 3].map(([x, y]): Spot => [line[0] + x, line[1] + y]),
              s.top,
            ),
          ],
          shut: [[]],
        };
  }),
  learned = Array.from({ length: 60 }, (_, k) =>
    siteAt(k, -1 - k, k % 4 ? {} : { stacks: [[2, 3, 12]], row: list[k % list.length] }),
  ),
  homes = learned.map((s, k) => {
    const top = 7 + (k % 5);
    return { ...s, kind: 1, row: undefined, top, rings: [{ ...s.rings[0], top }] };
  }),
  flat = { ...list[0], roof: { ...list[0].roof, form: "flat" as const } },
  winged = { ...siteAt(1, -99), row: { ...flat, roof: { ...flat.roof, form: "hip" as const, tall: 3 } } },
  shops: Shop[] = learned
    .filter((_, k) => k % 3 === 0)
    .map(({ at: [x, y], top }) => [x + 1, y, x + 5, y, 70, 70 + top, "Chez Test", "cafe"]);

const print = ({ form, packs, boards, tops }: Made): string => {
  const hash = createHash("sha256");
  for (const b of [...buffers(packs), tops.triangles.buffer, tops.start.buffer, tops.items.buffer])
    hash.update(new Uint8Array(b as ArrayBuffer));
  hash.update(JSON.stringify([form, boards, packs.map((p) => [p.solid?.parts, p.glass?.parts].map((q) => q?.length))]));
  return hash.digest("hex").slice(0, 16);
};

test("houses without a winged pitched roof are made without the roof library", async (t) => {
  const started = t.mock.method(WebAssembly, "instantiate"),
    box = learned.filter((_, k) => k % 3 === 0).map((s) => ({ ...s, row: flat }));
  await tell({ key: "flat", turn: 1, sites: box, shops, aged: false, stood: [] });
  await tell({ key: "flat", turn: 1, form: "deep" });
  assert.ok(made.at(-1)?.packs.length);
  assert.equal(started.mock.callCount(), 0);
  await tell({ key: "winged", turn: 1, sites: [winged], shops, aged: false, stood: [] });
  await tell({ key: "winged", turn: 1, form: "deep" });
  assert.ok(made.at(-1)?.packs.length);
  assert.equal(started.mock.callCount(), 1);
});
test("the worker makes the same bytes for the same houses", async (t) => {
  const prints: Record<string, string> = {},
    warned = t.mock.method(console, "warn", () => undefined);
  for (const [name, sites, aged, kinds] of [
    ["photographed", photographed, false, null],
    ["learned", learned, false, null],
    ["aged", learned, true, null],
    ["homes", homes, false, kindTable.parse(rules)],
  ] as const) {
    await tell({ rows: structuredClone(list), kinds });
    for (const form of ["deep", "plain", "bare"] as const) {
      await tell({ key: name, turn: 1, sites, shops, aged, stood: sites.map((s) => s.own).filter(stood) });
      await tell({ key: name, turn: 1, form });
      const last = made.at(-1);
      assert.ok(last?.packs.length, name);
      prints[`${name} ${form}`] = print(last);
    }
  }
  assert.deepEqual(
    warned.mock.calls.map((c) => c.arguments),
    [],
  );
  assert.deepEqual(prints, expected);
});
