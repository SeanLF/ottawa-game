import { ShapeUtils } from "three/src/extras/ShapeUtils.js";
import { Vector2 } from "three/src/math/Vector2.js";
import { stacks } from "../old-town/chimney-stacks.ts";
import { afar } from "./distant-house.ts";
import { front } from "./facade.ts";
import { filled, inset, length, type Ring, type Side, sideOf } from "./footprint-sides.ts";
import { between, gables, gablesOn, type Slope } from "./gables.ts";
import { type Room, TOWER } from "./house-lots.ts";
import type { Face, Row } from "./house-schema.ts";
import { box, dim, dyed, type Frame, flat, pane, rect, type Sink, sink, type Tone } from "./mesh-builder.ts";
import { type Bones, bonesOf, gabled, ridged } from "./ridge-roof.ts";
import { pierced, window } from "./wall-openings.ts";

export interface Ask {
  row: Row;
  ring: Ring;
  shut: readonly boolean[];
  seed: number;
  room: number;
  rooms: readonly (readonly Room[])[];
  fine: boolean;
  far?: boolean;
  crown?: boolean;
}
const frameOf = (side: Side, base: number, top: number): Frame => {
  const long = length(side);
  return {
    ax: side.a[0],
    ay: side.a[1],
    dx: (side.b[0] - side.a[0]) / long,
    dy: (side.b[1] - side.a[1]) / long,
    base,
    long,
    top,
  };
};
const plain = (face: Face): Face => ({
  ...face,
  on: undefined,
  span: [0, 1],
  each: face.each * 1.5,
  ground: {
    tall: face.ground.tall,
    units:
      !face.floors.length && face.ground.units.some((u) => u.kind === "window")
        ? [{ kind: "window", wide: 1, n: 1, door: "none" }]
        : [],
  },
  piers: undefined,
  quoins: undefined,
  swags: undefined,
  porch: undefined,
  bays: undefined,
  escape: undefined,
  cornice: face.cornice && { ...face.cornice, deep: 0.12, on: "none" },
  floors: face.floors.map((r) => ({
    ...r,
    each: undefined,
    lights: Math.min(r.lights, 2),
    w: Math.min(r.w, 0.4),
    hood: "none",
    key: false,
    out: 0,
    shutters: undefined,
    balcony: undefined,
    awning: undefined,
  })),
});
const around = (face: Face): Face => ({
  ...face,
  on: undefined,
  span: [0, 1],
  ground: { ...face.ground, units: [], sign: undefined },
  porch: undefined,
  bays: undefined,
  escape: undefined,
});
const lifted = (face: Face): Face => ({ ...around(face), ground: { tall: 0, units: [] } });
export const signed = (face: Face, rooms: readonly Room[]): Face => {
  if (face.porch || !rooms.some((r) => r.signed) || face.ground.units.some((u) => u.kind !== "wall")) return face;
  return {
    ...face,
    ground: {
      ...face.ground,
      tall: Math.max(4, face.ground.tall),
      units: rooms.map((r) => ({
        kind: r.signed ? "shop" : "window",
        wide: r.to - r.from,
        n: 1,
        door: r.signed ? "right" : "none",
      })),
    },
  };
};
export const roles = ({
  row,
  ring: { sides },
  shut,
}: Pick<Ask, "row" | "ring" | "shut">): (Face[] | "plain" | "blank")[] => {
  const shown = new Map(row.pictures.map((p) => [sideOf(sides, p.line), p.on]));
  return sides.map((side, k) => {
    const on = shown.get(k);
    if (on !== undefined)
      return (
        [row.faces.filter((f) => f.on === on), row.faces.filter((f) => f.on === undefined), [row.faces[0]]].find(
          (l) => l.length,
        ) ?? []
      );
    return shut[k] || length(side) < 2.4 ? "blank" : "plain";
  });
};

