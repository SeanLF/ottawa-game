import assert from "node:assert/strict";
import { test } from "node:test";
import { init } from "@matthewjacobson/str8";
import { along, front, holes, storeys } from "./facade.ts";
import { flights, HANG } from "./fire-escape.ts";
import { away, covered, filled, inset, outlines, type Ring, shutBy, sideOf } from "./footprint-sides.ts";
import { house, lucarnes, roles, roofEave, signed } from "./house-builder.ts";
import { LUCK, offices } from "./house-lots.ts";
import { face, type Row, rows } from "./house-schema.ts";
import { sink, worked } from "./mesh-builder.ts";
import { glazing, SIZE } from "./mesh-packing.ts";
import { bonesOf } from "./ridge-roof.ts";
import { told } from "./taught-houses.ts";
import { crown, outline } from "./wall-openings.ts";

await init();
const list = rows.parse(told);
const box = (w: number, d: number, top = 15, from = 0): Ring => ({
  base: 70,
  from,
  top,
  sides: [
    [0, 0, w, 0],
    [w, 0, w, d],
    [w, d, 0, d],
    [0, d, 0, 0],
  ].map(([ax, ay, bx, by]) => ({ a: [ax, ay] as const, b: [bx, by] as const, foot: 0 })),
});
const row = (more: Partial<Row> = {}): Row => ({
  own: 1,
  sure: 1,
  roof: { form: "flat", ridge: "along", tone: "#444444", tall: 0 },
  pictures: [{ on: 0, file: "a", credit: "b", line: [0, 0, 12, 0] }],
  faces: [
    face.parse({
      wall: { made: "brick", tone: "#aa6644" },
      trim: "#cccccc",
      frame: "#222222",
      each: 3,
      ground: { units: [{ kind: "shop", door: "left" }, { kind: "door" }] },
      floors: [{ n: 2, shape: "round" }],
      cornice: { on: "both" },
    }),
  ],
  ...more,
});
const ask = (r: Row, fine = true) => house({ row: r, ring: box(12, 10), shut: [], rooms: [], seed: 3, room: 12, fine });

