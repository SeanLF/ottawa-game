import { z } from "zod";
import raw from "./crouch.json" with { type: "json" };

const size = z.number().positive(),
  part = z.number().min(0).max(1);
export const crouch = z
  .strictObject({
    eyes: size,
    behind: part,
    head: size,
    stands: size,
    pace: size,
    down: size,
    up: size,
    leaves: part,
    slide: z.strictObject({ from: size, most: size, lasts: size, ends: size, sinks: size, stops: part }),
    seen: part,
    hand: part,
    body: part,
    hit: part,
    loud: z.strictObject({ fast: size, down: part, slides: part, steps: part }),
    flat: z.strictObject({
      after: size,
      eyes: size,
      pace: size,
      down: size,
      up: size,
      steepest: size,
      seen: part,
      hand: part,
      body: part,
      hit: part,
      loud: part,
    }),
  })
  .parse(raw);

export interface Crouch {
  down: boolean;
  flat: boolean;
  much: number;
  lies: number;
  press: { t: number; up: boolean } | null;
  slide: { t: number; way: number; from: number } | null;
  runs: boolean;
}
export interface Facts {
  may: boolean;
  room: number;
  lies: boolean;
  runs: boolean;
  holds: boolean;
}
export const UPRIGHT: Crouch = { down: false, flat: false, much: 0, lies: 0, press: null, slide: null, runs: false };
export const rises = (c: Crouch, { room }: Pick<Facts, "room">): Crouch =>
  room >= crouch.stands
    ? { ...c, down: false, flat: false, slide: null, press: null }
    : room >= crouch.head
      ? { ...c, flat: false, press: null }
      : { ...c, press: null };
export const tapped = (c: Crouch, { may, room }: Facts, { vx, vy }: { vx: number; vy: number }): Crouch => {
  if (c.flat) return room >= crouch.head ? { ...c, flat: false, press: null } : c;
  if (c.down) return { ...c, press: { t: 0, up: true } };
  if (!may) return c;
  const speed = Math.hypot(vx, vy),
    { from, most } = crouch.slide;
  return {
    ...c,
    down: true,
    runs: true,
    press: { t: 0, up: false },
    slide: speed >= from ? { t: 0, way: Math.atan2(vy, vx), from: Math.min(most, speed) } : null,
  };
};
const toward = (now: number, on: boolean, { down, up }: { down: number; up: number }, dt: number): number =>
  on ? Math.min(1, now + dt / down) : Math.max(0, now - dt / up);
const FOLLOWS = 0.6;
export const next = (was: Crouch, facts: Facts, dt: number): Crouch => {
  const { may, lies, runs, holds } = facts,
    press = was.press && { ...was.press, t: was.press.t + dt },
    waits = press !== null && holds && (was.slide !== null || press.t < crouch.flat.after),
    up = press !== null && !holds && press.up,
    long = press !== null && holds && !waits,
    c: Crouch = {
      ...(up || (was.down && runs && !was.runs && !was.slide) ? rises(was, facts) : was),
      press: waits ? press : null,
    };
  const slide = c.slide && c.slide.t + dt < crouch.slide.lasts ? { ...c.slide, t: c.slide.t + dt } : null,
    down = c.down && may,
    flat = down && lies && (c.flat || long);
  return {
    down,
    flat,
    much: toward(c.much, down || c.lies > 1 - FOLLOWS, crouch, dt),
    lies: toward(c.lies, flat && c.much >= FOLLOWS, crouch.flat, dt),
    press: down ? c.press : null,
    slide: down ? slide : null,
    runs,
  };
};
export const slid = ({ t, from }: NonNullable<Crouch["slide"]>): number => {
  const k = Math.min(1, t / crouch.slide.lasts);
  return from + (crouch.slide.ends - from) * k * k;
};
const eased = (t: number): number => t * t * (3 - 2 * t);
export const dip = ({ much, lies }: Pick<Crouch, "much" | "lies">, slides: number, tall: number): number =>
  eased(much) * (tall - crouch.eyes) + eased(lies) * (crouch.eyes - crouch.flat.eyes) + slides * crouch.slide.sinks;
const LONG = [-1.2, 0.6] as const,
  WIDE = 0.3;
export const slopes = (
  ground: (x: number, y: number) => number,
  x: number,
  y: number,
  face: number,
): { ahead: number; aside: number } => {
  const c = Math.cos(face),
    s = Math.sin(face),
    at = (along: number, left: number): number => ground(x + c * along - s * left, y + s * along + c * left),
    [feet, head] = LONG;
  return { ahead: (at(head, 0) - at(feet, 0)) / (head - feet), aside: (at(0, WIDE) - at(0, -WIDE)) / (2 * WIDE) };
};
export const lying = ({ ahead, aside }: { ahead: number; aside: number }): boolean =>
  Math.hypot(ahead, aside) <= crouch.flat.steepest;
const least = (much: number, lies: number, low: number, flat: number): number => {
  const down = 1 + (low - 1) * much;
  return down + (flat - down) * lies;
};
export const loudness = ({ much, lies, slide }: Pick<Crouch, "much" | "lies" | "slide">, speed: number): number =>
  slide
    ? crouch.loud.slides
    : Math.min(1, speed / crouch.loud.fast) * least(much, lies, crouch.loud.down, crouch.flat.loud);

export interface Hidden {
  down: boolean;
  flat: boolean;
  much: number;
  lies: number;
  slides: number;
  loud: number;
  seen: number;
  hand: number;
  high: number;
  hit: number;
  leafy: boolean;
}
const now: Hidden = {
  down: false,
  flat: false,
  much: 0,
  lies: 0,
  slides: 0,
  loud: 0,
  seen: 1,
  hand: 1,
  high: 1,
  hit: 1,
  leafy: false,
};
let leaves = false;
export const screened = (within: boolean): void => {
  leaves = within;
};
export const settles = (c: Crouch, speed: number, dt: number): void => {
  const much = eased(c.much),
    lies = eased(c.lies),
    { flat } = crouch,
    less = (low: number, down: number): number => least(much, lies, low, down);
  Object.assign(now, {
    down: c.down,
    flat: c.flat,
    much,
    lies,
    slides: now.slides + ((c.slide ? 1 : 0) - now.slides) * (1 - Math.exp(-(c.slide ? 16 : 7) * dt)),
    loud: loudness(c, speed),
    seen: less(crouch.seen, flat.seen) * (leaves ? 1 - (1 - crouch.leaves) * Math.max(much, lies) : 1),
    leafy: leaves && Math.max(much, lies) > 0.5,
    hand: less(crouch.hand, flat.hand),
    high: less(crouch.body, flat.body),
    hit: less(crouch.hit, flat.hit),
  });
};
export const crouched = (): Readonly<Hidden> => now;
