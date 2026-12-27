import { z } from "zod";
import raw from "./ram.json" with { type: "json" };

const amount = z.number().positive(),
  row = z.strictObject({ safe: amount, each: amount });
/** What happens when he drives into somebody or something, and what it does to the ride: a hundred is a wreck. */
export const ram = z
  .strictObject({
    swift: amount,
    reach: amount,
    leap: amount,
    shove: amount,
    stands: amount,
    bullet: amount,
    body: amount,
    smokes: amount,
    struck: z.strictObject({
      least: amount,
      nose: amount,
      body: amount,
      graze: amount,
      carries: amount,
      aside: amount,
      up: z.strictObject({ from: amount, each: amount, most: amount }),
    }),
    /** Something heavy that rolls into somebody: it hurts no more than a car of that speed, pushes him like that many kilograms, and he leaps so far at most. */ rolls:
      z.strictObject({ most: amount, kilos: amount, leaps: amount }),
    worn: z.strictObject({ motor: row, heavy: row, light: row }),
  })
  .parse(raw);
export type Build = keyof typeof ram.worn;
export const WRECK = 100;
export const wears = (build: Build, speed: number): number => {
  const { safe, each } = ram.worn[build];
  return Math.max(0, speed - safe) * each;
};

interface Spot {
  x: number;
  y: number;
}
export interface Body {
  front: number;
  rear: number;
  wide: number;
}
/** How far a point lies ahead of the middle of a body and to its left. */
const from = (at: Spot & { face: number }, p: Spot): [ahead: number, left: number] => {
  const c = Math.cos(at.face),
    s = Math.sin(at.face),
    dx = p.x - at.x,
    dy = p.y - at.y;
  return [dx * c + dy * s, -dx * s + dy * c];
};
/** He stands where the front of it is now, or will be in a moment. */
export const under = (
  at: Spot & { face: number },
  { front, wide }: Body,
  ahead: number,
  p: Spot,
  room = ram.reach,
): boolean => {
  const [a, l] = from(at, p);
  return a > 0 && a < front + room + ahead && Math.abs(l) < wide / 2 + room;
};
/** The jump to the nearer side, clear of it. */
export const leapt = (at: Spot & { face: number }, { wide }: Body, p: Spot): Spot => {
  const [, l] = from(at, p),
    by = (wide / 2 + ram.reach + ram.leap) * (l < 0 ? -1 : 1) - l;
  return { x: p.x - Math.sin(at.face) * by, y: p.y + Math.cos(at.face) * by };
};
