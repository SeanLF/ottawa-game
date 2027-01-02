import { chance } from "../../../base/core/hash-noise.ts";
import type { Ring, Side } from "./footprint-sides.ts";
import { kindFor, painted, risen } from "./house-kinds.ts";
import { homely, type Lot, placeOf, type Room, type Site, sells, TOWER } from "./house-lots.ts";
import type { Face, Kinds, Row, Storey, Unit } from "./house-schema.ts";

type Class = "shop" | "home" | "flats";
interface Teacher {
  row: Row;
  face: Face;
  class: Class;
  storeys: number;
}
const count = (face: Face) => face.floors.reduce((n, f) => n + f.n, 0),
  long = ({ a, b }: Side) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const SURE = 0.7,
  STEP = { shop: 3.5, home: 2.9, flats: 3 } as const;
const loud = (tone: string) => {
  const [r, g, b] = [1, 3, 5].map((k) => Number.parseInt(tone.slice(k, k + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) > 70;
};
export const teachersOf = (rows: readonly Row[]): Teacher[] =>
  rows.flatMap((row) => {
    const [face] = row.faces,
      units = face.ground.units,
      has = (kind: Unit["kind"]) => units.some((u) => u.kind === kind),
      storeys = count(face) + 1;
    if (
      row.sure < SURE ||
      face.swags ||
      (face.wall.made !== "brick" && loud(face.wall.tone)) ||
      !face.floors.length ||
      face.floors.some((f) => f.tall > 1.6 || f.shape === "none")
    )
      return [];
    const kind: Class | null = has("shop")
      ? storeys < 9
        ? "shop"
        : null
      : face.wall.made === "concrete" || face.wall.made === "metal"
        ? null
        : storeys < 5
          ? has("door") && units.length < 6 && !has("gate")
            ? "home"
            : null
          : storeys < 9
            ? "flats"
            : null;
    return kind ? [{ row, face, class: kind, storeys }] : [];
  });

const OLD: ReadonlySet<string> = new Set(["brick", "stone", "boards"]),
  HIGHEST = 5,
  KNOWN = 350,
  QUARTER = 100;
export const elderly = ({ row, face, class: kind, storeys }: Teacher): boolean =>
  OLD.has(face.wall.made) &&
  kind !== "flats" &&
  storeys <= HIGHEST &&
  (face.cornice !== undefined || row.roof.form !== "flat");
export const sameStreet = ([ax, ay, bx, by]: readonly number[], [cx, cy, dx, dy]: readonly number[]): boolean => {
  const l = Math.hypot(bx - ax, by - ay),
    m = Math.hypot(dx - cx, dy - cy),
    ux = (bx - ax) / l,
    uy = (by - ay) / l;
  return (
    Math.abs(ux * (dy - cy) - uy * (dx - cx)) / m < 0.17 &&
    Math.abs(((cx + dx) / 2 - ax) * uy - ((cy + dy) / 2 - ay) * ux) < 45
  );
};
export const elders = (
  teachers: readonly Teacher[],
  want: Class,
  storeys: number,
  line: readonly number[],
): Teacher[] => {
  const x = (line[0] + line[2]) / 2,
    y = (line[1] + line[3]) / 2,
    quarter = chance(Math.floor(x / QUARTER), Math.floor(y / QUARTER)),
    nearness = (far: number, own: number): number =>
      far < KNOWN ? far : KNOWN * (1 + chance(own % 997, quarter * 97)),
    score = (t: Teacher) => {
      const [a, b] = placeOf(t.row);
      return (
        nearness(Math.hypot(a - x, b - y), t.row.own) * (sameStreet(line, t.row.pictures[0].line) ? 0.35 : 1) +
        45 * Math.abs(t.storeys - storeys) +
        (t.class === want ? 0 : 900)
      );
    };
  return teachers
    .map((t) => [score(t), t] as const)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 5)
    .map(([, t]) => t);
};

export const frontsOf = (
  sides: readonly Side[],
  shut: readonly boolean[],
  street: readonly (number | null)[],
  want: Class,
  high = false,
): number[] => {
  const flats = want === "flats",
    lead = (s: { far: number; long: number }) => s.far - (flats ? s.long / 2 : 0);
  const open = sides
      .map((s, k) => ({ k, long: long(s), far: street[k] ?? Infinity }))
      .filter(({ k, long: l }) => !shut[k] && l > 2.4),
    wide = open.filter((s) => s.long > 3.6),
    [first] = (wide.length ? wide : open).sort((a, b) => (a.far === b.far ? 0 : lead(a) - lead(b)) || b.long - a.long);
  if (!first) return [sides.reduce((best, s, k) => (long(s) > long(sides[best]) ? k : best), 0)];
  const to = (k: number) => {
      const { a, b } = sides[k],
        l = long(sides[k]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    },
    [ux, uy] = to(first.k);
  return open
    .filter(({ k, far }) => {
      const [vx, vy] = to(k);
      return (
        k === first.k ||
        (ux * vx + uy * vy > 0.95 && far < first.far + 7) ||
        (want === "shop" && far < 16) ||
        (flats && (high || far < Infinity))
      );
    })
    .map(({ k }) => k)
    .sort((a, b) => (a === first.k ? -1 : b === first.k ? 1 : a - b));
};

export const stacked = (floors: readonly Storey[], n: number): Storey[] => {
  const all = floors.flatMap((f) => Array.from({ length: f.n }, () => ({ ...f, n: 1 })));
  if (!all.length || n < 1) return [];
  return Array.from(
    { length: n },
    (_, k) => all[n === 1 ? 0 : k === n - 1 ? all.length - 1 : Math.min(k, Math.max(0, all.length - 2))],
  );
};
const hex = (v: number) =>
  Math.round(Math.min(255, Math.max(0, v)))
    .toString(16)
    .padStart(2, "0");
export const shifted = (tone: string, light: number, warm: number): string => {
  const [r, g, b] = [1, 3, 5].map((k) => Number.parseInt(tone.slice(k, k + 2), 16));
  return `#${hex(r * light * (1 + warm))}${hex(g * light)}${hex(b * light * (1 - warm))}`;
};

const mirrored = (face: Face): Face => ({
  ...face,
  ground: { ...face.ground, units: [...face.ground.units].reverse() },
  porch: face.porch && { ...face.porch, span: [1 - face.porch.span[1], 1 - face.porch.span[0]] },
  bays: face.bays?.map((b) => ({ ...b, at: 1 - b.at })),
});
const TILE = 7.5,
  STEEP = 3.6;
const unitsFor = (
  face: Face,
  want: Class,
  lot: Lot,
  wide: number,
  shops: readonly Room[],
  tones: readonly Unit[],
  seed: number,
  main: boolean,
): Unit[] => {
  if (want === "shop")
    return shops.flatMap((s, k): Unit[] => {
      const like = tones[Math.floor(chance(seed, k + 3) * tones.length)],
        long = s.to - s.from,
        plain = !sells(lot, s.signed);
      if (plain) {
        const way = main && long > 3.4 && k === shops.findIndex((q) => !q.signed) ? 1.5 : 0,
          n = Math.max(1, Math.round((long - way) / 3));
        return [
          ...(way ? [{ kind: "door" as const, wide: way, n: 1, door: "none" as const }] : []),
          { kind: "window", wide: (long - way) / n, n, door: "none" },
        ];
      }
      return [
        {
          kind: "shop",
          wide: long,
          n: 1,
          tone: like?.tone,
          sign: like?.sign,
          awning: s.signed && chance(seed, k + 9) < 0.4 ? like?.awning : undefined,
          door: (["left", "middle", "right"] as const)[Math.floor(chance(seed, k + 5) * 3)],
        },
      ];
    });
  const own = face.ground.units.filter((u) => u.kind !== "shop" && u.kind !== "gate"),
    base: Unit[] = own.some((u) => u.kind !== "wall")
      ? [...own]
      : [
          { kind: "window", wide: 1, n: 1, door: "none" },
          { kind: "door", wide: 1, n: 1, door: "none" },
          { kind: "window", wide: 1, n: 1, door: "none" },
        ];
  if (main && !base.some((u) => u.kind === "door" || u.kind === "arch"))
    base.splice(base.length >> 1, 0, { kind: "door", wide: 1, n: 1, door: "none" });
  if (!main || wide < 4)
    return [
      {
        ...(base.find((u) => u.kind === "window") ?? { kind: "window", wide: 1, door: "none" }),
        n: Math.max(1, Math.round(wide / 3.4)),
      },
    ];
  const times = Math.max(1, Math.round(wide / Math.max(TILE, base.reduce((n, u) => n + u.n, 0) * 3)));
  return Array.from({ length: times }, (_, k) =>
    k ? base.map((u) => (u.kind === "door" ? { ...u, kind: "window" as const } : u)) : base,
  ).flat();
};

export const wants = (lot: Lot, signed: boolean): Class => {
  const { kind, top } = lot;
  return signed
    ? "shop"
    : kind === 6
      ? top < 12
        ? "home"
        : "flats"
      : kind === 1 || homely(lot)
        ? "home"
        : top < 12.5
          ? sells(lot, false)
            ? "shop"
            : "home"
          : "flats";
};
const raised = (free: number, tall: number, step: number): { storeys: number; roofed: number } => {
  const storeys = Math.max(0, Math.floor((free - tall) / step + 0.3));
  return { storeys, roofed: tall && Math.min(STEEP, Math.max(1.7, free - storeys * step)) };
};
const NEIGHBOUR = 120,
  MOST = 41;
export const learn = (
  site: Site,
  teachers: readonly Teacher[],
  shops: readonly (readonly Room[])[],
  kinds: Kinds | null = null,
): Row => {
  const {
      rings,
      rings: [{ sides }],
      shut: [closed],
      street,
      seed,
    } = site,
    top = Math.max(...rings.map((r) => r.top)),
    signed = shops.some((l) => l.some((s) => s.signed)),
    lot: Lot = { ...site, used: site.used || signed },
    want = wants(lot, signed);
  const fronts = frontsOf(sides, closed, street, want, top > TOWER);
  const [main] = fronts,
    line = [...sides[main].a, ...sides[main].b] as [number, number, number, number],
    known = elders(teachers, want, Math.round(top / STEP[want]), line);
  const beside = known.some(({ row }) => {
      const [x, y] = placeOf(row);
      return sameStreet(line, row.pictures[0].line) && Math.hypot(x - site.at[0], y - site.at[1]) < NEIGHBOUR;
    }),
    kind =
      kinds && want === "home" && !beside
        ? kindFor(kinds, { at: site.at, top, wide: long(sides[main]), corners: sides.length, seed })
        : null,
    drawn = kind && kinds && painted(kind, seed, kinds.gables),
    like = known[Math.floor(chance(seed) ** 1.6 * known.length)],
    paint =
      drawn?.face ??
      (known.filter((t) => t.face.wall.made === like.face.wall.made)[Math.floor(chance(seed, 2) * 2)] ?? like).face,
    model = drawn?.face ?? like.face,
    cover = drawn?.roof ?? like.row.roof,
    face = chance(seed, 1) < 0.5 ? mirrored(model) : model;
  const pitch = cover.form !== "flat" && top < 13 && sides.length < (cover.form === "mansard" ? 9 : kind ? MOST : 25),
    low = Math.min(4.6, Math.max(want === "shop" ? 4 : 3, face.ground.tall)),
    cap = Math.min(1.2, face.top);
  const free = top - low - cap,
    { storeys, roofed } = kind
      ? risen(free, pitch ? cover.tall : 0, kind.least)
      : raised(free, pitch ? Math.min(STEEP, cover.tall) : 0, STEP[want]);
  const light = 0.94 + 0.13 * chance(seed, 11),
    warm = 0.05 * (chance(seed, 12) - 0.5),
    tone = shifted(paint.wall.tone, light, warm),
    ground = face.ground.wall && (face.ground.wall === face.wall.tone ? tone : face.ground.wall),
    tones = known.flatMap((t) => t.face.ground.units.filter((u) => u.kind === "shop"));
  const faces = fronts.map((k, n): Face => {
    const wide = long(sides[k]);
    return {
      ...face,
      escape: undefined,
      on: k,
      span: [0, 1],
      wall: { made: paint.wall.made, tone },
      floors: stacked(face.floors, storeys),
      top: cap,
      ground: {
        tall: storeys ? low : Math.max(2.8, top - roofed - cap),
        wall: ground,
        units: unitsFor(face, want, lot, wide, shops[k] ?? [], tones, seed, n === 0),
      },
      piers: wide > 6 ? face.piers : undefined,
      bays:
        n === 0 && wide > 5 && wide < 16 && want !== "shop"
          ? face.bays?.flatMap((b) =>
              b.from <= storeys && b.wide < wide * 0.6 ? [{ ...b, to: Math.min(b.to, storeys) }] : [],
            )
          : undefined,
      porch:
        n === 0 &&
        (kind ? wide > 3.4 : wide > 4.6 && wide < 15) &&
        want === "home" &&
        (storeys || (kind && face.porch?.posts === false))
          ? face.porch && { ...face.porch, up: Math.max(1, Math.min(face.porch.up, storeys)) }
          : undefined,
    };
  });
  return {
    own: site.own,
    sure: 0.5,
    faces,
    roof: pitch ? { ...cover, tall: roofed } : { form: "flat", ridge: "along", tone: cover.tone, tall: 0 },
    pictures: fronts.map((k) => ({
      on: k,
      file: "",
      credit: "",
      line: [...sides[k].a, ...sides[k].b] as [number, number, number, number],
    })),
  };
};
const PART = 2.9,
  SHARE = 0.55,
  SHALLOW = 1.3;
export const parted = (row: Row, { from, top }: Pick<Ring, "from" | "top">, rings: readonly Ring[]): Row => {
  if (rings.length < 2) return row;
  const crown = top >= Math.max(...rings.map((r) => r.top)),
    tall = crown ? Math.min(row.roof.tall, (top - from) * SHARE) : 0,
    roof = crown && tall < SHALLOW ? { ...row.roof, form: "flat" as const, tall: 0 } : { ...row.roof, tall };
  return {
    ...row,
    roof: crown ? roof : row.roof,
    faces: row.faces.map((face) => {
      const free = top - roof.tall - face.top - (from || face.ground.tall),
        n = Math.min(count(face), Math.max(0, Math.round(free / PART)));
      return {
        ...face,
        floors: stacked(face.floors, n),
        ground: n || from ? face.ground : { ...face.ground, tall: Math.max(2.8, top - roof.tall - face.top) },
        porch: face.porch && { ...face.porch, up: Math.max(1, Math.min(face.porch.up, n)) },
        bays: face.bays?.flatMap((b) => (b.from <= n ? [{ ...b, to: Math.min(b.to, n) }] : [])),
      };
    }),
  };
};
