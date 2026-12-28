import { type BufferGeometry, CylinderGeometry, TorusGeometry } from "three";
import { z } from "zod";
import { colour } from "../design/item-kind.ts";
import { block, GLOW, painted, PAINT, plate } from "../furniture/forms.ts";
import { within } from "../design/polygon.ts";
import { hash } from "../core/chance.ts";
import { join as joined } from "../draw/shape.ts";
import {
  canopyOf,
  clear,
  edges,
  fitted,
  free,
  type Ground,
  kerbside,
  placed,
  type Point,
  type Rect,
  toward,
} from "./rules.ts";
import type { Site, Stand } from "./site.ts";

const positive = z.number().positive();
export const gasKind = z.strictObject({
  match: z.strictObject({
    osm: z.tuple([z.string(), z.string()]),
    overture: z.array(z.string()).min(1),
    sure: z.number().min(0).max(1),
    merge: positive,
    roof: positive,
    shop: positive,
    ground: positive,
  }),
  sizes: z.array(z.tuple([positive, positive])).min(1),
  reach: positive,
  liveries: z.array(z.strictObject({ name: z.string().min(1), band: colour, trim: colour })).min(1),
  prices: z.strictObject({ low: positive, spread: positive, diesel: positive }),
});
export type Row = z.infer<typeof gasKind>;
const BAY = 4.5,
  MOST = 4,
  PUMP = 1.15,
  POST = 0.55,
  ISLAND = { wide: 1.2, long: 3.8 },
  HIGH = 4.6,
  FRONT = 6,
  SIGN = 5.4;
const half = (v: number) => Math.round(v * 2) / 2;
const islandsOf = (ground: Ground, rect: Rect) => {
  const n = Math.max(1, Math.min(MOST, Math.floor(rect.wide / BAY)));
  return Array.from({ length: n }, (_, k) => ((k + 0.5) / n - 0.5) * rect.wide).filter((side) =>
    clear(
      ground,
      { at: placed(rect, 0, side), face: rect.face, wide: ISLAND.wide, deep: Math.min(ISLAND.long, rect.deep) },
      0,
    ),
  );
};
const forecourt = (ground: Ground, rect: Rect, livery: string): Stand[] => {
  const size = `${half(rect.wide)}x${half(rect.deep)}`,
    sides = islandsOf(ground, rect),
    posts = sides.length < MOST ? [-POST, POST] : [0],
    stand = { at: rect.at, face: rect.face, see: 420, near: 80 };
  return [
    {
      ...stand,
      city: 0,
      parts: [
        [`gas_deck@${size}@${livery}`],
        ...sides.map((side): Stand["parts"][number] => ["gas_kerb", 0, side]),
        ...sides.flatMap((side) => posts.map((out): Stand["parts"][number] => ["gas_column", out, side])),
      ],
      solid: sides.flatMap((side) => [
        ...posts.map((out): [number, number, number] => [out, side, 0.18]),
        ...[-PUMP, PUMP].map((out): [number, number, number] => [out, side, 0.4]),
      ]),
      glow: [0, Math.max(rect.wide, rect.deep) * 0.7, 0.9, "#fff1d0"],
    },
    { ...stand, city: 1, parts: sides.map((side) => [`gas_pumps@${livery}`, 0, side]), solid: [] },
    {
      ...stand,
      city: 2,
      parts: [[`gas_panels@${size}`], ...sides.map((side): Stand["parts"][number] => ["gas_chargers", 0, side])],
      solid: [],
    },
  ];
};
const inside = ({ at: [cx, cy], face, wide, deep }: Rect, [x, y]: Point) =>
  Math.abs((x - cx) * Math.cos(face) + (y - cy) * Math.sin(face)) < deep / 2 + 0.8 &&
  Math.abs((y - cy) * Math.cos(face) - (x - cx) * Math.sin(face)) < wide / 2 + 0.8;
