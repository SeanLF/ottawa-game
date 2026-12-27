import { z } from "zod";
import { type Helm, next, paced, type Run } from "./run.ts";
import raw from "./stunts.json" with { type: "json" };

const much = z.number().positive();
export const stunts = z
  .strictObject({
    why: z.string(),
    loop: z.strictObject({
      after: much,
      turns: much,
      wide: much,
      most: much,
      takes: much,
      keeps: much,
      bleeds: much,
      weighs: much,
      least: much,
      slowest: much,
      over: much.max(1),
      clear: much,
      rises: much,
      tops: much,
      steers: much,
    }),
    rights: z.strictObject({ lasts: much }),
    roll: z.strictObject({ lasts: much, aside: much, taps: much, again: much, least: much }),
    brake: z.strictObject({
      to: much,
      in: much,
      nose: much.max(1.4),
      up: much,
      holds: much,
      drops: much,
      sinks: much,
      back: much,
      again: much,
      from: much,
      least: much,
    }),
  })
  .refine(
    ({ brake: b }) => b.in + b.holds + b.drops < b.again && b.to < b.from,
    "the brake is not over before the next one",
  )
  .parse(raw);
/** `rights`: it rolls upright out of half a loop. */
export type Act = "loop" | "rights" | "roll" | "brake";
/** What the fighter does besides flying. `roll` and `nose` are how it lies in the air on top of its bank and its way, `flaps` how far they are out, `side` 1 to the right. `rests`: seconds until it can brake again, `wants`: the speed that it had before. */
export interface Aero {
  act: Act | null;
  t: number;
  roll: number;
  nose: number;
  flaps: number;
  side: 1 | -1;
  rate: number;
  pulled: number;
  rests: number;
  wants: number | null;
  since: number;
}
const LEVEL: Aero = {
  act: null,
  t: 0,
  roll: 0,
  nose: 0,
  flaps: 0,
  side: 1,
  rate: 0,
  pulled: 0,
  rests: 0,
  wants: null,
  since: 9,
};
/** What he asks for: how hard he pulls, 0 to 1, a roll to the right (1) or the left (-1), and the brake. */
export interface Asks {
  pull: number;
  roll: -1 | 0 | 1;
  brake: boolean;
}
/** Whether it may be there: so far ahead of here along the nose, and so high over what is below here. */
export type Clear = (ahead: number, lift: number) => boolean;
const G = 9.81,
  PULLS = 0.3,
  ROUND = Math.PI * 2,
  TOP = Math.PI,
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)),
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v: number, to: number, step: number): number =>
    v < to ? Math.min(to, v + step) : Math.max(to, v - step),
  smooth = (k: number): number => {
    const c = clamp(k, 0, 1);
    return c * c * (3 - 2 * c);
  };
