import type { Blueprint } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import { type Arch, boss, lancet, lancets, onArches, planeOf, pointed, rib, soffits } from "./gothic.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

type Room = Blueprint["rooms"][number];
export type Nave = Extract<Room["ceiling"], { kind: "nave" }>;
const GREY = (v: number): Tint => [v, v, v],
  POST: Tint = [0.03, 0.036, 0.034],
  NIGHT: Tint = [0.62, 0.58, 0.5],
  ACROSS = 16,
  ALONG = 12,
  THICK = 0.5,
  GAP = 0.36,
  SHAFTS = 2.55,
  LIGHTS = [-1.12, 0, 1.12],
  SLIT = 0.43,
  SILL = 0.35,
  /** Half the width and the height of the lit niches in its side walls. */ BAY = 0.78,
  NICHE = 3.4;

/** The vault of a long hall: the higher one of a pointed vault along it and one across it in every bay. `x` from its middle line, `s` from its beginning. */
export const vaulted = (
  { half, spring, side, bays }: Nave,
  crown: number,
  long: number,
  x: number,
  s: number,
): number => {
  const bay = long / bays,
    u = ((s / bay) % 1) * 2 - 1;
  return spring + Math.max(lancet(x / half) * (crown - spring), lancet(u) * (side - spring));
};
/** The outline of its end walls: low over the aisles, pointed in the middle. */
export const gable = (long: number, { half, low, spring }: Nave, crown: number): Point[] => {
  const mid = long / 2,
    n = 16;
  return [
    [0, 0],
    [long, 0],
    [long, low],
    [mid + half, low],
    ...Array.from({ length: n + 1 }, (_, k): Point => {
      const u = 1 - (2 * k) / n;
      return [mid + u * half, spring + lancet(u) * (crown - spring)];
    }),
    [mid - half, low],
    [0, low],
  ];
};
const LOW = 0.46,
  FOOT = NICHE - BAY * Math.sqrt(3),
  LIGHT = 0.29,
  APART = 0.36,
  WINDOW = { low: LOW + 0.16, straight: 1.72, rose: LOW + FOOT + 0.62, r: 0.29 },
  QUARRY = { rows: 8, high: 0.318, columns: 3, wide: 0.196, lead: 0.008 };
const IVORY: Tint = [0.92, 0.82, 0.6],
  AMBER: Tint = [0.86, 0.6, 0.28],
  RIM: Tint[] = [
    [0.4, 0.07, 0.05],
    [0.1, 0.2, 0.38],
    [0.12, 0.28, 0.16],
  ],
  LEAD: Tint = [0.05, 0.045, 0.04];
/** A round window of four lobes. */
const rose = (at: number, up: number, r: number, n = 16): Point[] =>
  Array.from({ length: n }, (_, k): Point => {
    const a = (2 * Math.PI * k) / n,
      q = r * (0.66 + 0.34 * Math.abs(Math.sin(2 * a)));
    return [at + q * Math.cos(a), up + q * Math.sin(a)];
  });
