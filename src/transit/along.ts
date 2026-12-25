import { type Berth, type Car, placed } from "../seats/aboard.ts";
import type { Aboard, Seat } from "../seats/places.ts";
import type { Section } from "./coach";
import { FLOOR, seatsOf, windowSeat } from "./seats.ts";

/** A bus or a train, as somebody who rides along needs it. */
export interface Carrier {
  id: object;
  /** Brings it to where it is in this frame. It says no when it runs no more. */ goes: (dt: number) => boolean;
  /** One of its parts, as it stands now. */ part: (k: number) => Car;
  /** Writes down whether its doors are open, and its stops. */ tells: (on: Aboard) => void;
  parts: { section: Section; nose: boolean }[];
  /** Where its doors open: 1 to the left of its way, -1 to the right. */ side: 1 | -1;
  /** How high the ground at the door is over its wheels. */ road: number;
  seed: number; load: number;
}
/** What he rides along on: which part of it, and the seat that nobody else gets. */
export const his: { id: object | null; part: number; kept: number; live: boolean } = { id: null, part: 0, kept: -1, live: false };
/** At the end of a frame: whoever did not go along in it has got off. */
export const settled = (): void => { if (!his.live) { his.id = null; his.kept = -1; } his.live = false; };
const STEP = 1.6, BAY = 0.76, NEAR = 3.2;
/** The door nearest to somebody who stands beside it. */
export const doorBy = ({ parts, part, side }: Pick<Carrier, "parts" | "part" | "side">, x: number, y: number): { k: number; door: number } | null => {
  let best: { k: number; door: number } | null = null, least = NEAR;
  parts.forEach(({ section }, k) => {
    const c = part(k);
    for (const d of section.doors) { const far = Math.hypot(c.x + c.dx * d - c.dy * side * STEP - x, c.y + c.dy * d + c.dx * side * STEP - y); if (far < least) { least = far; best = { k, door: d }; } }
  });
  return best;
};
/** A free seat at a window near the door, or when all are taken the place opposite the door, where he stands and looks out. */
export const berthIn = ({ section, nose }: Carrier["parts"][number], { side, road, seed, load }: Pick<Carrier, "side" | "road" | "seed" | "load">, door: number): { berth: Berth; kept: number } => {
  const seats = seatsOf(section, nose), kept = windowSeat(seats, seed, load, door), s = seats[kept];
  return { kept, berth: { x: s ? s.x : -side * BAY, z: s ? s.z : door, stepX: side * STEP, stepZ: door, floor: FLOOR + 0.02, road, turn: s ? 0 : -side } };
};
export const seatOn = (c: Carrier, x: number, y: number): Seat | null => {
  const by = doorBy(c, x, y);
  if (!by) return null;
  const { berth, kept } = berthIn(c.parts[by.k], c, by.door), seat: Seat = { x: 0, y: 0, z: 0, face: 0 };
  const on: Aboard = { goes: (dt) => {
    if (on.gone || !c.goes(dt)) { on.gone = true; return; }
    berth.stepX = c.side * STEP; on.side = c.side;
    his.id = c.id; his.part = by.k; his.kept = kept; his.live = true;
    placed(seat, on, c.part(by.k), berth, dt);
    c.tells(on);
  }, gone: false, says: "Ride along", stands: kept < 0, step: { x: 0, y: 0 }, mid: { x: 0, y: 0 }, side: c.side, floor: 0, road: 0, dx: 1, dy: 0, v: 0, open: true };
  placed(seat, on, c.part(by.k), berth, Infinity);
  c.tells(on);
  seat.on = on;
  return seat;
};
/** "SOMERSET W / KING EDWARD" as one says it. */
export const said = (name: string): string => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Td|H\.s\.)/g, (s) => s.toUpperCase()).replace(/ (Of|Des|De|Du|La|Le|The) /g, (s) => s.toLowerCase()) : name);