const DORMER = { round: 1.1, arch: 1.25, gable: 1.35, flat: 1.3 };
const dormer = (
  s: Sink,
  f: Frame,
  u: number,
  v: number,
  tall: number,
  lean: number,
  shape: keyof typeof DORMER,
  tone: Tone,
  seed: number,
) => {
  const w = DORMER[shape] / 2,
    low = v + tall * 0.2,
    high = v + tall * (shape === "round" ? 0.55 : 0.68),
    out = -0.02,
    back = -lean * 1.05,
    frame = dim(tone, 0.9);
  const line: [number, number][] =
    shape === "round"
      ? Array.from({ length: 12 }, (_, k) => [
          u + Math.cos((k / 6) * Math.PI) * w * 0.72,
          (low + high) / 2 + Math.sin((k / 6) * Math.PI) * w * 0.72,
        ])
      : [
          [u - w * 0.68, low + 0.12],
          [u + w * 0.68, low + 0.12],
          ...(shape === "arch"
            ? [0, 1, 2, 3, 4, 5, 6].map((k): [number, number] => [
                u + Math.cos((k / 6) * Math.PI) * w * 0.68,
                high - w * 0.68 + Math.sin((k / 6) * Math.PI) * w * 0.68,
              ])
            : ([
                [u + w * 0.68, high - 0.1],
                [u - w * 0.68, high - 0.1],
              ] as [number, number][])),
        ];
  const top: [number, number][] =
    shape === "gable"
      ? [
          [u + w, high],
          [u, high + w * 0.8],
          [u - w, high],
        ]
      : shape === "flat"
        ? [
            [u + w, high],
            [u - w, high],
          ]
        : [0, 1, 2, 3, 4, 5, 6].map((k): [number, number] => [
            u + Math.cos((k / 6) * Math.PI) * w,
            high - (shape === "round" ? w * 0.35 : w * 0.55) + Math.sin((k / 6) * Math.PI) * w,
          ]);
  const around: [number, number][] = [[u - w, low], [u + w, low], ...top];
  flat(
    s,
    f,
    around.map(([x, y]) => [x, y, out] as const),
    tone,
  );
  around.forEach((p, k) => {
    if (!k) return;
    const q = around[(k + 1) % around.length];
    flat(
      s,
      f,
      [
        [p[0], p[1], out],
        [p[0], p[1], back],
        [q[0], q[1], back],
        [q[0], q[1], out],
      ],
      dim(tone, 0.85),
    );
  });
  for (let k = 1; k < top.length; k += 1) {
    const [a, b] = [top[k], top[k - 1]];
    flat(
      s,
      f,
      [
        [a[0] - (k === top.length - 1 ? 0.1 : 0), a[1], out + 0.14],
        [b[0] + (k === 1 ? 0.1 : 0), b[1], out + 0.14],
        [b[0] + (k === 1 ? 0.1 : 0), b[1] + 0.12, out + 0.14],
        [a[0] - (k === top.length - 1 ? 0.1 : 0), a[1] + 0.12, out + 0.14],
      ],
      frame,
    );
    flat(
      s,
      f,
      [
        [a[0], a[1] + 0.12, out + 0.14],
        [b[0], b[1] + 0.12, out + 0.14],
        [b[0], b[1] + 0.12, back],
        [a[0], a[1] + 0.12, back],
      ],
      frame,
    );
  }
  pane(s, f, line, out + 0.02, -1, seed, low);
  if (shape !== "round") {
    rect(s, f, u - 0.025, u + 0.025, low + 0.12, high - 0.1, out + 0.04, frame);
    rect(s, f, u - w * 0.68, u + w * 0.68, (low + high) / 2 - 0.03, (low + high) / 2 + 0.03, out + 0.04, frame);
  }
};
const hatch: typeof dormer = (s, f, u, v, tall, lean, shape, tone, seed) => {
  const w = DORMER[shape] / 2,
    low = v + tall * 0.2,
    high = v + tall * 0.72;
  rect(s, f, u - w, u + w, low, high, 0, tone);
  pane(
    s,
    f,
    [
      [u - w * 0.65, low + 0.15],
      [u + w * 0.65, low + 0.15],
      [u + w * 0.65, high - 0.12],
      [u - w * 0.65, high - 0.12],
    ],
    0.05,
    -1,
    seed,
    low,
  );
  flat(
    s,
    f,
    [
      [u - w, high, 0],
      [u + w, high, 0],
      [u + w, high, -lean],
      [u - w, high, -lean],
    ],
    tone,
  );
};
const LUCARNE = { in: 0.55, tall: 2.5, least: 1.8, face: 0.48, foot: 0.2, crown: 0.75 };
export const lucarnes = ({ from, to, pitch, far }: Omit<Slope, "low">, each: number) => {
  const tall = Math.min(LUCARNE.tall, ((far - LUCARNE.in) * pitch - LUCARNE.crown) / LUCARNE.face);
  if (tall < LUCARNE.least) return null;
  const n = Math.max(1, Math.floor((to - from) / each) + 1),
    step = n > 1 ? (to - from) / (n - 1) : 0;
  return {
    tall,
    lean: (tall * LUCARNE.face + LUCARNE.crown) / pitch / 1.05,
    at: n > 1 ? Array.from({ length: n }, (_, k) => from + k * step) : [(from + to) / 2],
  };
};
const lucarned = (
  s: Sink,
  f: Frame,
  slope: Slope,
  { shape, each }: NonNullable<Row["roof"]["dormers"]>,
  tone: Tone,
  seed: number,
  bare: boolean | undefined,
) => {
  const set = lucarnes(slope, each);
  if (!set) return;
  const g = { ...f, ax: f.ax - f.dy * LUCARNE.in, ay: f.ay + f.dx * LUCARNE.in },
    v = slope.low + LUCARNE.in * slope.pitch - LUCARNE.foot * set.tall;
  set.at.forEach((u, k) => {
    (bare ? hatch : dormer)(s, g, u, v, set.tall, set.lean, shape, tone, (seed + k * 0.37) % 1);
  });
};
const risen = (
  s: Sink,
  f: Frame,
  ends: readonly [number, number],
  slope: Slope,
  { dormers, gables: set }: Row["roof"],
  tones: { tone: Tone; wall: Tone; trim: Tone; dormers: Tone },
  seed: number,
  bare: boolean | undefined,
) => {
  const all = set ? gablesOn(ends, slope, set) : [],
    left = between(slope, all);
  gables(s, f, all, { ...tones, seed, bare });
  if (dormers && left) lucarned(s, f, left, dormers, tones.dormers, seed, bare);
};
const lid = (s: Sink, f: Frame, spots: readonly (readonly [number, number])[], v: number, tone: Tone) => {
  const here = spots.map(([x, y]) => new Vector2(x, y)),
    local = ({ x, y }: Vector2) =>
      [(x - f.ax) * f.dx + (y - f.ay) * f.dy, v, (x - f.ax) * f.dy - (y - f.ay) * f.dx] as const;
  for (const t of ShapeUtils.triangulateShape(here, [])) {
    const [a, b, c] = t.map((k) => here[k]),
      left = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
    flat(s, f, (left ? [a, b, c] : [a, c, b]).map(local), tone);
  }
};

