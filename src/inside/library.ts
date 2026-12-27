import type { Blueprint } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import { facet, lancet, pointed, rib } from "./gothic.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

type Room = Blueprint["rooms"][number];
export type Dome = Extract<Room["ceiling"], { kind: "dome" }>;
const GREY = (v: number): Tint => [v, v, v],
  SLATE: Tint = [0.105, 0.14, 0.155],
  IRON: Tint = [0.022, 0.034, 0.03],
  SAGE: Tint = [0.6, 0.63, 0.6],
  BLUSH: Tint = [0.86, 0.78, 0.72],
  GOLD: Tint = [0.66, 0.4, 0.045],
  CLAY: Tint = [0.42, 0.13, 0.07],
  BUFF: Tint = [0.62, 0.5, 0.36],
  WHITE: Tint = [0.84, 0.83, 0.79];
const ROUND = 96,
  UP = 12,
  SHELF = 0.42,
  /** The foot of a bookcase, and how high its books go. */ FOOT = 0.25,
  BOOKS = 2.56,
  WALK = 1.35,
  GAP = 0.8,
  RODS = 0.27;

/** The dome: the higher one of a round vault up to its ring, and a pointed one over every window. */
export const domed = (
  { spring, side, ring, rim }: Dome,
  wall: number,
  sides: number,
  r: number,
  turn: number,
): number => {
  const step = (2 * Math.PI) / sides,
    off = ((((turn + Math.PI / 2 + step / 2) % step) + step) % step) - step / 2,
    u = Math.max(0, Math.min(1, (r - ring) / (wall - ring)));
  return Math.max(spring + (rim - spring) * Math.sqrt(1 - u * u), spring + (side - spring) * lancet(off / (step / 2)));
};
/** Bookcases on three floors with their galleries, all round the room. */
const cases = (kit: Kit, mid: Point, wall: number, z: number, sides: number, c: Dome): void => {
  const step = (2 * Math.PI) / sides,
    near = wall - SHELF,
    ring = (far: number): Point[] =>
      Array.from({ length: sides }, (_, k): Point => {
        const a = -Math.PI / 2 + step / 2 - step * k,
          r = far / Math.cos(step / 2);
        return [mid[0] + r * Math.cos(a), mid[1] + r * Math.sin(a)];
      });
  for (let k = 0; k < sides; k += 1) {
    const turn = -Math.PI / 2 + step * k,
      p = facet(mid, near, turn, near * Math.tan(step / 2)),
      pair = k % 2 === 0,
      front = facet(mid, c.front, turn, GAP),
      at = (s: number, out: number, up: number): Spot => [...p.spot(s, out), z + up];
    c.floors.forEach((floor, n) => {
      const low = floor + FOOT,
        top = low + BOOKS;
      if (k || n)
        kit.vault.quad(
          [at(0, 0, low), at(p.long, 0, low), at(p.long, 0, top), at(0, 0, top)],
          [
            [k * 0.7, 0],
            [k * 0.7 + p.long, 0],
            [k * 0.7 + p.long, BOOKS],
            [k * 0.7, BOOKS],
          ],
          GREY(1),
        );
      kit.wood.quad(
        [at(0, 0.02, top), at(p.long, 0.02, top), at(p.long, 0.02, floor + 3.15), at(0, 0.02, floor + 3.15)],
        [
          [0, 0],
          [p.long, 0],
          [p.long, 0.4],
          [0, 0.4],
        ],
        GREY(0.85),
      );
      for (let q = 0; q <= 5; q += 1) {
        const s = (p.long * q) / 5;
        if (!k && !n && Math.abs(s - p.long / 2) < 1) continue;
        kit.wood.block(p.spot(s, 0.02), turn, [-0.09, 0.05], [-0.07, 0.07], [z + floor, z + floor + 3.1], GREY(0.92));
      }
      if (k || n)
        kit.wood.block(
          p.spot(p.long / 2, 0),
          turn,
          [-0.1, 0],
          [-p.long / 2, p.long / 2],
          [z + floor, z + low],
          GREY(0.8),
        );
      else
        for (const e of [-1, 1])
          kit.wood.block(
            p.spot(p.long / 2 + e * (GAP + 0.95), -SHELF / 2),
            turn,
            [-SHELF / 2, SHELF / 2],
            [-0.95, 0.95],
            [z, z + 3.1],
            GREY(0.9),
          );
      if (!pair) return;
      const arch = Array.from({ length: 11 }, (_, j): Point => {
        const a = Math.PI * (1 - j / 10);
        return [GAP + (GAP - 0.05) * Math.cos(a), floor + 2.1 + 0.62 * Math.sin(a)];
      });
      kit.wood.face(
        front.line,
        z,
        [
          [0, floor + 1.9],
          [0.05, floor + 1.9],
          ...arch,
          [2 * GAP - 0.05, floor + 1.9],
          [2 * GAP, floor + 1.9],
          [2 * GAP, floor + 3.15],
          [0, floor + 3.15],
        ],
        [],
        GREY(1.12),
        -0.05,
      );
      if (!n) return;
      const deep = near - WALK - c.front;
      kit.wood.block(
        front.spot(GAP, -deep / 2),
        turn,
        [-deep / 2, deep / 2],
        [-GAP, GAP],
        [z + floor - 0.18, z + floor],
        GREY(0.85),
      );
      kit.wood.block(
        front.spot(GAP, -0.06),
        turn,
        [-0.05, 0.05],
        [-GAP, GAP],
        [z + floor + 1, z + floor + 1.07],
        GREY(0.7),
      );
      for (let s = 0.12; s < 2 * GAP; s += RODS)
        kit.paint.block(front.spot(s, -0.06), turn, [-0.012, 0.012], [-0.03, 0.03], [z + floor, z + floor + 1], IRON);
    });
    if (pair) continue;
    for (const floor of c.floors.slice(1)) {
      const rail = facet(mid, near - WALK, turn, (near - WALK) * Math.tan(step / 2));
      for (let s = RODS / 2; s < rail.long; s += RODS)
        kit.paint.block(rail.spot(s, 0), turn, [-0.012, 0.012], [-0.03, 0.03], [z + floor, z + floor + 1], IRON);
      for (const up of [0.3, 0.72])
        kit.paint.block(
          rail.spot(rail.long / 2, 0),
          turn,
          [-0.015, 0.015],
          [-rail.long / 2, rail.long / 2],
          [z + floor + up, z + floor + up + 0.045],
          up < 0.5 ? IRON : GOLD,
        );
    }
  }
  for (const floor of c.floors.slice(1)) {
    kit.wood.course(
      ring(near - WALK),
      [
        [-WALK, z + floor - 0.16],
        [0, z + floor - 0.3],
        [0.1, z + floor - 0.26],
        [0.1, z + floor - 0.05],
        [0.04, z + floor],
        [-WALK, z + floor],
      ],
      GREY(1.05),
      true,
    );
    kit.wood.course(
      ring(near - WALK),
      [
        [-0.05, z + floor + 1],
        [0.05, z + floor + 1],
        [0.05, z + floor + 1.07],
        [-0.05, z + floor + 1.07],
        [-0.05, z + floor + 1],
      ],
      GREY(0.7),
      true,
    );
  }
  const top = z + c.floors[c.floors.length - 1] + 3.15;
  kit.wood.course(
    ring(near),
    [
      [0, top - 0.34],
      [0.1, top - 0.3],
      [0.1, top - 0.1],
      [0.32, top],
      [0.32, top + 0.1],
      [-SHELF, top + 0.42],
    ],
    GREY(1.08),
    true,
  );
  kit.trim.course(
    ring(wall),
    [
      [0.02, top],
      [0.02, z + c.sill - 0.5],
    ],
    SAGE,
    true,
  );
  kit.paint.course(
    ring(wall),
    [
      [0, z + c.sill - 0.5],
      [0.13, z + c.sill - 0.44],
      [0.13, z + c.sill - 0.3],
      [0, z + c.sill - 0.22],
    ],
    SLATE,
    true,
  );
};
const lantern = (kit: Kit, [x, y]: Point, z: number, { ring, rim }: Dome): void => {
  const at = (r: number, a: number, up: number): Spot => [x + r * Math.cos(a), y + r * Math.sin(a), z + rim + up],
    cap = (t: number): Point => [
      0.35 + (ring - 0.75) * Math.cos((t * Math.PI) / 2),
      4.6 + 3.6 * Math.sin((t * Math.PI) / 2),
    ];
  kit.paint.turned(
    [x, y],
    z + rim,
    [
      [ring + 0.5, -0.12],
      [ring, -0.34],
      [ring - 0.18, -0.2],
      [ring - 0.18, 0.05],
    ],
    SLATE,
    48,
  );
  kit.trim.turned(
    [x, y],
    z + rim,
    [
      [ring - 0.18, 0.05],
      [ring - 0.05, 0.3],
      [ring - 0.05, 4.4],
      [ring - 0.4, 4.6],
    ],
    WHITE,
    48,
  );
  for (const up of [0.22, 2.05, 4.3])
    kit.metal.turned(
      [x, y],
      z + rim + up,
      [
        [ring - 0.04, 0],
        [ring - 0.17, 0.04],
        [ring - 0.17, 0.14],
        [ring - 0.04, 0.18],
      ],
      GREY(1.5),
      48,
    );
  for (let k = 0; k < 32; k += 1) {
    const a = (Math.PI * k) / 16,
      [px, py] = at(ring - 0.22, a, 0);
    kit.paint.block([px, py], a, [-0.07, 0.07], [-0.07, 0.07], [z + rim + 0.5, z + rim + 1.5], CLAY);
    kit.metal.block([px, py], a, [-0.11, 0.11], [-0.12, 0.12], [z + rim + 1.5, z + rim + 1.75], GREY(1.4));
  }
  for (let k = 0; k < 16; k += 1) {
    const a = (Math.PI * (k + 0.5)) / 8,
      p = facet([x, y], ring - 0.12, a, 0.46);
    kit.glass.face(p.line, z + rim, pointed(0.46, 0.4, 2.5, 0.95, 3), [], GREY(1.1), 0);
  }
  kit.paint.turned(
    [x, y],
    z + rim,
    Array.from({ length: 9 }, (_, k) => cap(k / 8)),
    GOLD,
    48,
  );
  for (let k = 0; k < 16; k += 1) {
    const a = (Math.PI * k) / 8;
    rib(
      kit.trim,
      (t) => {
        const [r, up] = cap(t);
        return at(r, a, up - 0.05);
      },
      7,
      0.13,
      WHITE,
    );
  }
  kit.trim.turned(
    [x, y],
    z + rim + 7.75,
    [
      [0.01, 0],
      [0.4, 0.05],
      [0.62, 0.25],
      [0.6, 0.5],
    ],
    WHITE,
    14,
  );
};
/** A round reading room under a dome with ribs that cross, and a lantern of gold in its middle. */
export const dome = function* (kit: Kit, r: Room, z: number, c: Dome): Generator<"frame", void> {
  const mid: Point = [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2],
    wall = (r.box[2] - r.box[0]) / 2,
    step = (2 * Math.PI) / r.sides,
    corner = wall / Math.cos(step / 2),
    edge = (a: number): number => {
      const off = ((((a + Math.PI / 2 + step / 2) % step) + step) % step) - step / 2;
      return wall / Math.cos(off);
    };
  cases(kit, mid, wall, z, r.sides, c);
  yield "frame";
  for (let k = 0; k < r.sides; k += 1) {
    const turn = -Math.PI / 2 + step * k,
      p = facet(mid, wall, turn, wall * Math.tan(step / 2)),
      at = p.long / 2,
      inner = pointed(at, 1.12, c.sill, 2.7),
      rim = pointed(at, 1.52, c.sill - 0.3, 3);
    kit.trim.face(p.line, z, rim, [inner], BUFF, 0.16);
    rim.forEach((a, j) => {
      const b = rim[(j + 1) % rim.length],
        spot = ([s, h]: Point, out: number): Spot => [...p.spot(s, out), z + h];
      kit.trim.quad(
        [spot(a, 0), spot(b, 0), spot(b, 0.16), spot(a, 0.16)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        BUFF,
      );
    });
    kit.glass.face(p.line, z, inner, [], GREY(1.08), 0.04);
    for (const s of [-0.03, 0.03])
      kit.trim.beam([...p.spot(at + s, 0.1), z + c.sill], [...p.spot(at + s, 0.1), z + c.sill + 2.9], 0.12, BUFF);
    for (const e of [-1, 1])
      rib(
        kit.trim,
        (t) => {
          const [q, h] = pointed(at + e * 0.56, 0.56, c.sill, 2.5, 4).slice(2)[Math.round(t * 8)];
          return [...p.spot(q, 0.1), z + h];
        },
        8,
        0.1,
        BUFF,
      );
    for (let up = c.sill + 0.7; up < c.sill + 2.6; up += 0.7)
      kit.paint.beam([...p.spot(at - 1.1, 0.07), z + up], [...p.spot(at + 1.1, 0.07), z + up], 0.035, IRON);
  }
  yield "frame";
  kit.trim.sheet(
    Array.from({ length: UP + 1 }, (_, j) =>
      Array.from({ length: ROUND + 1 }, (_, k): Spot => {
        const a = (2 * Math.PI * k) / ROUND - Math.PI / 2,
          u = 1 - (1 - j / UP) ** 1.7,
          far = edge(a) + (c.ring - edge(a)) * u;
        return [mid[0] + far * Math.cos(a), mid[1] + far * Math.sin(a), z + domed(c, edge(a), r.sides, far, a)];
      }),
    ),
    BLUSH,
  );
  yield "frame";
  const along = (from: number, swing: number, parts: number, thick: number): void =>
    rib(
      kit.paint,
      (t) => {
        const u = 1 - (1 - t) ** 1.7,
          a = from + swing * u,
          far = edge(a) + (c.ring - edge(a)) * u;
        return [
          mid[0] + (far - 0.07) * Math.cos(a),
          mid[1] + (far - 0.07) * Math.sin(a),
          z + domed(c, edge(a), r.sides, far, a) - 0.05,
        ];
      },
      parts,
      thick,
      SLATE,
    );
  for (let k = 0; k < r.sides; k += 1) {
    const a = -Math.PI / 2 + step * (k + 0.5),
      [x, y] = [mid[0] + (corner - 0.16) * Math.cos(a), mid[1] + (corner - 0.16) * Math.sin(a)],
      p = facet(mid, wall - 0.03, a - step / 2, wall * Math.tan(step / 2));
    along(a, 0, 14, 0.2);
    for (const e of [-1, 1]) along(a, e * step * 2.5, 18, 0.17);
    rib(
      kit.paint,
      (t) => {
        const u = 2 * t - 1;
        return [...p.spot(p.long * t, 0.02), z + c.spring + (c.side - c.spring) * lancet(u) - 0.04];
      },
      12,
      0.17,
      SLATE,
    );
    kit.paint.turned(
      [x, y],
      z + c.sill - 0.4,
      [
        [0.1, 0],
        [0.1, c.spring - c.sill + 0.1],
        [0.24, c.spring - c.sill + 0.45],
      ],
      SLATE,
      8,
    );
    kit.trim.turned(
      [x, y],
      z + c.sill - 1.15,
      [
        [0.02, 0],
        [0.16, 0.2],
        [0.27, 0.6],
        [0.2, 0.78],
      ],
      BUFF,
      9,
    );
  }
  yield "frame";
  lantern(kit, mid, z, c);
};
