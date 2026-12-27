import { wrap } from "./gaze.ts";

export interface Shy {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
}
export const yields = ({ x, y }: { x: number; y: number }, by: Shy): [dx: number, dy: number] => {
  const side = (x - by.x) * by.dy - (y - by.y) * by.dx,
    away = side < 0 ? -1 : 1;
  return [by.dy * away, -by.dx * away];
};
const ASIDE = 3,
  WAITS_FROM = 2.2,
  WAITS_TO = 4.2;
/** Where he goes who wants to go (gx, gy) and hears a bell or a gong behind him: aside first of all. */
export const clears = (gx: number, gy: number, at: { x: number; y: number }, by: Shy): [dx: number, dy: number] => {
  const [ax, ay] = yields(at, by);
  return [gx + ax * ASIDE, gy + ay * ASIDE];
};
/** At which share of his pace somebody goes whose companion is `lag` metres away: he waits for whoever is held up. */
export const tarries = (lag: number): number => Math.max(0, Math.min(1, (WAITS_TO - lag) / (WAITS_TO - WAITS_FROM)));
export interface Spot {
  x: number;
  y: number;
  face: number;
}
/** The other place of somebody, when there is no room at his own: close behind the one he goes with, or still before him if he belongs there. */
export const narrower = (side: number, back: number): [side: number, back: number] => [
  side * 0.15,
  back < -1 ? back : Math.abs(back) + 0.8,
];
const CATCH = 5,
  SPINS = 3.4,
  /** How fast he may be shifted to the side he does not face. */ SIDLES = 0.4;
export const beside = ({ x, y, face }: Spot, side: number, back: number): [x: number, y: number] => [
  x + Math.sin(face) * side - Math.cos(face) * back,
  y - Math.cos(face) * side - Math.sin(face) * back,
];
export const keepUp = (
  me: Spot,
  lead: Spot & { pace: number },
  side: number,
  back: number,
  dt: number,
  free: (x: number, y: number) => boolean,
): Spot => {
  const ahead = lead.pace / CATCH,
    [wx, wy] = beside(lead, side, back - ahead),
    [gx, gy] = free(wx, wy) ? [wx, wy] : beside(lead, side * 0.15, Math.abs(back) + 0.8 - ahead),
    dx = gx - me.x,
    dy = gy - me.y,
    far = Math.hypot(dx, dy),
    share = Math.min(1, dt * CATCH),
    turned = far > 0.6 ? Math.atan2(dy, dx) : lead.face,
    left = Math.atan2(Math.sin(turned - me.face), Math.cos(turned - me.face)),
    most = Math.min(1, (4 * dt) / Math.max(1e-6, far * share)),
    c = Math.cos(me.face),
    s = Math.sin(me.face),
    on = (dx * c + dy * s) * share * most,
    by = Math.max(-SIDLES * dt, Math.min(SIDLES * dt, (dy * c - dx * s) * share * most));
  return {
    x: me.x + c * on - s * by,
    y: me.y + s * on + c * by,
    face: me.face + Math.max(-SPINS * dt, Math.min(SPINS * dt, left * Math.min(1, dt * 6))),
  };
};

/** What somebody remembers who walks beside another: which way the two are going, whether the sides have changed since the other turned back, whether he goes behind for now, and whether he stands. */
export interface Keeps {
  course: number;
  over: 1 | -1;
  tucked: boolean;
  chose: number;
  wrong: number;
  rests: boolean;
  since: number;
  still: number /** How far a child at the hand has gone from beside to behind, 0 to 1. */;
  slid: number /** What comes out: where he goes and how fast. */;
  way: number;
  pace: number;
}
export const keeps = (): Keeps => ({
  course: Number.NaN,
  over: 1,
  tucked: false,
  chose: -99,
  wrong: 0,
  rests: false,
  since: -99,
  still: 0,
  slid: 0,
  way: 0,
  pace: 0,
});
const SWINGS = 0.9,
  ROUND = 2.2,
  MOVES = 0.3,
  STOOD = 0.15,
  PROMPT = 0.2,
  HOLDS = 1.5,
  DOUBTS = 0.25,
  SLIDES = 1.6,
  RESTS = 0.8,
  NEAR = 1.2,
  AWAY = 1.8,
  EASY = [0.3, 0.15],
  GAIN = 0.7,
  SLANT = 0.45,
  JOINS = [1.4, 2.6];