const signAt = (ground: Ground, rect: Rect): { at: Point; face: number } | null => {
  const road = kerbside(ground, rect.at);
  if (!road) return null;
  const face = toward(rect.at, road),
    far = Math.hypot(road[0] - rect.at[0], road[1] - rect.at[1]);
  for (const side of [1, -1, 2, -2, 3, -3].map((k) => k * (rect.wide / 4 + 1)))
    for (const back of [1.5, 2.5, 4]) {
      const at = placed({ at: rect.at, face }, far - back, side);
      if (free(ground, at, 1.3) && !inside(rect, at)) return { at, face: face + Math.PI / 2 };
    }
  return null;
};
const priceSign = (ground: Ground, rect: Rect, livery: string, { low, spread, diesel }: Row["prices"]): Stand[] => {
  const spot = signAt(ground, rect);
  if (!spot) return [];
  const regular = low + Math.floor(hash(...rect.at) * spread),
    stand = { city: 1 as const, see: 320, near: 70, solid: [] as Stand["solid"] };
  return [
    { ...stand, ...spot, parts: [[`gas_sign@${livery}`]], solid: [[0, 0, 0.2]] },
    ...[spot.face, spot.face + Math.PI].flatMap((face) =>
      [`REG ${regular.toFixed(1)}`, `DSL ${(regular + diesel).toFixed(1)}`].map(
        (words, k): Stand => ({
          ...stand,
          at: spot.at,
          face,
          words,
          parts: [["gas_price", 0.14, 0, SIGN - 1.4 - k * 0.7]],
        }),
      ),
    ),
  ];
};
const shopFront = (ground: Ground, rect: Rect, shop: Point[] | null, livery: string): Stand[] => {
  const walls = edges(shop ?? []).flatMap(([a, b]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < FRONT + 0.4) return [];
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      normal = toward(a, b) - Math.PI / 2,
      out = placed({ at: mid, face: normal }, 0.4, 0),
      face = free({ ...ground, paved: [] }, out, 0.2) ? normal : normal + Math.PI,
      far = Math.hypot(rect.at[0] - mid[0], rect.at[1] - mid[1]);
    return Math.cos(face - toward(mid, rect.at)) > 0.3 ? [{ at: placed({ at: mid, face }, 0.12, 0), face, far }] : [];
  });
  const best = walls.sort((a, b) => a.far - b.far)[0];
  return best
    ? [{ at: best.at, face: best.face, city: 0, see: 260, near: 60, parts: [[`gas_front@${livery}`]], solid: [] }]
    : [];
};
export const layout = (site: Site, row: Row): Stand[] => {
  const ground: Ground = { buildings: site.buildings, paved: site.paved },
    mapped = site.roofs.flatMap(({ ring }) => canopyOf(ground, ring) ?? []).filter((r) => r.wide >= 6 && r.deep >= 4.5),
    roof = site.roofs[0]?.ring,
    from: Point = roof
      ? [roof.reduce((t, p) => t + p[0] / roof.length, 0), roof.reduce((t, p) => t + p[1] / roof.length, 0)]
      : site.at,
    found = mapped.length ? mapped : [fitted(ground, from, row.sizes, row.reach)].filter((r) => r !== null),
    livery = row.liveries[Math.floor(hash(...site.at) * row.liveries.length)].name,
    [main] = [...found].sort((a, b) => b.wide * b.deep - a.wide * a.deep);
  if (!main) return [];
  return [
    ...found.flatMap((rect) => forecourt(ground, rect, livery)),
    ...priceSign(ground, main, livery, row.prices),
    ...shopFront(ground, main, site.shop && !within([site.shop], ...site.at) ? site.shop : null, livery),
  ];
};
const WHITE = "#ecebe6",
  STEEL = "#8d9296",
  DARK = "#2b2e32",
  CONCRETE = "#a9a69c",
  SCREEN = "#7fd3e8",
  PANEL = "#1d2b4a",
  GREEN = "#3fa35b";
const post = (r: number, high: number, code: string, [x, y, z]: [number, number, number], fine: boolean) =>
  painted(new CylinderGeometry(r, r, high, fine ? 12 : 6).translate(x, y + high / 2, z), code);