test("every row names its photo and its author, and no house stands twice", () => {
  assert.equal(new Set(list.map((r) => r.own)).size, list.length);
  for (const r of list)
    for (const p of r.pictures) assert.ok(p.credit.length > 3 && p.file.startsWith(`${r.own}_`), `${r.own}`);
  for (const r of list)
    for (const f of r.faces)
      assert.ok(f.on === undefined || r.pictures.some((p) => p.on === f.on), `${r.own} speaks of picture ${f.on}`);
});
test("wall pieces in one line become one side", () => {
  const w = new Float32Array(
    [
      [0, 0, 5, 0],
      [5, 0, 10, 0],
      [10, 0, 10, 8],
      [10, 8, 0, 8],
      [0, 8, 0, 0],
    ].flatMap((q) => [...q, 0, 9, 70, 2]),
  );
  const [ring, ...more] = outlines(w, null, 2);
  assert.equal(more.length, 0);
  assert.equal(ring.sides.length, 4);
  assert.deepEqual([ring.base, ring.top, ring.sides[0].b], [70, 9, [10, 0]]);
});
test("the upper part of a tower stands on the lower one, without a ground floor of its own", () => {
  const flat = (from: number, to: number) =>
      [
        [0, 0, 10, 0],
        [10, 0, 10, 8],
        [10, 8, 0, 8],
        [0, 8, 0, 0],
      ].flatMap((q) => [...q, from, to, 70, 2]),
    rings = outlines(new Float32Array([...flat(0, 20), ...flat(20, 60)]), null, 2);
  assert.deepEqual(
    rings.map((r) => [r.from, r.top]),
    [
      [0, 20],
      [20, 60],
    ],
  );
  const { solid } = house({ row: row(), ring: rings[1], shut: [], rooms: [], seed: 3, room: 12, fine: true });
  for (let k = 1; k < solid.at.length; k += 3) assert.ok(solid.at[k] >= 70 + 20 - 0.5);
});
test("a photographed line finds its own side, not the one across the yard", () => {
  const { sides } = box(12, 10);
  assert.equal(sideOf(sides, [0.4, 0.3, 11.5, 0.2]), 0);
  assert.equal(sideOf(sides, [11, 10.3, 1, 10.2]), 2);
  assert.equal(sideOf(sides, [0, 5, 12, 5]), -1);
});
test("storeys fill the wall from the ground floor to the cornice", () => {
  const plan = storeys(row().faces[0], 4, 14);
  assert.deepEqual(
    plan.map((p) => [p.v0, p.v1]),
    [
      [4, 9],
      [9, 14],
    ],
  );
});
test("windows stay inside their bay and storey, side by side", () => {
  for (const lights of [1, 2, 3, 5]) {
    const open = holes({ ...row().faces[0].floors[0], lights, w: 0.9 }, 2, 5, 4, 8);
    assert.equal(open.length, lights);
    open.forEach((h, k) => {
      assert.ok(h.u0 >= 2 && h.u1 <= 5 && h.v0 >= 4 && h.v1 <= 8 && (!k || h.u0 > open[k - 1].u1));
    });
  }
});
test("the top of an opening runs from side to side and reaches its height", () => {
  for (const shape of ["flat", "low", "round", "point"] as const) {
    const h = { u0: 1, u1: 2.2, v0: 0, v1: 2, shape },
      line = crown(h);
    assert.ok(Math.abs(line[0][0] - 1) < 1e-9 && Math.abs(line[line.length - 1][0] - 2.2) < 1e-9);
    assert.ok(Math.abs(Math.max(...line.map((p) => p[1])) - 2) < 1e-9);
    assert.ok(outline(h, 0.07).every(([u, v]) => u >= 1.06 && u <= 2.14 && v >= 0.06 && v <= 1.94));
  }
});
test("a roof moves in only on the sides that lean", () => {
  const rim = inset(box(12, 10).sides, [1, 0, 0, 2]).map((p) => p.map((n) => Math.round(n * 100) / 100 + 0));
  assert.deepEqual(rim, [
    [2, 1],
    [12, 1],
    [12, 10],
    [2, 10],
  ]);
});
test("the photographed side gets its faces, the side at the neighbour nothing", () => {
  assert.deepEqual(
    roles({ row: row(), ring: box(12, 10), shut: box(12, 10).sides.map((side) => shutBy(side, (x) => x > 12)) }).map(
      (r) => (typeof r === "string" ? r : r.length),
    ),
    [1, "blank", "plain", "plain"],
  );
});
test("every corner of the glass lies in one of the windows on the list, in the plane of its wall", () => {
  const { glass } = ask(row()),
    list = glazing(glass),
    all = Array.from({ length: list.length / SIZE }, (_, k) => list.slice(k * SIZE, k * SIZE + SIZE));
  assert.ok(all.length > 2);
  for (let k = 0; k < glass.at.length; k += 3) {
    const x = glass.at[k],
      y = -glass.at[k + 2],
      z = glass.at[k + 1];
    assert.ok(
      all.some(
        ([mx, my, mz, ax, ay, wide, high]) =>
          Math.abs((x - mx) * ax + (y - my) * ay) <= wide + 1e-6 &&
          Math.abs(z - mz) <= high + 1e-6 &&
          Math.abs((x - mx) * ay - (y - my) * ax) < 1e-6,
      ),
      `${x} ${y} ${z}`,
    );
  }
});
test("a house is made of whole triangles with a length-one normal, and stays near its outline", () => {
  const roof = { ridge: "across" as const, tone: "#883333", tall: 3 },
    [one] = row().faces;
  const porch = face.parse({
    ...one,
    porch: { tone: "#ffffff", span: [0, 0.5], up: 2, deep: 1 },
    swags: { tall: 1, tone: "#ccbbaa" },
  });
  for (const r of [
    row(),
    row({ faces: [porch] }),
    ...(["flat", "hip", "gable"] as const).map((top) =>
      row({
        faces: [
          face.parse({
            ...one,
            bays: [
              { at: 0.2, to: 2, top },
              { at: 0.8, from: 1, to: 1, cut: 0, top },
            ],
          }),
        ],
      }),
    ),
    row({ roof: { ...roof, form: "mansard", dormers: { shape: "arch", each: 3 } } }),
    row({ roof: { ...roof, form: "gable" } }),
    row({ roof: { ...roof, form: "gable", ridge: "along" } }),
    row({ roof: { ...roof, form: "hip" } }),
  ])
    for (const fine of [true, false]) {
      const { solid, glass } = ask(r, fine);
      for (const h of [solid, glass]) {
        assert.equal(h.index.length % 3, 0);
        assert.ok(h.index.length > 0 && h.index.every((k) => k < h.at.length / 3));
        assert.ok(h.at.every(Number.isFinite));
        for (let k = 0; k < h.up.length; k += 3)
          assert.ok(Math.abs(Math.hypot(h.up[k], h.up[k + 1], h.up[k + 2]) - 1) < 1e-6);
        for (let k = 0; k < h.at.length; k += 3)
          assert.ok(h.at[k] > -2 && h.at[k] < 14 && h.at[k + 1] < 70 + 16 && -h.at[k + 2] > -2 && -h.at[k + 2] < 12);
      }
    }
});
test("a pitched roof looks up, and its highest line is the top of the house", () => {
  for (const [form, ridge] of [
    ["gable", "across"],
    ["gable", "along"],
    ["hip", "along"],
  ] as const) {
    const { solid } = ask(row({ roof: { form, ridge, tone: "#883333", tall: 3 } })),
      top = 70 + 15;
    let high = -Infinity;
    for (let k = 0; k < solid.at.length; k += 3) {
      high = Math.max(high, solid.at[k + 1]);
      if (Math.abs(solid.tone[(k / 3) * 4] - 0.2462) < 1e-3 && solid.at[k + 1] > top - 3.5)
        assert.ok(solid.up[k + 1] > 0.1, `${form} ${ridge} has a piece that looks down`);
    }
    assert.ok(Math.abs(high - top) < 0.1, `${form} ${ridge} ends at ${high}`);
  }
});