const looped = (r: Run, h: Helm, pull: number, dt: number): Run => {
  const { loop: l } = stunts,
    a = r.aero ?? LEVEL,
    fast = r.v > l.keeps ? toward(r.v, l.keeps, l.bleeds * dt) : Math.min(l.keeps, paced(r, h, dt)),
    v = Math.max(Math.min(r.v, l.slowest), fast - l.weighs * G * Math.sin(r.pitch) * dt);
  const goal = clamp(v / l.wide, l.turns, l.most) * Math.max(0.6, pull),
    rate = a.rate + (goal - a.rate) * (1 - Math.exp(-l.takes * dt)),
    pitch = r.pitch + rate * dt,
    up = v * Math.sin(pitch);
  return {
    ...r,
    v,
    pitch,
    up,
    bank: r.bank * Math.exp(-6 * dt),
    slip: 0,
    burns: h.hurry && h.ahead > 0,
    face: wrap(r.face - h.side * l.steers * dt),
    lift: Math.max(0, r.lift + up * dt),
    fresh: false,
    aero: { ...a, rate },
  };
};
/** Whether the rest of a loop up to this pitch goes where it may be. */
export const fits = (r: Run, h: Helm, to: number, clear: Clear): boolean => {
  let s = r,
    ahead = 0;
  for (let k = 0; k < 160 && s.pitch < to; k += 1) {
    s = looped(s, { ...h, side: 0 }, 1, 0.1);
    ahead += s.v * Math.cos(s.pitch) * 0.1;
    if (s.lift <= 0 || !clear(ahead, s.lift)) return false;
  }
  return true;
};
/** Seen from the other side: a plane on its back that goes one way is an upright one that goes the other way, rolled by half a turn. */
const turnedOver = (r: Run, a: Aero): Run => ({
  ...r,
  face: wrap(r.face + Math.PI),
  pitch: TOP - r.pitch,
  aero: { ...a, act: "rights", t: 0, roll: a.side * Math.PI, rate: 0, pulled: 0 },
});
/** What lies over the way of a normal flight fades away, and the time runs on. */
const settles = (a: Aero, dt: number): Aero => ({
  ...a,
  flaps: toward(a.flaps, 0, dt / 0.6),
  nose: a.nose * Math.exp(-5 * dt),
  rests: Math.max(0, a.rests - dt),
  since: a.since + dt,
});
const pace = (v: number, a: Aero, h: Helm, dt: number): { v: number; wants: number | null } => {
  if (a.act === "brake" && a.t < stunts.brake.in + stunts.brake.holds) return { v, wants: a.wants };
  if (a.wants === null || h.ahead < 0) return { v, wants: null };
  const back = Math.min(a.wants, v + ((a.wants - stunts.brake.to) / stunts.brake.back) * dt);
  return back >= a.wants ? { v, wants: null } : { v: Math.max(v, back), wants: a.wants };
};
/** The next moment of the fighter. `began` is what starts now, for its sound; `over` says that he looks along the plane and not where he likes. */
export const aerobatic = (
  was: Run,
  h: Helm,
  asks: Asks,
  dt: number,
  clear: Clear,
  may: boolean,
): { run: Run; turned: number; touched: number | null; began: Act | null } => {
  const { loop: l, roll, brake: b, rights } = stunts,
    a0 = settles(was.aero ?? LEVEL, dt),
    pulls = may && asks.pull > PULLS,
    a: Aero = { ...a0, pulled: pulls ? a0.pulled + dt : 0 };
  if (was.down) return { ...next(was, h, dt), began: null };
  if (a.act === "loop") {
    const r = looped({ ...was, aero: a }, h, pulls || was.pitch > TOP ? Math.max(asks.pull, 0.8) : 0, dt),
      at = r.aero ?? a,
      tops = was.pitch < TOP && r.pitch >= TOP;
    const flows = (run: Run, act: Act | null = null): ReturnType<typeof aerobatic> => ({
      run,
      turned: 0,
      touched: run.lift <= 0 && run.up < 0 ? -run.up : null,
      began: act,
    });
    if (r.pitch < Math.PI / 2) return flows(pulls ? r : { ...r, aero: { ...at, act: null, rate: 0, since: 0 } });
    if (r.pitch < TOP + l.over && (!pulls || (tops && !fits(r, h, ROUND, clear))))
      return flows(turnedOver(r, { ...at, side: h.side < 0 ? -1 : 1 }), "rights");
    if (r.pitch < ROUND) {
      const run = r.lift <= 0 ? { ...r, down: true } : r;
      return flows(run);
    }
    const round = { ...r, pitch: r.pitch - ROUND };
    return flows(
      pulls && fits(round, h, TOP, (x, z) => clear(x, z + l.clear))
        ? round
        : { ...round, aero: { ...at, act: null, rate: 0, since: 0 } },
    );
  }
  const t = a.t + dt,
    on =
      a.act === "rights"
        ? { ...h, side: h.side * 0.3, look: was.face, tilt: clamp(was.pitch, 0, 0.3), up: 0 }
        : a.act === "brake"
          ? { ...h, tilt: clamp(h.tilt, -0.2, 0.3), up: 0 }
          : pulls && may
            ? { ...h, tilt: Math.max(h.tilt, 0.9) }
            : h;
  const flown = next(was, on, dt),
    { v, wants } = pace(flown.run.v, a, h, dt),
    base = { ...flown, run: { ...flown.run, v, aero: { ...a, t, wants } }, began: null as Act | null };
  const lies = (more: Partial<Aero>, run: Partial<Run> = {}): typeof base => ({
      ...base,
      run: { ...base.run, ...run, aero: { ...a, t, wants, ...more } },
    }),
    begins = (act: Act, more: Partial<Aero> = {}): typeof base => ({
      ...lies({ act, t: 0, since: 0, ...more }),
      began: act,
    });
  if (a.act === "rights")
    return t >= rights.lasts
      ? lies({ act: null, roll: 0, since: 0 })
      : lies({ roll: a.side * Math.PI * (1 - smooth(t / rights.lasts)) });
  if (a.act === "roll")
    return t >= roll.lasts
      ? lies({ act: null, roll: 0, since: 0 })
      : lies(
          { roll: a.side * ROUND * smooth(t / roll.lasts) },
          { slip: -a.side * roll.aside * Math.sin((Math.PI * t) / roll.lasts) },
        );
  if (a.act === "brake") {
    const stands = b.in + b.holds,
      from = a.wants ?? b.from,
      nose = b.nose * (t < stands ? smooth(t / b.up) : 1 - smooth((t - stands) / b.drops)),
      slows = t < stands;
    if (t >= stands + b.drops) return lies({ act: null, nose: 0, since: 0 });
    return lies(
      { nose, wants: from, flaps: slows ? Math.min(1, a0.flaps + dt / 0.6 + dt / 0.25) : a.flaps },
      slows
        ? {
            burns: false,
            v: Math.max(b.to, was.v - ((from - b.to) / b.in) * dt),
            lift: Math.max(0, base.run.lift - b.sinks * smooth(t / b.up) * dt),
          }
        : {},
    );
  }
  if (!may || base.touched !== null) return base;
  if (asks.brake && a.rests <= 0 && was.v > b.from && was.lift > b.least)
    return begins("brake", { rests: b.again, wants: was.v });
  if (asks.roll && a.since > roll.again && was.lift > roll.least) return begins("roll", { side: asks.roll });
  if (
    a.pulled > l.after &&
    was.v > l.least &&
    was.lift > l.rises &&
    fits({ ...was, aero: a }, h, TOP, (x, z) => clear(x, z + l.clear))
  )
    return begins("loop", { rate: 0 });
  return base;
};
/** Whether his eyes go with the plane now, over the top and round. */
export const over = ({ aero }: Run): boolean => aero?.act === "loop" || aero?.act === "rights";
/** The stick to one side, to the middle and to the same side again soon after. */
export interface Taps {
  on: -1 | 0 | 1;
  last: -1 | 0 | 1;
  at: number;
}
export const tapped = (was: Taps, side: number, t: number): { taps: Taps; roll: -1 | 0 | 1 } => {
  const on = Math.abs(side) > 0.7 ? (side > 0 ? 1 : -1) : Math.abs(side) < 0.35 ? 0 : was.on;
  if (on === was.on) return { taps: was, roll: 0 };
  if (on === 0) return { taps: { ...was, on }, roll: 0 };
  return was.on === 0 && on === was.last && t - was.at < stunts.roll.taps
    ? { taps: { on, last: 0, at: t }, roll: on }
    : { taps: { on, last: on, at: t }, roll: 0 };
};