const deck = ([wide, deep]: number[], band: string, trim: string, fine: boolean): BufferGeometry[] => {
  const n = Math.max(1, Math.round(wide / 3)),
    lamps = Array.from({ length: fine ? n : 0 }, (_, k) => ((k + 0.5) / n - 0.5) * wide).flatMap((x) =>
      [-deep / 4, deep / 4].map((z) => block([0.9, 0.06, 0.5], [x, HIGH - 0.03, z], "#fff6da", GLOW)),
    );
  return [
    block([wide, 0.14, deep], [0, HIGH + 0.07, 0], WHITE),
    block([wide, 0.1, deep], [0, HIGH + 0.78, 0], STEEL),
    ...[-1, 1].flatMap((s) => [
      block([wide + 0.12, 0.55, 0.12], [0, HIGH + 0.45, (s * deep) / 2], band),
      block([wide + 0.14, 0.14, 0.14], [0, HIGH + 0.11, (s * deep) / 2], trim),
      block([0.12, 0.55, deep], [(s * wide) / 2, HIGH + 0.45, 0], band),
      block([0.14, 0.14, deep], [(s * wide) / 2, HIGH + 0.11, 0], trim),
    ]),
    ...lamps,
  ];
};
const kerb = (fine: boolean): BufferGeometry[] => [
  block([ISLAND.wide, 0.7, ISLAND.long], [0, -0.17, 0], CONCRETE),
  ...[-1, 1].flatMap((z) =>
    (fine ? [-0.4, 0.4] : [0]).flatMap((x) => [
      post(0.08, 0.95, "#e3b82a", [x, 0.1, z * (ISLAND.long / 2 + 0.05)], fine),
    ]),
  ),
];
const pumps = (band: string, fine: boolean): BufferGeometry[] =>
  [-PUMP, PUMP].flatMap((z) => [
    block([0.55, 1.5, 0.6], [0, 0.93, z], WHITE),
    block([0.6, 0.35, 0.65], [0, 1.85, z], band),
    ...(fine
      ? [-1, 1].flatMap((s) => [
          block([0.02, 0.26, 0.36], [s * 0.285, 1.42, z], SCREEN, GLOW),
          block([0.07, 0.3, 0.1], [s * 0.31, 1.05, z - 0.14], DARK),
          painted(
            new TorusGeometry(0.34, 0.025, 6, 16, Math.PI)
              .rotateZ(Math.PI)
              .rotateY(Math.PI / 2)
              .translate(s * 0.33, 0.9, z + 0.08),
            DARK,
          ),
        ])
      : []),
  ]);
const chargers = (fine: boolean): BufferGeometry[] =>
  [-PUMP, PUMP].flatMap((z) => [
    block([0.4, 1.7, 0.5], [0, 1.03, z], WHITE),
    block([0.42, 0.2, 0.52], [0, 1.96, z], GREEN),
    ...(fine ? [-1, 1].map((s) => block([0.02, 0.4, 0.3], [s * 0.21, 1.4, z], SCREEN, GLOW)) : []),
  ]);
const panels = ([wide, deep]: number[]): BufferGeometry[] => {
  const n = Math.max(1, Math.floor(deep / 1.7));
  return Array.from({ length: n }, (_, k) =>
    block([wide - 0.6, 0.06, 1.3], [0, HIGH + 1.1, ((k + 0.5) / n - 0.5) * (deep - 0.4)], PANEL, PAINT, [0.22, 0, 0]),
  );
};
const sign = (band: string, trim: string): BufferGeometry[] => [
  block([0.22, SIGN + 0.5, 0.22], [-0.95, SIGN / 2 - 0.25, 0], STEEL),
  block([0.22, SIGN + 0.5, 0.22], [0.95, SIGN / 2 - 0.25, 0], STEEL),
  block([2.3, 0.9, 0.26], [0, SIGN, 0], band),
  block([2.3, 0.16, 0.28], [0, SIGN - 0.53, 0], trim),
  block([2.1, 1.55, 0.2], [0, SIGN - 1.75, 0], DARK),
];
const front = (band: string, trim: string, fine: boolean): BufferGeometry[] => [
  block([FRONT, 0.55, 0.3], [0, 2.95, 0.08], band),
  block([FRONT, 0.12, 0.32], [0, 2.62, 0.08], trim),
  block([3.6, 1.7, 0.05], [-0.9, 1.45, 0], "#f4dfa6", GLOW),
  block([1.1, 2.3, 0.07], [1.8, 1.15, 0], "#c9dbe0", GLOW),
  ...(fine ? [-2.7, -1.5, -0.3, 0.9, 1.25, 2.35].map((x) => block([0.08, 2.35, 0.1], [x, 1.18, 0.01], DARK)) : []),
];
const column = (fine: boolean): BufferGeometry[] => [post(0.16, HIGH + 0.5, WHITE, [0, -0.5, 0], fine)];
export const shape = (name: string, fine: boolean, { liveries }: Row): BufferGeometry => {
  const [what, ...rest] = name.split("@"),
    size = (rest.find((r) => /^[\d.]+x/.test(r)) ?? "6x5").split("x").map(Number),
    { band, trim } = liveries.find((l) => l.name === rest.at(-1)) ?? liveries[0];
  const makers: Record<string, () => BufferGeometry[]> = {
    gas_deck: () => deck(size, band, trim, fine),
    gas_panels: () => panels(size),
    gas_kerb: () => kerb(fine),
    gas_column: () => column(fine),
    gas_pumps: () => pumps(band, fine),
    gas_chargers: () => chargers(fine),
    gas_sign: () => sign(band, trim),
    gas_price: () => [plate(1.9, 0.38, WHITE)],
    gas_front: () => front(band, trim, fine),
  };
  return joined(makers[what]());
};