const EAVE = 0.35,
  ROOF = 0.16,
  BOARD = 0.12,
  CAP = 0.06;
type RoofPoint = readonly [number, number, number];
const fascia = (
  s: Sink,
  f: Frame,
  a: RoofPoint,
  b: RoofPoint,
  [du, dd]: readonly [number, number],
  width: number,
  tone: Tone,
) => {
  const at = (p: RoofPoint, w: number, down: number): RoofPoint => [p[0] + du * w, p[1] - down, p[2] + dd * w],
    outerTop = [at(a, 0, -0.01), at(b, 0, -0.01)] as const,
    innerTop = [at(a, width, -0.01), at(b, width, -0.01)] as const,
    outerLow = [at(a, 0, ROOF), at(b, 0, ROOF)] as const,
    innerLow = [at(a, width, ROOF), at(b, width, ROOF)] as const;
  flat(s, f, [outerLow[0], outerLow[1], outerTop[1], outerTop[0]], tone, true);
  flat(s, f, [innerLow[0], innerTop[0], innerTop[1], innerLow[1]], tone, true);
  flat(s, f, [outerLow[0], innerLow[0], innerLow[1], outerLow[1]], dim(tone, 0.75), true);
  flat(s, f, [outerTop[0], outerTop[1], innerTop[1], innerTop[0]], tone, true);
  flat(s, f, [outerLow[0], outerTop[0], innerTop[0], innerLow[0]], dim(tone, 0.85), true);
  flat(s, f, [outerTop[1], outerLow[1], innerLow[1], innerTop[1]], dim(tone, 0.85), true);
};
export const roofEave = (low: number, high: number, run: number): number =>
  low - (EAVE * (high - low)) / Math.max(run, 0.01);