const past = (by: number, easy: number): number => Math.sign(by) * Math.max(0, Math.abs(by) - easy);
/** Which of his two places he keeps to, beside or behind. He changes only for good reason, and then not again for a while. */
export const tucks = (k: Keeps, fits: boolean, t: number, dt: number): boolean => {
  k.wrong = fits === k.tucked ? k.wrong + dt : 0;
  if (k.wrong > DOUBTS && t - k.chose > HOLDS) {
    k.tucked = !k.tucked;
    k.chose = t;
    k.wrong = 0;
  }
  return k.tucked;
};
/** The place of a child at the hand: it goes over from beside to behind little by little. */
export const slides = (k: Keeps, side: number, back: number, dt: number): [side: number, back: number] => {
  k.slid = Math.max(0, Math.min(1, k.slid + (k.tucked ? dt : -dt) / SLIDES));
  const w = k.slid * k.slid * (3 - 2 * k.slid);
  return [side * (1 - 0.85 * w), back + (Math.abs(back) + 0.8 - back) * w];
};
/** The way the two go. It follows the one who leads only while he walks, and slowly, the more so the farther behind somebody is: whoever stands and looks round does not make the others walk about him. */
export const heads = (k: Keeps, face: number, v: number, back: number, dt: number): number => {
  if (Number.isNaN(k.course)) k.course = face;
  if (v < MOVES) return k.course;
  const off = wrap(face - k.course);
  if (Math.abs(off) > ROUND) {
    k.course = face;
    k.over = k.over === 1 ? -1 : 1;
  } else {
    const most = (SWINGS / Math.max(1, Math.abs(back))) * Math.max(1, v / 1.5) * dt;
    k.course += Math.max(-most, Math.min(most, off));
  }
  return k.course;
};
/** Where he goes who keeps somebody company who does `v`, and has (ex, ey) left to his place. Near it he goes as the other goes and only leans towards it; far from it he goes straight there. */
export const keepsPace = (k: Keeps, ex: number, ey: number, v: number, own: number, t: number, dt: number): Keeps => {
  const c = Math.cos(k.course),
    s = Math.sin(k.course),
    far = Math.hypot(ex, ey),
    top = Math.max(own, v);
  k.still = v < STOOD ? k.still + dt : 0;
  if (k.rests) {
    if ((v > MOVES || far > AWAY) && t - k.since > RESTS) k.rests = false;
  } else if (k.still > PROMPT && far < NEAR) {
    k.rests = true;
    k.since = t;
  }
  if (k.rests) {
    k.way = k.course;
    k.pace = 0;
    return k;
  }
  const on = Math.max(v * 0.5, Math.min(top * 1.35, v + past(ex * c + ey * s, EASY[0]) * GAIN)),
    most = SLANT * Math.max(on, MOVES),
    over = Math.max(-most, Math.min(most, past(ey * c - ex * s, EASY[1]) * GAIN)),
    x = Math.max(0, Math.min(1, (far - JOINS[0]) / (JOINS[1] - JOINS[0]))),
    w = x * x * (3 - 2 * x),
    quick = Math.min(top * 1.5, v + far * 0.5) / (far || 1),
    gx = (on * c - over * s) * (1 - w) + ex * quick * w,
    gy = (on * s + over * c) * (1 - w) + ey * quick * w;
  k.pace = Math.hypot(gx, gy);
  k.way = k.pace > STOOD ? Math.atan2(gy, gx) : k.course;
  return k;
};
/** How far behind somebody is, whose place may be farther back than beside. */
export const lagOf = (far: number, side: number, back: number): number =>
  far - Math.max(0, Math.hypot(side, back) - 0.8);
