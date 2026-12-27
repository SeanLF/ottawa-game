import { z } from "zod";
import raw from "./crouch.json" with { type: "json" };

const size = z.number().positive(),
  part = z.number().min(0).max(1);
export const crouch = z
  .strictObject({
    /** How high his eyes are when he is down, in metres, and which part of that way the camera behind him goes too. */ eyes: size,
    behind: part,
    /** The room over the ground that he needs down and on his feet. */ head: size,
    stands: size,
    /** In m/s, and the seconds it takes to go down and to get up. */ pace: size,
    down: size,
    up: size,
    /** From how fast a run he slides, how fast at most, how long, and how fast he still is at its end. `sinks`: his eyes are so much lower then. Slower than `stops` of what he should do he has met something. */
    slide: z.strictObject({ from: size, most: size, lasts: size, ends: size, sinks: size, stops: part }),
    /** What is left when he is down: of the distance from which others notice him, of how far his hand strays, of the height of his body, and of the shots that meet him. */ seen: part,
    hand: part,
    body: part,
    hit: part,
    /** From which speed he cannot be louder; what is left of that when he is down; how loud a slide is; and how loud his own steps are to him. */ loud: z.strictObject(
      { fast: size, down: part, slides: part, steps: part },
    ),
    /** On his belly, once he has held the button for `after` seconds. `steepest`: up or down so many metres a metre he cannot lie. The rest as above, in shares of what holds on his feet. */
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

/** `much` is how far down he is, 0 to 1, and `lies` how far from there to flat on the ground, which is what `flat` asks for. `press`: for how long he has held the button since it went down, and whether letting go soon gets him up. `slide`: since when he slides, which way, and how fast he came. `runs`: he had the run button down already, so that only a new press gets him up. */
export interface Crouch {
  down: boolean;
  flat: boolean;
  much: number;
  lies: number;
  press: { t: number; up: boolean } | null;
  slide: { t: number; way: number; from: number } | null;
  runs: boolean;
}
/** `may`: he is on his own feet, on the ground. `room`: how many metres are free over it. `lies`: the ground here is even enough, and he has nothing to do that needs his legs. `holds`: the button is down. */
export interface Facts {
  may: boolean;
  room: number;
  lies: boolean;
  runs: boolean;
  holds: boolean;
}
export const UPRIGHT: Crouch = { down: false, flat: false, much: 0, lies: 0, press: null, slide: null, runs: false };
/** As far up as the room over him lets him. */
export const rises = (c: Crouch, { room }: Pick<Facts, "room">): Crouch =>
  room >= crouch.stands
    ? { ...c, down: false, flat: false, slide: null, press: null }
    : room >= crouch.head
      ? { ...c, flat: false, press: null }
      : { ...c, press: null };
/** The button goes down. Out of a run he slides, and from his belly he comes up to a crouch. When he crouches already it depends on how long he holds it. */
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
/** Part of the way down he begins to lie, and part of the way up he begins to stand. */
const FOLLOWS = 0.6;
/** The next moment. Who holds the button lies down, after the slide if there is one; who lets it go soon gets up if that was its meaning. A new press of the run button gets him up, and so does everything that he cannot do down there. */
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
/** How fast the slide still is: it keeps most of its speed at first and is braked more and more. */
export const slid = ({ t, from }: NonNullable<Crouch["slide"]>): number => {
  const k = Math.min(1, t / crouch.slide.lasts);
  return from + (crouch.slide.ends - from) * k * k;
};
const eased = (t: number): number => t * t * (3 - 2 * t);
/** How much lower his eyes are than on his feet, which are `tall` metres up. */
export const dip = ({ much, lies }: Pick<Crouch, "much" | "lies">, slides: number, tall: number): number =>
  eased(much) * (tall - crouch.eyes) + eased(lies) * (crouch.eyes - crouch.flat.eyes) + slides * crouch.slide.sinks;
/** Where his body lies along the way he faces, from his feet to his head and as wide as he is, from the point that the game moves, in metres. */
const LONG = [-1.2, 0.6] as const,
  WIDE = 0.3;
/** How the ground rises under somebody who lies there, in metres a metre: the way he faces, and to his left. */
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
/** What is left of something that is 1 on his feet, `low` when he crouches and `flat` when he lies. */
const least = (much: number, lies: number, low: number, flat: number): number => {
  const down = 1 + (low - 1) * much;
  return down + (flat - down) * lies;
};
/** 0 when nobody hears him, 1 at a run. */
export const loudness = ({ much, lies, slide }: Pick<Crouch, "much" | "lies" | "slide">, speed: number): number =>
  slide
    ? crouch.loud.slides
    : Math.min(1, speed / crouch.loud.fast) * least(much, lies, crouch.loud.down, crouch.flat.loud);

/** What others may know about him. `down`: he crouches, slides or lies, `flat`: he lies on his belly, and `lies` how far he is on the way to it. `loud`: 0 is silent, 1 a run. The rest are shares of what holds for him on his feet: `seen` of the distance from which he is noticed, `hand` of how far a shot of his strays, `high` of how high his body is, `hit` of the shots that would meet him. */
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
};
/** Written by the player once a frame. */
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
    seen: less(crouch.seen, flat.seen),
    hand: less(crouch.hand, flat.hand),
    high: less(crouch.body, flat.body),
    hit: less(crouch.hit, flat.hit),
  });
};
/** Whether he crouches or lies, and how loud he is. For whoever looks for him, listens to him or shoots at him. */
export const crouched = (): Readonly<Hidden> => now;