test("a pitched roof's eave line meets the wall top and cornice", () => {
  for (const [low, high, run] of [
    [82, 85, 6],
    [80, 83, 1.5],
    [76, 80, 4.2],
  ]) {
    const eave = roofEave(low, high, run);
    assert.ok(Math.abs(eave + ((high - low) / run) * 0.35 - low) < 1e-9);
  }
});
test("a pitched gable roof has a real thickness under its overhang", () => {
  for (const [form, ridge] of [
    ["gable", "across"],
    ["gable", "along"],
    ["hip", "across"],
  ] as const) {
    const { solid } = ask(row({ roof: { form, ridge, tone: "#883333", tall: 3 } }));
    let down = 0;
    for (let k = 0; k < solid.index.length; k += 3) {
      const t = solid.index[k];
      if (solid.at[t * 3 + 1] > 70 + 12 && solid.up[t * 3 + 1] < -0.3) down += 1;
    }
    assert.ok(down > 0, `${form} ${ridge} has no soffit`);
  }
});
test("a bay window stands out over its own storeys only, and every wall of it looks away from the house", () => {
  const { solid } = ask(
    row({
      faces: [
        face.parse({
          ...row().faces[0],
          ground: { tall: 4, units: [] },
          floors: [{ n: 2, sill: false }],
          cornice: undefined,
          bays: [{ at: 0.5, wide: 3, out: 0.8, from: 1, to: 1, wall: "#ff0000" }],
        }),
      ],
    }),
  );
  let low = Infinity,
    high = -Infinity;
  for (let k = 0; k < solid.at.length; k += 3)
    if (solid.tone[(k / 3) * 4] > 0.99 && solid.tone[(k / 3) * 4 + 1] === 0) {
      const v = solid.at[k + 1] - 70;
      low = Math.min(low, v);
      high = Math.max(high, v);
      assert.ok(
        solid.at[k + 2] > -0.02 && solid.at[k + 2] < 0.81 && solid.up[k + 2] > 0,
        "a wall of the bay looks inwards",
      );
    }
  assert.ok(Math.abs(low - 4) < 0.01 && high > 8 && high < 10, `${low} to ${high}`);
});
const ell = (top = 11): Ring => ({
  base: 70,
  from: 0,
  top,
  sides: [
    [0, 0],
    [12, 0],
    [12, 6],
    [6, 6],
    [6, 14],
    [0, 14],
  ].map((a, k, all) => ({ a: a as [number, number], b: all[(k + 1) % all.length] as [number, number], foot: 0 })),
});
test("a house with a wing gets one roof over all of it, from the skeleton of its outline", () => {
  const { sides } = ell(),
    bones = bonesOf(sides);
  assert.ok(filled(sides, sides[0]) < 0.8 && bones && bones.faces.length === 6);
  assert.ok(Math.abs(bones.most - 3) < 0.35, `${bones.most} m from the eaves`);
  for (const form of ["gable", "hip"] as const)
    for (const ridge of ["across", "along"] as const) {
      const { solid } = house({
        row: row({ roof: { form, ridge, tone: "#ff0000", tall: 3 } }),
        ring: ell(),
        shut: [],
        rooms: [],
        seed: 3,
        room: 12,
        fine: true,
      });
      let high = 0,
        over = 0;
      for (let k = 0; k < solid.index.length; k += 3) {
        const t = [0, 1, 2].map((n) => solid.index[k + n]),
          red = solid.tone[t[0] * 4] > 0.99 && solid.tone[t[0] * 4 + 1] === 0;
        if (!red) continue;
        const [a, b, c] = t.map((n) => [solid.at[n * 3], solid.at[n * 3 + 1], -solid.at[n * 3 + 2]]);
        high = Math.max(high, a[1], b[1], c[1]);
        over += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
        assert.ok(solid.up[t[0] * 3 + 1] > 0.3, "a slope looks down");
      }
      assert.ok(Math.abs(high - 81) < 0.4, `${form} ends at ${high - 70} of 11 m`);
      assert.ok(over > 118 && over < 146, `${form} ${ridge} covers ${over} of 120 square metres`);
    }
});
test("a shop the city knows gets its window where the picture shows no ground floor, but not behind a porch", () => {
  const plainFront = face.parse({ ...row().faces[0], ground: { tall: 3, units: [{ kind: "wall" }] } }),
    rooms = [
      { from: 0, to: 5, code: 16, signed: true },
      { from: 5, to: 12, code: 4, signed: false },
    ];
  assert.deepEqual(
    signed(plainFront, rooms).ground.units.map((u) => u.kind),
    ["shop", "window"],
  );
  assert.ok(signed(plainFront, rooms).ground.tall >= 4);
  assert.equal(
    signed(
      { ...plainFront, porch: { tone: "#ffffff", span: [0, 1], deep: 1, up: 1, posts: true, roof: "#444444" } },
      rooms,
    ).ground.units.length,
    1,
  );
  const shop = row().faces[0];
  assert.equal(signed(shop, rooms), shop);
});
test("windows sit in the wall, not on it, and the far version is much lighter", () => {
  const { glass, solid } = ask(row()),
    far = ask(row(), false);
  for (let k = 0; k < glass.at.length; k += 3)
    if (glass.up[k + 2] > 0.99) assert.ok(-glass.at[k + 2] > 0.1, "glass in front of the wall");
  assert.ok(far.solid.index.length * 3 < solid.index.length);
});

