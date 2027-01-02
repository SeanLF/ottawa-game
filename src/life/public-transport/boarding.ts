import type { Aboard, Seat } from "../../place/street/sitting/seat-registry.ts";
import { type Berth, type Car, placed } from "../../place/street/sitting/vehicle-seating.ts";
import { type BusOffer, busTake, helmed } from "./bus-takeover.ts";
import type { Section } from "./coach.ts";
import { FLOOR, seatsOf, windowSeat } from "./seats.ts";

export interface Carrier {
  id: object;
  helm?: {
    allows: () => boolean;
    takes: () => boolean;
    says: string;
    rings: () => void;
    berth: Pick<Berth, "x" | "z" | "floor" | "turn">;
  };
  gives?: {
    balks: () => boolean;
    brakes: () => void;
    now: () => (BusOffer & { z: number }) | null;
  };
  what: "bus" | "train";
  goes: (dt: number) => boolean;
  part: (k: number) => Car;
  tells: (on: Aboard) => void;
  parts: { section: Section; nose: boolean }[];
  side: 1 | -1;
  road: number;
  seed: number;
  load: number;
  holds?: () => void;
}
export const his: { id: object | null; part: number; kept: number; live: boolean } = {
  id: null,
  part: 0,
  kept: -1,
  live: false,
};
export const settled = (): void => {
  if (!his.live) {
    his.id = null;
    his.kept = -1;
  }
  his.live = false;
};
export const OFFERS = 10,
  HEARD = 0.5;
const STEP = 1.6,
  BAY = 0.76,
  NEXT = 0.9,
  AWAY = 8,
  ENDS = 3;
export const besides = (
  { x, y, dx, dy, front, rear }: { x: number; y: number; dx: number; dy: number; front: number; rear: number },
  side: number,
  px: number,
  py: number,
  away = AWAY,
): boolean => {
  const along = (px - x) * dx + (py - y) * dy,
    off = ((py - y) * dx - (px - x) * dy) * side;
  return off > NEXT && off < away && along > rear - ENDS && along < front + ENDS;
};
const doorBy = (
  { parts, part, side }: Pick<Carrier, "parts" | "part" | "side">,
  x: number,
  y: number,
): { k: number; door: number } | null => {
  let best: { k: number; door: number } | null = null,
    least = Infinity;
  parts.forEach(({ section }, k) => {
    const c = part(k);
    if (!besides({ ...c, front: section.front, rear: section.rear }, side, x, y)) return;
    for (const d of section.doors) {
      const far = Math.hypot(c.x + c.dx * d - c.dy * side * STEP - x, c.y + c.dy * d + c.dx * side * STEP - y);
      if (far < least) {
        least = far;
        best = { k, door: d };
      }
    }
  });
  return best;
};
export const berthIn = (
  { section, nose }: Carrier["parts"][number],
  { side, road, seed, load }: Pick<Carrier, "side" | "road" | "seed" | "load">,
  door: number,
): { berth: Berth; kept: number } => {
  const seats = seatsOf(section, nose),
    kept = windowSeat(seats, seed, load, door),
    s = seats[kept];
  return {
    kept,
    berth: {
      x: s ? s.x : -side * BAY,
      z: s ? s.z : door,
      stepX: side * STEP,
      stepZ: door,
      floor: FLOOR + 0.02,
      road,
      turn: s ? 0 : -side,
    },
  };
};
export const seatOn = (c: Carrier, x: number, y: number): Seat | null => {
  const by = doorBy(c, x, y);
  if (!by) return null;
  let wants = false;
  const { berth, kept } = berthIn(c.parts[by.k], c, by.door),
    seat: Seat = { x: 0, y: 0, z: 0, face: 0 };
  const on: Aboard = {
    goes: (dt) => {
      if (on.gone || !c.goes(dt)) {
        on.gone = true;
        return;
      }
      const got = wants ? c.gives?.now() : null;
      if (got) {
        on.land = () => got;
        on.gone = true;
        helmed.asks = got;
        return;
      }
      berth.stepX = c.side * STEP;
      on.side = c.side;
      his.id = c.id;
      his.part = by.k;
      his.kept = on.wish === undefined ? kept : -1;
      his.live = true;
      placed(
        seat,
        on,
        c.part(by.k),
        on.wish === undefined || !c.helm ? berth : { ...berth, ...c.helm.berth },
        on.align ? Infinity : dt,
      );
      c.tells(on);
    },
    gone: false,
    says: "Ride along",
    what: c.what,
    stands: kept < 0,
    step: { x: 0, y: 0 },
    mid: { x: 0, y: 0 },
    side: c.side,
    floor: 0,
    road: 0,
    dx: 1,
    dy: 0,
    v: 0,
    open: true,
    holds: c.holds,
  };
  const helm = by.k === 0 && c.helm;
  if (helm && helm.allows())
    on.takes = {
      direct: true,
      says: helm.says,
      go: () => {
        if (!helm.takes()) return;
        on.takes = undefined;
        on.wish = 0;
        on.align = true;
        on.rings = helm.rings;
        on.stands = true;
      },
    };
  if (c.gives)
    on.takes = {
      says: busTake.inside,
      go: () => {
        if (c.gives?.balks()) return;
        wants = true;
        on.takes = undefined;
        c.gives?.brakes();
      },
    };
  placed(seat, on, c.part(by.k), berth, Infinity);
  c.tells(on);
  return seat;
};
export const said = (name: string): string =>
  name === name.toUpperCase()
    ? name
        .toLowerCase()
        .replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
        .replace(/\b(Td|H\.s\.)/g, (s) => s.toUpperCase())
        .replace(/ (Of|Des|De|Du|La|Le|The) /g, (s) => s.toLowerCase())
    : name;
