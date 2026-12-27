import type { Course } from "./course.ts";
import rules from "./skate.json" with { type: "json" };

/** Somebody on the ice: metres down the way and to the left of the middle, his speeds along both, how high his blades are over the ice, how fast he rises, and how much longer he lies there after a fall. */
export interface Racer {
  s: number;
  d: number;
  v: number;
  w: number;
  high: number;
  up: number;
  lies: number /** Where he is in a stride, 0 to 1. */;
  beat: number /** How low he crouches, 0 to 1. */;
  low: number;
}
/** What he wants: `side` is 1 to the right. */
export interface Asks {
  go: number;
  brake: number;
  side: number;
  low: boolean;
  hop: boolean;
}
export type Felt = "board" | "falls" | "lands" | null;
const G = 9.81;
export const racer = (s: number, d: number, v = 0): Racer => ({
  s,
  d,
  v,
  w: 0,
  high: 0,
  up: 0,
  lies: 0,
  beat: 0,
  low: 0,
});
const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** One moment on the track, for him and for the others alike. Gravity pulls him down the way and off the banks, a bend carries him outwards as far as his edges do not hold, and a crest that falls away faster than he does lets him fly. */
export const skates = (c: Course, r: Racer, asks: Asks, dt: number): { now: Racer; felt: Felt; hard: number } => {
  const here = c.at(r.s),
    { along, aside } = c.slopes(r.s, r.d),
    air = r.high > 0.03,
    down = r.lies > 0,
    tilt = Math.hypot(1, along),
    low = r.low + (Number(asks.low && !down) - r.low) * (1 - Math.exp(-9 * dt));
  const crosses = down ? 0 : -asks.side * Math.min(rules.crosses[2], rules.crosses[0] + rules.crosses[1] * r.v),
    drag = rules.drag.up + (rules.drag.tucked - rules.drag.up) * low;
  let { v, w } = r,
    a = -drag * v * v,
    out = -v * v * here.bend,
    felt: Felt = null,
    hard = 0;
  if (!air) {
    a -= (G * along) / tilt + (v > 0 ? (down ? rules.slides : rules.glide + c.rough(r.s)) * G : 0);
    if (!down)
      a +=
        asks.go * rules.push * (1 - low * 0.6) * Math.max(0, 1 - v / rules.strides) -
        (v > 0 ? asks.brake * rules.brake : 0);
    out -= (G * aside) / Math.hypot(1, aside);
  }
  const most = air ? rules.crosses[0] : down ? 0 : rules.stands + (rules.holds - rules.stands) * low;
  w += (out + clamp((crosses - w) * rules.bites - out, most)) * dt;
  v = Math.max(0, v + a * dt);
  if (v < 0.02 && asks.go <= 0 && a <= 0) v = 0;
  const s = Math.min(c.long - 1, r.s + (v / (r.high > 0 ? 1 : tilt) / Math.max(0.4, 1 - here.bend * r.d)) * dt),
    edge = c.at(s).half - rules.body;
  let d = r.d + w * dt;
  if (Math.abs(d) > edge) {
    hard = Math.abs(w);
    d = clamp(d, edge);
    v = Math.max(0, v - v * Math.min(0.5, rules.scrapes * hard));
    w *= Math.sign(w) === Math.sign(d) ? -rules.bounce : 1;
    felt = hard > 1 ? "board" : null;
  }
  const was = c.top(r.s, r.d),
    top = c.top(s, d),
    rate = (top - was) / dt,
    hops = asks.hop && r.high <= 0 && !down,
    up = (air ? r.up : hops ? Math.max(r.up, rate) + rules.hop : r.up) - G * dt;
  let high = was + r.high + up * dt - top,
    lies = Math.max(0, r.lies - dt),
    rises = up;
  if (high <= 0 && !hops) {
    const hit = rate - up;
    if (air && hit > 1.5 && felt === null) {
      felt = "lands";
      hard = hit;
    }
    if (air && hit > rules.soft) felt = "falls";
    high = 0;
    rises = rate;
    /** What he fell pushes him on where the ice goes down, and holds him up where it climbs. */
    if (r.high > 0) {
      const { along: lands } = c.slopes(s, d);
      v = Math.max(0, (v + up * lands) / Math.hypot(1, lands));
    }
  } else if (r.high <= 0) v /= tilt;
  if (felt === "board" && hard > rules.knocks) felt = "falls";
  if (felt === "falls" && !down) lies = rules.lies;
  else if (felt === "falls") felt = null;
  return {
    now: {
      s,
      d,
      v,
      w,
      high,
      up: rises,
      lies,
      beat: asks.go > 0 && !low && !air && v < rules.strides ? (r.beat + dt * (0.55 + v * 0.05)) % 1 : r.beat,
      low,
    },
    felt,
    hard,
  };
};