test("a fire escape has a landing at each storey, flights that meet them, and nothing in the way of people below", () => {
  const levels = [4, 7, 10].map((v0) => ({ v0, v1: v0 + 3 })),
    e = { at: 0.9, wide: 3.6, from: 1, to: 9, tone: "#2b2a2a" },
    { landings, stairs } = flights(e, levels, [0, 9], HANG);
  assert.equal(landings.length, 3);
  assert.equal(stairs.length, 3);
  for (const { a, z } of landings) assert.ok(a >= 0 && z <= 9);
  stairs.forEach(({ from, to }, k) => {
    assert.equal(to[1], landings[k].v);
    assert.equal(from[1], k ? landings[k - 1].v : HANG);
    for (const [u] of [from, to]) assert.ok(u > landings[k].a && u < landings[k].z);
    if (k) assert.ok(Math.sign(to[0] - from[0]) !== Math.sign(stairs[k - 1].to[0] - stairs[k - 1].from[0]));
  });
});

test("a large house counts as near by its own walls, not by the block it belongs to", () => {
  const ring = {
      from: 0,
      sides: [
        [
          [100, 0],
          [180, 0],
        ],
        [
          [180, 0],
          [180, 30],
        ],
        [
          [180, 30],
          [100, 30],
        ],
        [
          [100, 30],
          [100, 0],
        ],
      ].map(([a, b]) => ({ a, b, foot: 0 })),
    } as unknown as Ring,
    box = covered([ring]);
  assert.deepEqual(box, [100, 0, 180, 30]);
  assert.deepEqual([away(box, 90, 10), away(box, 150, 20), away(box, 183, 34)], [10, 0, 5]);
});

