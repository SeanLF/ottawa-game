import { hash } from "../green/chance.ts";
import { UNIT, WORDS } from "../far/pieces.ts";

/** What follows from a house and its driveway by rule, because no map tells it: the parked car, the shrubs at the front wall, a tree before and behind the house (the City lists only its own), the seats and flower boxes of Solarpunk. */
export interface Home {
  x: number;
  y: number;
  long: number;
  wide: number;
  turn: number;
  seed: number;
}
export interface Drive {
  x: number;
  y: number;
  ux: number;
  uy: number;
  long: number;
  wide: number;
}
export interface Car {
  x: number;
  y: number;
  face: number;
  seed: number;
}
interface Bush {
  kind: "shrub" | "lilac" | "mound" | "bloom" | "cedar" | "plume";
  x: number;
  y: number;
  high: number;
  wide: number;
  deep?: number;
  turn?: number;
  only?: "solarpunk" | "today";
}
interface Seat {
  name: string;
  x: number;
  y: number;
  face: number;
  seed: number;
}
interface Sapling {
  name: string;
  x: number;
  y: number;
  high: number;
  wide: number;
  dream: boolean;
}
export interface Garden {
  cars: Car[];
  bushes: Bush[];
  seats: Seat[];
  trees: Sapling[];
}
/** A street, path or driveway: from end to end, and half its width. */
export interface Way {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  half: number;
}
export interface Lots {
  homes: Home[];
  drives: Drive[];
  ways: Way[];
}
interface Rows {
  x: number;
  y: number;
  table: Uint16Array;
  houses: number;
  lines: Uint16Array;
  streets: number;
}
const HOME = 1,
  ROW = 4,
  ROAD = 0,
  WATER = 3,
  CLEAR = 1.1,
  LENGTH = 5,
  STEP = 2.7,
  CELL = 128;
/** Homes and driveways of a piece whose middle lies in one cell. Only lines after the streets can be driveways. */
export const lotsOf = (
  { x: ox, y: oy, table: t, houses, lines, streets }: Rows,
  i: number,
  j: number,
  road = ROAD,
): Lots => {
  const homes: Home[] = [],
    drives: Drive[] = [],
    ways: Way[] = [],
    x0 = i * CELL,
    y0 = j * CELL,
    here = (x: number, y: number, more: number): boolean =>
      x >= x0 - more && y >= y0 - more && x < x0 + CELL + more && y < y0 + CELL + more;
  for (let k = 0; k < houses; k += 1) {
    const o = k * WORDS,
      x = ox + t[o] / UNIT,
      y = oy + t[o + 1] / UNIT,
      kind = (t[o + 8] >> 8) & 15;
    if ((kind === HOME || kind === ROW) && t[o + 4] < 100 && here(x, y, 0))
      homes.push({
        x,
        y,
        long: t[o + 2] / 100,
        wide: t[o + 3] / 100,
        turn: ((t[o + 8] & 255) * Math.PI) / 256,
        seed: hash(x, y),
      });
  }
  for (let k = streets; k < lines.length / 6; k += 1) {
    const o = k * 6,
      wide = lines[o + 4] / 20;
    if (lines[o + 5] !== road || wide < 2.4 || wide > 6.6) continue;
    const ax = ox + lines[o] / UNIT,
      ay = oy + lines[o + 1] / UNIT,
      bx = ox + lines[o + 2] / UNIT,
      by = oy + lines[o + 3] / UNIT,
      long = Math.hypot(bx - ax, by - ay);
    if (long < LENGTH || !here((ax + bx) / 2, (ay + by) / 2, 40)) continue;
    drives.push(
      { x: ax, y: ay, ux: (bx - ax) / long, uy: (by - ay) / long, long, wide },
      { x: bx, y: by, ux: (ax - bx) / long, uy: (ay - by) / long, long, wide },
    );
  }
  for (let o = 0; o < lines.length; o += 6) {
    if (lines[o + 5] === WATER) continue;
    const ax = ox + lines[o] / UNIT,
      ay = oy + lines[o + 1] / UNIT,
      bx = ox + lines[o + 2] / UNIT,
      by = oy + lines[o + 3] / UNIT,
      half = lines[o + 4] / 40,
      more = half + 4;
    if (
      Math.max(ax, bx) > x0 - more &&
      Math.min(ax, bx) < x0 + CELL + more &&
      Math.max(ay, by) > y0 - more &&
      Math.min(ay, by) < y0 + CELL + more
    )
      ways.push({ ax, ay, bx, by, half });
  }
  return { homes, drives, ways };
};
/** How far a point lies outside the walls; below zero it is inside. */
export const outside = ({ x, y, long, wide, turn }: Home, px: number, py: number): number => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    dx = Math.abs((px - x) * c + (py - y) * s) - long / 2,
    dy = Math.abs((py - y) * c - (px - x) * s) - wide / 2;
  return Math.max(dx, dy) < 0 ? Math.max(dx, dy) : Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
};
/** Whether something with this room fits beside every street, path and driveway. */
export const beside = (ways: readonly Way[], x: number, y: number, room: number): boolean =>
  ways.every(({ ax, ay, bx, by, half }) => {
    const dx = bx - ax,
      dy = by - ay,
      u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * u, y - ay - dy * u) > half + room;
  });