/** A window of leaded glass in a niche: two pointed lights and a rose in one frame of stone. */
const pane = (kit: Kit, line: ReturnType<typeof planeOf>["line"], z: number): void => {
  const { low, straight, rose: up, r } = WINDOW,
    lights = [-APART, APART].map((q) => pointed(2 + q, LIGHT, low, straight, 4)),
    { rows, high, columns, wide, lead } = QUARRY,
    box = (s0: number, s1: number, h0: number, h1: number): Point[] => [
      [s0, h0],
      [s1, h0],
      [s1, h1],
      [s0, h1],
    ];
  kit.paint.face(line, z, pointed(2, BAY, LOW + 0.01, FOOT - 0.01), [], LEAD, 0.012);
  for (const [n, q] of [-APART, APART].entries())
    for (let j = 0; j < rows; j += 1)
      for (let k = 0; k < columns; k += 1) {
        const s = 2 + q + (k - columns / 2) * wide,
          h = low + j * high,
          edge = k === 0 || k === columns - 1;
        kit.glow.face(
          line,
          z,
          box(s + lead, s + wide - lead, h + lead, h + high - lead),
          [],
          edge ? RIM[(j + k + n) % RIM.length] : (j + k) % 5 === 0 ? AMBER : IVORY,
          0.02,
        );
      }
  for (let k = 0; k < 8; k += 1) {
    const a = (Math.PI * k) / 4,
      b = a + Math.PI / 4 - 0.05;
    kit.glow.face(
      line,
      z,
      [
        [2, up],
        [2 + r * 1.1 * Math.cos(a), up + r * 1.1 * Math.sin(a)],
        [2 + r * 1.1 * Math.cos(b), up + r * 1.1 * Math.sin(b)],
      ],
      [],
      k % 2 ? RIM[1] : RIM[0],
      0.02,
    );
  }
  kit.glow.face(line, z, rose(2, up, r * 0.4, 8), [], AMBER, 0.026);
  kit.trim.face(line, z, pointed(2, BAY, LOW + 0.01, FOOT - 0.01), [...lights, rose(2, up, r)], GREY(0.98), 0.06);
  kit.trim.face(
    line,
    z,
    pointed(2, BAY + 0.16, LOW, FOOT),
    [pointed(2, BAY, LOW + 0.01, FOOT - 0.01)],
    GREY(1.06),
    0.09,
  );
};
/** Arches with shafts between them on both sides, windows over them, and a vault with ribs. */
export const nave = function* (
  kit: Kit,
  r: Room,
  z: number,
  c: Nave,
  /** The doorways in its side walls: there is no niche where one walks through. */ ways: readonly {
    box: readonly number[];
  }[] = [],
): Generator<"frame", void> {
  const [x0, y0, x1, y1] = r.box,
    mid = (x0 + x1) / 2,
    long = y1 - y0,
    bay = long / c.bays,
    top = (x: number, s: number): number => z + vaulted(c, r.high, long, x, Math.max(0.001, Math.min(long - 0.001, s)));
  for (const e of [-1, 1]) {
    const x = mid + e * c.half,
      plane = planeOf(e > 0 ? [x, y1, x, y0] : [x, y0, x, y1]),
      own = (s: number): number => (e > 0 ? long - s : s),
      middles = Array.from({ length: c.bays }, (_, k) => (k + 0.5) * bay);
    const arches = middles.flatMap((m): Arch[] =>
        [-1, 1].map((q) => ({ at: m + (q * bay) / 4, half: bay / 4 - GAP, straight: SHAFTS })),
      ),
      head: Point[] = [
        [0, 0],
        [long, 0],
        [long, c.spring],
        ...[...middles].reverse().flatMap((m) =>
          Array.from({ length: ALONG + 1 }, (_, k): Point => {
            const u = 1 - (2 * k) / ALONG;
            return [m + (u * bay) / 2, c.spring + lancet(u) * (c.side - c.spring)];
          }),
        ),
        [0, c.spring],
      ];
    const holes = middles.flatMap((m) => LIGHTS.map((q) => pointed(m + q, SLIT, c.spring + SILL, q ? 1.5 : 2, 4)));
    kit.stone.face(plane.line, z, onArches(head, arches), holes, GREY(0.98));
    soffits(kit.stone, kit.trim, plane, z, arches, THICK, GREY(0.84));
    lancets(kit.trim, e > 0 ? kit.glass : kit.trim, plane, z, holes, 0.32, GREY(0.95), e > 0 ? GREY(1) : NIGHT);
    for (const m of middles)
      for (const q of [-1, 1]) {
        const [px, py] = plane.spot(m + q * 0.56, 0.02);
        kit.paint.block(
          [px, py],
          0,
          [-0.045, 0.045],
          [-0.045, 0.045],
          [z + c.spring + SILL, z + c.spring + SILL + 1.6],
          POST,
        );
      }
    const [ax, ay] = plane.spot(0, 0),
      [bx, by] = plane.spot(long, 0),
      wall = e > 0 ? x1 : x0;
    kit.trim.course(
      [
        [bx, by],
        [ax, ay],
      ],
      [
        [0, z + c.spring + 0.02],
        [0.13, z + c.spring + 0.06],
        [0.13, z + c.spring + 0.2],
        [0, z + c.spring + 0.3],
      ],
      GREY(1.05),
    );
    kit.trim.quad(
      [
        [x, y0, z + c.low],
        [wall, y0, z + c.low],
        [wall, y1, z + c.low],
        [x, y1, z + c.low],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GREY(0.72),
    );
    for (const a of arches) {
      const y = e > 0 ? y1 - a.at : y0 + a.at;
      if (
        ways.some(
          ({ box: [p, q, s, t] }) =>
            ((p + s) / 2) * e > 0 && Math.abs(wall - (p + s) / 2) < 1 && y + BAY > q && y - BAY < t,
        )
      )
        continue;
      pane(kit, planeOf(e > 0 ? [wall, y + 2, wall, y - 2] : [wall, y - 2, wall, y + 2]).line, z);
    }
    for (const m of middles)
      rib(
        kit.trim,
        (t) => {
          const s = m + (t - 0.5) * bay,
            p = own(s);
          return [x - e * 0.05, y0 + p, top(c.half, p) - 0.06];
        },
        ALONG,
        0.2,
        GREY(1.02),
      );
    yield "frame";
  }
  const rows = c.bays * ALONG;
  kit.stone.sheet(
    Array.from({ length: rows + 1 }, (_, j) =>
      Array.from({ length: ACROSS + 1 }, (_, k): Spot => {
        const x = c.half * ((2 * k) / ACROSS - 1),
          s = (long * j) / rows;
        return [mid + x, y0 + s, top(x, s)];
      }),
    ),
    (_, k) => GREY(0.88 + 0.2 * Math.abs((2 * k) / ACROSS - 1)),
    (j, k) => [(long * j) / rows, 1.35 * c.half * ((2 * k) / ACROSS - 1)],
  );
  for (let b = 0; b <= c.bays; b += 1)
    rib(
      kit.trim,
      (t) => {
        const x = c.half * (2 * t - 1);
        return [mid + x, y0 + b * bay, top(x, b * bay) - 0.09];
      },
      14,
      0.4,
      GREY(1.03),
    );
  for (let b = 0; b < c.bays; b += 1) {
    for (const e of [-1, 1])
      rib(
        kit.trim,
        (t) => {
          const x = c.half * (2 * t - 1),
            s = (b + (e > 0 ? t : 1 - t)) * bay;
          return [mid + x, y0 + s, top(x, s) - 0.07];
        },
        14,
        0.27,
        GREY(1),
      );
    boss(kit.trim, [mid, y0 + (b + 0.5) * bay, z + r.high - 0.2], 0.48, GREY(1.1));
    for (const q of [0, 0.25, 0.75]) boss(kit.trim, [mid, y0 + (b + q) * bay, z + r.high - 0.16], 0.27, GREY(1.1));
  }
  kit.trim.beam([mid, y0, z + r.high - 0.08], [mid, y1, z + r.high - 0.08], 0.24, GREY(1.05));
};