const beneath = (s: Sink, f: Frame, p: readonly RoofPoint[], tone: Tone) =>
  flat(
    s,
    f,
    [...p].reverse().map(([u, v, d]): RoofPoint => [u, v - ROOF, d]),
    dim(tone, 0.55),
    true,
  );
interface RoofShape {
  s: Sink;
  f: Frame;
  u0: number;
  u1: number;
  d0: number;
  d1: number;
  um: number;
  dm: number;
  wide: number;
  deep: number;
  low: number;
  high: number;
  a: number;
  b: number;
  near: number;
  far: number;
  v: number;
  tone: Tone;
  wall: Tone;
  trim: Tone;
  seed: number;
  bare: boolean;
}
const plane = (r: RoofShape, p: readonly RoofPoint[], t = r.tone) => {
  flat(r.s, r.f, p, t, true);
  beneath(r.s, r.f, p, r.tone);
};
const hipRoof = (r: RoofShape) => {
  const { s, f, um, dm, wide, deep, high, a, b, near, far, v, trim, bare } = r;
  const cut = Math.min(wide, deep) / 2,
    [p, q] =
      wide > deep
        ? ([
            [um - (wide / 2 - cut), high, dm],
            [um + (wide / 2 - cut), high, dm],
          ] as const)
        : ([
            [um, high, dm + (deep / 2 - cut)],
            [um, high, dm - (deep / 2 - cut)],
          ] as const),
    [l, r2] = wide > deep ? [p, q] : [p, p],
    [l2, q2] = wide > deep ? [p, q] : [q, q],
    sides: readonly (readonly RoofPoint[])[] = [
      [[a, v, near], [b, v, near], r2, l],
      [[b, v, far], [a, v, far], l2, q2],
      wide > deep ? [[b, v, near], [b, v, far], q] : [[b, v, near], [b, v, far], q, p],
      wide > deep ? [[a, v, far], [a, v, near], p] : [[a, v, far], [a, v, near], p, q],
    ];
  for (const side of sides) plane(r, side);
  if (bare) return;
  box(s, f, a - CAP, a + CAP, v - ROOF, v + 0.02, far, near, trim);
  box(s, f, b - CAP, b + CAP, v - ROOF, v + 0.02, far, near, trim);
  box(s, f, a, b, v - ROOF, v + 0.02, far - CAP, far + CAP, trim);
  box(s, f, a, b, v - ROOF, v + 0.02, near - CAP, near + CAP, trim);
};
const acrossRoof = (r: RoofShape) => {
  const { s, f, u0, u1, d0, d1, um, wide, low, high, a, b, near, far, v, tone, wall, trim, seed, bare } = r;
  const slopes: readonly (readonly RoofPoint[])[] = [
    [
      [b, v, near],
      [b, v, far],
      [um, high, far],
      [um, high, near],
    ],
    [
      [a, v, far],
      [a, v, near],
      [um, high, near],
      [um, high, far],
    ],
  ];
  for (const side of slopes) plane(r, side, tone);
  flat(
    s,
    f,
    [
      [u0, low, d1],
      [u1, low, d1],
      [um, high, d1],
    ],
    wall,
  );
  flat(
    s,
    f,
    [
      [u1, low, d0],
      [u0, low, d0],
      [um, high, d0],
    ],
    wall,
  );
  if (bare) return;
  box(s, f, a - CAP, a + CAP, v - ROOF, v + 0.02, far, near, trim);
  box(s, f, b - CAP, b + CAP, v - ROOF, v + 0.02, far, near, trim);
  for (const d of [near, far]) {
    const inward = d === near ? -1 : 1;
    fascia(s, f, [a, v, d], [um, high, d], [0, inward], BOARD, trim);
    fascia(s, f, [um, high, d], [b, v, d], [0, inward], BOARD, trim);
  }
  const w = Math.min(0.42, wide * 0.09),
    y = low + (high - low) * 0.22,
    hole = { u0: um - w, u1: um + w, v0: y, v1: y + Math.min(1.1, (high - low) * 0.38), shape: "low" as const };
  window(s, f, hole, -0.03, [1, 2], trim, seed, d1);
};
const alongRoof = (r: RoofShape) => {
  const { s, f, u0, u1, d0, d1, dm, low, high, a, b, near, far, v, tone, wall, trim, bare } = r;
  const slopes: readonly (readonly RoofPoint[])[] = [
    [
      [a, v, near],
      [b, v, near],
      [b, high, dm],
      [a, high, dm],
    ],
    [
      [b, v, far],
      [a, v, far],
      [a, high, dm],
      [b, high, dm],
    ],
  ];
  for (const side of slopes) plane(r, side, tone);
  flat(
    s,
    f,
    [
      [u1, low, d1],
      [u1, low, d0],
      [u1, high, dm],
    ],
    wall,
  );
  flat(
    s,
    f,
    [
      [u0, low, d0],
      [u0, low, d1],
      [u0, high, dm],
    ],
    wall,
  );
  if (bare) return;
  box(s, f, a, b, v - ROOF, v + 0.02, near - CAP, near, trim);
  box(s, f, a, b, v - ROOF, v + 0.02, far, far + CAP, trim);
  for (const u of [a, b]) {
    const inward = u === a ? 1 : -1;
    fascia(s, f, [u, v, near], [u, high, dm], [inward, 0], BOARD, trim);
    fascia(s, f, [u, high, dm], [u, v, far], [inward, 0], BOARD, trim);
  }
};
const pitched = (
  s: Sink,
  f: Frame,
  [u0, u1, d0, d1]: readonly [number, number, number, number],
  low: number,
  high: number,
  { form, ridge }: Row["roof"],
  tone: Tone,
  wall: Tone,
  trim: Tone,
  seed: number,
  bare = false,
) => {
  const um = (u0 + u1) / 2,
    dm = (d0 + d1) / 2,
    wide = u1 - u0,
    deep = d1 - d0,
    run = form === "hip" ? Math.min(wide, deep) / 2 : ridge === "across" ? wide / 2 : deep / 2,
    shape: RoofShape = {
      s,
      f,
      u0,
      u1,
      d0,
      d1,
      um,
      dm,
      wide,
      deep,
      low,
      high,
      a: u0 - EAVE,
      b: u1 + EAVE,
      near: d1 + EAVE,
      far: d0 - EAVE,
      v: roofEave(low, high, run),
      tone,
      wall,
      trim,
      seed,
      bare,
    };
  if (form === "hip") hipRoof(shape);
  else if (ridge === "across") acrossRoof(shape);
  else alongRoof(shape);
};
const BOXED = 0.93,
  SIDE = 1.6,
  BEHIND = 0.7,
  ABOVE = 0.8,
  STEEP = 1.15,
  SPIRE = 4;