/** The driveway that ends at this house, seen from the house. */
export const driveOf = (home: Home, drives: readonly Drive[]): Drive | null => {
  let best: Drive | null = null,
    least = 2.6;
  for (const d of drives) {
    const far = Math.abs(outside(home, d.x, d.y));
    if (far < least && outside(home, d.x + d.ux * d.long, d.y + d.uy * d.long) > 4) [best, least] = [d, far];
  }
  return best;
};
/** The wall that looks along a direction: its middle, the way out, the way along it, and half its length. */
const front = ({ x, y, long, wide, turn }: Home, ux: number, uy: number) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    a = ux * c + uy * s,
    b = uy * c - ux * s,
    end = Math.abs(a) > Math.abs(b),
    nx = end ? Math.sign(a) * c : -Math.sign(b) * s,
    ny = end ? Math.sign(a) * s : Math.sign(b) * c,
    out = (end ? long : wide) / 2;
  return { x: x + nx * out, y: y + ny * out, nx, ny, tx: -ny, ty: nx, half: (end ? wide : long) / 2 };
};
const grown = (luck: number): [name: string, slim: number] =>
  luck < 0.38
    ? ["maple", 0.72]
    : luck < 0.55
      ? ["bloom", 0.85]
      : luck < 0.7
        ? ["birch", 0.55]
        : luck < 0.86
          ? ["spruce", 0.5]
          : ["linden", 0.66];
export const gardenOf = ({ homes, drives, ways }: Lots, clear: (x: number, y: number) => boolean): Garden => {
  const out: Garden = { cars: [], bushes: [], seats: [], trees: [] };
  for (const home of homes) {
    const drive = driveOf(home, drives),
      lot = (n: number): number => hash(home.seed * 911 + n * 7.31, home.seed * 377 + n * 1.7);
    if (!drive) continue;
    const { ux, uy, wide } = drive,
      inside = Math.max(0, -outside(home, drive.x, drive.y)),
      places = wide > 4.6 ? [-wide / 4, wide / 4] : [0],
      wall = front(home, ux, uy),
      along = (drive.x - wall.x) * wall.tx + (drive.y - wall.y) * wall.ty;
    places.forEach((side, k) => {
      if (lot(k) > (k ? 0.34 : 0.72) || drive.long - inside < CLEAR + LENGTH) return;
      const far = inside + CLEAR + LENGTH / 2 + lot(k + 9) * Math.min(1.2, drive.long - inside - CLEAR - LENGTH);
      out.cars.push({
        x: drive.x + ux * far - uy * side,
        y: drive.y + uy * far + ux * side,
        face: Math.atan2(uy, ux) + (lot(k + 4) < 0.7 ? Math.PI : 0) + (lot(k + 5) - 0.5) * 0.05,
        seed: Math.floor(lot(k + 2) * 9973),
      });
    });
    for (let q = -Math.floor((wall.half - 0.7) / STEP); q <= (wall.half - 0.7) / STEP; q += 1) {
      const u = q * STEP + (lot(q + 40) - 0.5) * 0.7,
        x = wall.x + wall.tx * u + wall.nx * 0.95,
        y = wall.y + wall.ty * u + wall.ny * 0.95,
        luck = lot(q + 60);
      if (Math.abs(u - along) < wide / 2 + 0.9 || Math.abs(u) < 0.9 || !clear(x, y)) continue;
      const high = 0.55 + 0.75 * lot(q + 80);
      if (luck < 0.66)
        out.bushes.push({
          kind: luck < 0.4 ? "shrub" : luck < 0.56 ? "mound" : "lilac",
          x,
          y,
          high,
          wide: high * (1.1 + 0.4 * lot(q + 20)),
        });
      else out.bushes.push({ kind: "bloom", x, y, high: high * 0.9, wide: high * 1.4, only: "solarpunk" });
    }
    const lawn = along > 0 ? -1 : 1,
      mid = lawn * Math.min(wall.half * 0.55, 4),
      at = (off: number, deep: number): [number, number] => [
        wall.x + wall.tx * (mid + off) + wall.nx * deep,
        wall.y + wall.ty * (mid + off) + wall.ny * deep,
      ],
      face = Math.atan2(wall.ny, wall.nx),
      seat = (name: string, off: number, deep: number, n: number): void => {
        const [x, y] = at(off, deep);
        if (clear(x, y)) out.seats.push({ name, x, y, face, seed: Math.floor(lot(n) * 9973) });
      };
    if (lot(11) < 0.55) seat("muskoka", 0, 3.1, 12);
    else if (lot(11) < 0.75) seat("table_long", 0, 3.6, 13);
    if (lot(14) < 0.7) seat("planter_way", 2.4 * lawn, 2.2, 15);
    const plant = (px: number, py: number, high: number, n: number, dream: boolean): boolean => {
      const [called, slim] = dream ? (["bloom", 0.9] as const) : grown(lot(n));
      if (!clear(px, py) || !beside(ways, px, py, 1.3)) return false;
      out.trees.push({ name: called, x: px, y: py, high, wide: Math.max(2.4, high * slim), dream });
      return true;
    };
    const [x, y] = at(0.6 * lawn, Math.min(6.2, Math.max(3.4, drive.long - inside - 2.2))),
      deep =
        (Math.abs(wall.x - home.x) * Math.abs(wall.nx) + Math.abs(wall.y - home.y) * Math.abs(wall.ny)) * 2 +
        4 +
        5 * lot(20),
      aside = (lot(21) - 0.5) * 2 * wall.half;
    if (!(lot(16) < 0.5 && plant(x, y, 4.4 + 4.2 * lot(17), 18, false)) && lot(19) < 0.7)
      plant(x, y, 3.6 + 1.8 * lot(17), 18, true);
    if (lot(22) < 0.62)
      plant(
        wall.x - wall.nx * deep + wall.tx * aside,
        wall.y - wall.ny * deep + wall.ty * aside,
        5.5 + 6 * lot(23),
        24,
        false,
      );
  }
  return out;
};
