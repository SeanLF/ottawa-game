import { ShapeUtils, Vector2 } from "three";
import { afar } from "./afar.ts";
import { front } from "./front.ts";
import { type Room, TOWER } from "./lot.ts";
import { filled, inset, type Ring, type Side, sideOf } from "./outline.ts";
import { type Bones, bonesOf, gabled, ridged } from "./ridge.ts";
import { pierced, window } from "./opening.ts";
import type { Face, Row } from "./shape.ts";
import { box, dim, dyed, flat, type Frame, pane, rect, type Sink, sink, type Tone } from "./sink.ts";

export interface Ask {
  row: Row;
  ring: Ring /** For each side: does the neighbour stand against it? */;
  shut: readonly boolean[];
  seed: number;
  room: number /** What is behind each side. */;
  rooms: readonly (readonly Room[])[];
  fine: boolean /** Seen from so far away that only its walls, panes and roof show? */;
  far?: boolean /** Is this the highest part of the house? Only that one has a roof to look at. */;
  crown?: boolean;
}
const length = ({ a, b }: Side) => Math.hypot(b[0] - a[0], b[1] - a[1]);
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
/** The same house from the side: its wall and its windows, without shops and ornament. */
const plain = (face: Face): Face => ({
  ...face,
  on: undefined,
  span: [0, 1],
  each: face.each * 1.5,
  ground: { tall: face.ground.tall, units: [] },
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
/** A tower looks the same from all sides. Only its shops stay at the street. */
const around = (face: Face): Face => ({
  ...face,
  on: undefined,
  span: [0, 1],
  ground: { ...face.ground, units: [], sign: undefined },
  porch: undefined,
  bays: undefined,
  escape: undefined,
});
/** The upper part of a tower has no ground floor. */
const lifted = (face: Face): Face => ({ ...around(face), ground: { tall: 0, units: [] } });
/** Does a neighbour stand against this side? */
export const shutBy = (side: Side, beside: (x: number, y: number) => boolean): boolean => {
  const long = length(side),
    nx = (side.b[1] - side.a[1]) / long,
    ny = -(side.b[0] - side.a[0]) / long;
  return (
    [0.2, 0.5, 0.8].filter((t) =>
      beside(side.a[0] + (side.b[0] - side.a[0]) * t + nx * 0.9, side.a[1] + (side.b[1] - side.a[1]) * t + ny * 0.9),
    ).length >= 2
  );
};
/** The city knows a shop where the picture shows nothing of the ground floor, or a side nobody photographed: then it gets its window. */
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
/** What each side shows: the faces read off its picture, the plain wall, or nothing because the neighbour stands there. */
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
/** The same dormer from far: a front with its pane, and a top. */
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

const EAVE = 0.35;
/** A ridge roof over the box u0..u1, d0..d1 of the house, seen from its pictured side. */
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
    drop = 0.18,
    a = u0 - EAVE,
    b = u1 + EAVE,
    near = d1 + EAVE,
    far = d0 - EAVE,
    v = low - drop,
    thick = 0.16;
  if (form === "hip") {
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
      [l, r] = wide > deep ? [p, q] : [p, p],
      [l2, r2] = wide > deep ? [p, q] : [q, q];
    flat(s, f, [[a, v, near], [b, v, near], r, l], tone, true);
    flat(s, f, [[b, v, far], [a, v, far], l2, r2], tone, true);
    flat(s, f, wide > deep ? [[b, v, near], [b, v, far], q] : [[b, v, near], [b, v, far], q, p], tone, true);
    flat(s, f, wide > deep ? [[a, v, far], [a, v, near], p] : [[a, v, far], [a, v, near], p, q], tone, true);
  } else if (ridge === "across") {
    flat(
      s,
      f,
      [
        [b, v, near],
        [b, v, far],
        [um, high, far],
        [um, high, near],
      ],
      tone,
      true,
    );
    flat(
      s,
      f,
      [
        [a, v, far],
        [a, v, near],
        [um, high, near],
        [um, high, far],
      ],
      tone,
      true,
    );
    flat(
      s,
      f,
      [
        [u0, low, d1],
        [u1, low, d1],
        [um, high - 0.05, d1],
      ],
      wall,
    );
    flat(
      s,
      f,
      [
        [u1, low, d0],
        [u0, low, d0],
        [um, high - 0.05, d0],
      ],
      wall,
    );
    if (bare) return;
    flat(
      s,
      f,
      [
        [a, v - thick, near + 0.02],
        [um, high - thick * 1.4, near + 0.02],
        [um, high + 0.02, near + 0.02],
        [a, v + 0.02, near + 0.02],
      ],
      trim,
      true,
    );
    flat(
      s,
      f,
      [
        [um, high - thick * 1.4, near + 0.02],
        [b, v - thick, near + 0.02],
        [b, v + 0.02, near + 0.02],
        [um, high + 0.02, near + 0.02],
      ],
      trim,
      true,
    );
    const w = Math.min(0.42, wide * 0.09),
      y = low + (high - low) * 0.22,
      hole = { u0: um - w, u1: um + w, v0: y, v1: y + Math.min(1.1, (high - low) * 0.38), shape: "low" as const };
    window(s, f, hole, -0.03, [1, 2], trim, seed, d1);
  } else {
    flat(
      s,
      f,
      [
        [a, v, near],
        [b, v, near],
        [b, high, dm],
        [a, high, dm],
      ],
      tone,
      true,
    );
    flat(
      s,
      f,
      [
        [b, v, far],
        [a, v, far],
        [a, high, dm],
        [b, high, dm],
      ],
      tone,
      true,
    );
    flat(
      s,
      f,
      [
        [u1, low, d1],
        [u1, low, d0],
        [u1, high - 0.05, dm],
      ],
      wall,
    );
    flat(
      s,
      f,
      [
        [u0, low, d0],
        [u0, low, d1],
        [u0, high - 0.05, dm],
      ],
      wall,
    );
    if (!bare) box(s, f, a, b, v - thick, v + 0.02, near - 0.1, near, trim);
  }
};

const BOXED = 0.93,
  STEEP = 1.15,
  SPIRE = 4;
/** Which short ends of a roof stand up as gables: the ones at a neighbour, and either the front or everything but the front. */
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
/** A whole house from its row and its outline. */
export const house = (ask: Ask): Sink => {
  const {
      row,
      ring: { sides, base, from, top },
      seed,
      fine,
    } = ask,
    s = sink(),
    role = roles(ask),
    roof = row.roof,
    on = Math.max(
      0,
      role.findIndex((r) => typeof r !== "string"),
    ),
    crown = ask.crown !== false,
    ridge = crown && (roof.form === "gable" || roof.form === "hip"),
    boxed = ridge && filled(sides, sides[on]) > BOXED,
    bones = ridge && !boxed ? bonesOf(sides) : null;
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
    );
    return s;
  }
  if (boxed) {
    const g = frameOf(sides[on], base, top),
      at = sides.map(
        ({ a: [x, y] }) => [(x - g.ax) * g.dx + (y - g.ay) * g.dy, (x - g.ax) * g.dy - (y - g.ay) * g.dx] as const,
      ),
      us = at.map((p) => p[0]),
      ds = at.map((p) => p[1]);
    pitched(
      s,
      g,
      [Math.min(...us), Math.max(...us), Math.min(...ds), Math.max(...ds)],
      eave,
      top,
      roof,
      tone,
      wall,
      dyed(first.trim, "boards"),
      (seed * 3.1) % 1,
      ask.far,
    );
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