const ends = (
  bones: Bones,
  sides: readonly Side[],
  role: ReturnType<typeof roles>,
  ridge: Row["roof"]["ridge"],
): Bones =>
  gabled(bones, (ax, ay, bx, by) => {
    const x = (ax + bx) / 2,
      y = (ay + by) / 2,
      k = sides.findIndex(({ a, b }) => Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y) < 0.05),
      r = role[k];
    return r === "blank" || (r === "plain") === (ridge === "along") || ridge === "across";
  });
const roofed = ({ row, ring, shut, crown }: Pick<Ask, "row" | "ring" | "shut" | "crown">) => {
  const role = roles({ row, ring, shut }),
    on = Math.max(
      0,
      role.findIndex((r) => typeof r !== "string"),
    ),
    ridge = crown !== false && (row.roof.form === "gable" || row.roof.form === "hip"),
    boxed = ridge && filled(ring.sides, ring.sides[on]) > BOXED;
  return { role, on, boxed, boned: ridge && !boxed };
};
export const needsBones = (ask: Parameters<typeof roofed>[0]): boolean => roofed(ask).boned;
export const house = (ask: Ask): Sink => {
  const {
      row,
      ring: { sides, base, from, top },
      seed,
      fine,
    } = ask,
    s = sink(),
    { role, on, boxed, boned } = roofed(ask),
    roof = row.roof,
    crown = ask.crown !== false,
    bones = boned ? bonesOf(sides) : null;
  const steep = bones ? Math.min(row.faces[0].aged ? SPIRE : STEEP, roof.tall / bones.most) : 0,
    sloped = bones ? bones.most * steep : boxed || (roof.form === "mansard" && crown) ? roof.tall : 0,
    eave = top - sloped;
  const first = row.faces[0],
    faces = role.map((r) =>
      r === "blank"
        ? null
        : from > 0
          ? [lifted(typeof r === "string" ? first : r[0])]
          : r === "plain"
            ? [top > TOWER ? around(first) : plain(first)]
            : r,
    ),
    wall = dyed(first.wall.tone, first.wall.made);
  sides.forEach((side, k) => {
    const f = frameOf(side, base, eave),
      own = faces[k],
      next = (d: number) => {
        const j = (k + d + sides.length) % sides.length,
          [p, q] = d > 0 ? [side, sides[j]] : [sides[j], side];
        return role[j] !== "blank" && (p.b[0] - p.a[0]) * (q.b[1] - q.a[1]) - (p.b[1] - p.a[1]) * (q.b[0] - q.a[0]) > 0;
      };
    if (!own) {
      rect(s, f, 0, f.long, from || side.foot - 2.5, eave, 0, wall);
      return;
    }
    for (const read of own) {
      const face = from > 0 ? read : signed(read, ask.rooms[k] ?? []);
      const [a, b] = face.span;
      (ask.far ? afar : front)(s, f, face, {
        u0: a * f.long,
        u1: b * f.long,
        ground: from || Math.max(0, side.foot),
        top: eave,
        seed: seed + k * 11.3 + a * 5,
        room: ask.room + k,
        corners: [a === 0 && next(-1), b === 1 && next(1)],
        fine,
        rooms: ask.rooms[k] ?? [],
      });
    }
    if (fine)
      pierced(
        s,
        f,
        [0, f.long, from || side.foot, eave],
        s.cuts.sort((a, b) => a.u0 - b.u0),
        dim(wall, 0.3),
        -0.34,
      );
    s.cuts = [];
  });
  const tone = dyed(roof.tone, "metal"),
    tones = {
      tone,
      wall,
      trim: dyed(first.trim, "boards"),
      dormers: roof.dormers?.tone ? dyed(roof.dormers.tone, "plaster") : tone,
    },
    f = frameOf(sides[0], base, top);
  if (!sloped) {
    lid(
      s,
      f,
      sides.map((q) => q.a),
      eave - 0.3,
      dyed("#57534e", "concrete"),
    );
    return s;
  }
  if (bones) {
    ridged(
      s,
      f,
      sides,
      role.map((r) => r === "blank"),
      roof.form === "gable" ? ends(bones, sides, role, roof.ridge) : bones,
      eave,
      steep,
      { tone, wall, trim: dyed(first.trim, "boards") },
      (seed * 3.1) % 1,
      ask.far,
      (g, k, slope) => {
        if (typeof role[k] !== "string") risen(s, g, [0, g.long], slope, roof, tones, (seed * 3.1) % 1, ask.far);
      },
    );
    const [x, y] = bones.at.reduce((a, b) => (b[2] > a[2] ? b : a));
    if (roof.chimney) stacks(s, [x, y], [x + f.dx, y + f.dy], base, [[0, BEHIND, top + ABOVE]], !ask.far);
    return s;
  }
  if (boxed) {
    const g = frameOf(sides[on], base, top),
      at = sides.map(
        ({ a: [x, y] }) => [(x - g.ax) * g.dx + (y - g.ay) * g.dy, (x - g.ax) * g.dy - (y - g.ay) * g.dx] as const,
      ),
      us = at.map((p) => p[0]),
      ds = at.map((p) => p[1]),
      [u0, u1, d0, d1] = [Math.min(...us), Math.max(...us), Math.min(...ds), Math.max(...ds)],
      hip = roof.form === "hip",
      half = Math.min(u1 - u0, d1 - d0) / 2,
      run = hip ? half : roof.ridge === "across" ? 0 : (d1 - d0) / 2,
      [um, dm] = [(u0 + u1) / 2, (d0 + d1) / 2];
    if (run)
      risen(
        s,
        { ...g, ax: g.ax + g.dy * d1, ay: g.ay - g.dx * d1 },
        [u0, u1],
        {
          from: u0 + (hip ? half : SIDE),
          to: u1 - (hip ? half : SIDE),
          low: eave,
          pitch: roof.tall / run,
          far: run,
        },
        roof,
        tones,
        (seed * 3.1) % 1,
        ask.far,
      );
    if (roof.chimney) {
      const x = g.ax + g.dx * um + g.dy * dm,
        y = g.ay + g.dy * um - g.dx * dm;
      stacks(s, [x, y], [x + g.dx, y + g.dy], base, [[0, BEHIND, top + ABOVE]], !ask.far);
    }
    pitched(s, g, [u0, u1, d0, d1], eave, top, roof, tone, wall, dyed(first.trim, "boards"), (seed * 3.1) % 1, ask.far);
    return s;
  }
  const lean = roof.tall * 0.22,
    into = sides.map((_, k) => (role[k] === "blank" ? 0 : lean)),
    rim = inset(sides, into);
  sides.forEach((side, k) => {
    const g = frameOf(side, base, top),
      to = (p: readonly [number, number]) =>
        [(p[0] - g.ax) * g.dx + (p[1] - g.ay) * g.dy, top, (p[0] - g.ax) * g.dy - (p[1] - g.ay) * g.dx] as const,
      a = to(rim[k]),
      b = to(rim[(k + 1) % rim.length]);
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) return;
    flat(s, g, [[0, eave, 0], [g.long, eave, 0], b, a], role[k] === "blank" ? wall : tone, role[k] !== "blank");
    if (role[k] === "blank") return;
    if (!ask.far)
      box(
        s,
        g,
        Math.min(a[0], b[0]) - 0.1,
        Math.max(a[0], b[0]) + 0.1,
        top - 0.24,
        top + 0.06,
        -lean - 0.1,
        -lean + 0.2,
        dim(tone, 0.9),
      );
    if (roof.dormers && role[k] !== "plain") {
      const n = Math.max(1, Math.round(g.long / roof.dormers.each)),
        t = roof.dormers.tone ? dyed(roof.dormers.tone, "plaster") : tone;
      for (let m = 0; m < n; m += 1)
        (ask.far ? hatch : dormer)(
          s,
          g,
          ((m + 0.5) / n) * g.long,
          eave,
          roof.tall,
          lean,
          roof.dormers.shape,
          t,
          (seed * 3.1 + m * 0.37) % 1,
        );
    }
  });
  lid(s, f, rim, top, dyed("#57534e", "concrete"));
  return s;
};
