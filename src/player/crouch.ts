import { z } from "zod";
import raw from "./crouch.json" with { type: "json" };

const size = z.number().positive(), part = z.number().min(0).max(1);
export const crouch = z.strictObject({
  /** How high his eyes are when he is down, in metres, and which part of that way the camera behind him goes too. */ eyes: size, behind: part,
  /** The room over the ground that he needs down and on his feet. */ head: size, stands: size,
  /** In m/s, and the seconds it takes to go down and to get up. */ pace: size, down: size, up: size,
  /** From how fast a run he slides, how fast at most, how long, and how fast he still is at its end. `sinks`: his eyes are so much lower then. Slower than `stops` of what he should do he has met something. */
  slide: z.strictObject({ from: size, most: size, lasts: size, ends: size, sinks: size, stops: part }),
  /** What is left when he is down: of the distance from which others notice him, of how far his hand strays, and of the height of his body. */ seen: part, hand: part, body: part,
  /** From which speed he cannot be louder; what is left of that when he is down; how loud a slide is; and how loud his own steps are to him. */ loud: z.strictObject({ fast: size, down: part, slides: part, steps: part }),
}).parse(raw);

/** `much` is how far down he is, 0 to 1. `slide`: since when he slides, which way, and how fast he came. `runs`: he had the run button down already, so that only a new press gets him up. */
export interface Crouch { down: boolean; much: number; slide: { t: number; way: number; from: number } | null; runs: boolean }
/** `may`: he is on his own feet, on the ground. `roomy`: he can stand here without his head in something. */
export interface Facts { may: boolean; roomy: boolean; runs: boolean }
export const UPRIGHT: Crouch = { down: false, much: 0, slide: null, runs: false };
/** The button. Out of a run he slides; under something low he stays down. */
export const tapped = (c: Crouch, { may, roomy }: Facts, { vx, vy }: { vx: number; vy: number }): Crouch => {
  if (c.down) return roomy ? { ...c, down: false, slide: null } : c;
  if (!may) return c;
  const speed = Math.hypot(vx, vy), { from, most } = crouch.slide;
  return { ...c, down: true, runs: true, slide: speed >= from ? { t: 0, way: Math.atan2(vy, vx), from: Math.min(most, speed) } : null };
};
/** The next moment. A new press of the run button gets him up, and so does everything that he cannot do down there. */
export const next = (c: Crouch, { may, roomy, runs }: Facts, dt: number): Crouch => {
  const slide = c.slide && c.slide.t + dt < crouch.slide.lasts ? { ...c.slide, t: c.slide.t + dt } : null, down = c.down && may && !(runs && !c.runs && !slide && roomy);
  return { down, much: down ? Math.min(1, c.much + dt / crouch.down) : Math.max(0, c.much - dt / crouch.up), slide: down ? slide : null, runs };
};
/** How fast the slide still is: it keeps most of its speed at first and is braked more and more. */
export const slid = ({ t, from }: NonNullable<Crouch["slide"]>): number => { const k = Math.min(1, t / crouch.slide.lasts); return from + (crouch.slide.ends - from) * k * k; };
const eased = (t: number): number => t * t * (3 - 2 * t);
/** How much lower his eyes are than on his feet, which are `tall` metres up. */
export const dip = ({ much }: Crouch, slides: number, tall: number): number => eased(much) * (tall - crouch.eyes) + slides * crouch.slide.sinks;
/** 0 when nobody hears him, 1 at a run. */
export const loudness = ({ much, slide }: Pick<Crouch, "much" | "slide">, speed: number): number => (slide ? crouch.loud.slides : Math.min(1, speed / crouch.loud.fast) * (1 + (crouch.loud.down - 1) * much));

/** What others may know about him. `down`: he crouches or slides. `loud`: 0 is silent, 1 a run. The rest are shares of what holds for him on his feet: `seen` of the distance from which he is noticed, `hand` of how far a shot of his strays, `high` of how high his body is. */
export interface Hidden { down: boolean; much: number; slides: number; loud: number; seen: number; hand: number; high: number }
const now: Hidden = { down: false, much: 0, slides: 0, loud: 0, seen: 1, hand: 1, high: 1 };
/** Written by the player once a frame. */
export const settles = (c: Crouch, speed: number, dt: number): void => {
  const much = eased(c.much), less = (to: number): number => 1 + (to - 1) * much;
  Object.assign(now, { down: c.down, much, slides: now.slides + ((c.slide ? 1 : 0) - now.slides) * (1 - Math.exp(-(c.slide ? 16 : 7) * dt)), loud: loudness(c, speed), seen: less(crouch.seen), hand: less(crouch.hand), high: less(crouch.body) });
};
/** Whether he crouches, and how loud he is. For whoever looks for him, listens to him or shoots at him. */
export const crouched = (): Readonly<Hidden> => now;