test("a long ground floor has a row of windows, and its units still fill the front", () => {
  const units = face.parse({
      wall: { made: "brick", tone: "#884433" },
      trim: "#ffffff",
      frame: "#ffffff",
      ground: { units: [{ kind: "window", wide: 3 }, { kind: "door" }] },
    }).ground.units,
    all = along(units, 16, 2.6);
  assert.deepEqual(
    all.map(({ unit }) => unit.kind),
    ["window", "window", "window", "window", "door"],
  );
  assert.ok(Math.abs(all.reduce((n, { wide }) => n + wide, 0) - 16) < 1e-9);
});
test("offices upstairs are told from homes, and shop windows keep their room", () => {
  assert.deepEqual(
    [
      { kind: 1, top: 20 },
      { kind: 6, top: 40 },
      { kind: 0, top: 9 },
      { kind: 0, top: 22 },
      { kind: 5, top: 8 },
      { kind: 2, top: 8 },
    ].map((lot) => offices({ ...lot, seed: 0.9 / LUCK })),
    [false, false, false, true, true, true],
  );
  assert.equal(offices({ kind: 0, top: 22, seed: 0.2 / LUCK }), false);
  const codes = (s: ReturnType<typeof ask>) => s.glass.room.filter((_, k) => k % 4 === 2),
    before = codes(ask(row())),
    after = codes(worked(ask(row())));
  assert.ok(before.includes(-1) && !after.includes(-1));
  assert.deepEqual(
    after.filter((c) => c >= 0),
    before.filter((c) => c >= 0),
  );
});
test("from far away every house keeps its size and its roof for less than a third of the triangles", () => {
  const reach = ({ at }: { at: number[] }) =>
      [0, 1, 2].flatMap((a) => {
        let low = Infinity,
          high = -Infinity;
        for (let k = a; k < at.length; k += 3) {
          low = Math.min(low, at[k]);
          high = Math.max(high, at[k]);
        }
        return [low, high];
      }),
    count = (s: ReturnType<typeof ask>) => (s.solid.index.length + s.glass.index.length) / 3;
  let plain = 0,
    bare = 0;
  for (const r of list) {
    const make = (far: boolean) =>
        house({ row: r, ring: box(14, 11, 13), shut: [false, true], rooms: [], seed: 3, room: 12, fine: false, far }),
      [a, b] = [make(false), make(true)];
    plain += count(a);
    bare += count(b);
    reach(a.solid).forEach((v, k) =>
      assert.ok(Math.abs(v - reach(b.solid)[k]) < 2.2, `${r.name ?? r.own}: ${v} and ${reach(b.solid)[k]}`),
    );
    assert.ok(b.solid.at.every(Number.isFinite) && b.glass.at.every(Number.isFinite));
  }
  assert.ok(bare * 3 < plain, `${bare} of ${plain}`);
});

test("two cornices meet at a convex corner without a notch", () => {
  const s = sink(),
    face = row().faces[0],
    c = face.cornice,
    f = { ax: 0, ay: 0, dx: 1, dy: 0, base: 0, long: 10, top: 20 };
  assert.ok(c);
  front(s, f, face, {
    u0: 0,
    u1: 10,
    ground: 0,
    top: 20,
    seed: 1,
    room: 0,
    corners: [true, true],
    fine: false,
    rooms: [],
  });
  const low = 20 - c.rise - c.tall,
    high = 20 - c.rise,
    xs = Array.from({ length: s.solid.at.length / 3 }, (_, k) => k * 3)
      .filter((k) => s.solid.at[k + 1] >= low - 1e-6 && s.solid.at[k + 1] <= high + 1e-6)
      .map((k) => s.solid.at[k]);
  assert.ok(Math.min(...xs) <= -c.deep + 1e-6, "left corner is filled");
  assert.ok(Math.max(...xs) >= 10 + c.deep - 1e-6, "right corner is filled");
});
test("a dormer stands on its slope, ends under the ridge, and a roof too low for one has none", () => {
  assert.equal(lucarnes({ from: 2, to: 8, pitch: 0.5, far: 2 }, 3), null);
  for (const [pitch, far] of [
    [1, 3],
    [1.1, 4],
    [0.8, 5],
  ]) {
    const set = lucarnes({ from: 2, to: 8, pitch, far }, 3);
    assert.ok(set);
    assert.deepEqual(set.at, [2, 5, 8]);
    assert.ok(0.55 + set.lean * 1.05 <= far + 1e-9, `${pitch}, ${far}: it ends ${0.55 + set.lean * 1.05} m in`);
  }
});
test("the porch of a kind has a rail with a gap at the door and a step before it", () => {
  const r = row({
      pictures: [{ on: 0, file: "a", credit: "b", line: [0, 0, 12, 0] }],
      faces: [
        face.parse({
          ...row().faces[0],
          cornice: undefined,
          ground: { tall: 3, units: [{ kind: "window" }, { kind: "door" }, { kind: "window" }] },
          porch: { tone: "#ff0000", span: [0, 1], deep: 2, rail: true },
        }),
      ],
    }),
    { solid } = ask(r),
    across: number[] = [];
  for (let k = 0; k < solid.at.length; k += 3)
    if (solid.tone[(k / 3) * 4] > 0.99 && Math.abs(solid.at[k + 1] - 71.22) < 1e-6 && solid.at[k + 2] > 1.8)
      across.push(solid.at[k]);
  assert.ok(across.length && across.every((x) => x <= 5.26 || x >= 6.74), `${across}`);
});
