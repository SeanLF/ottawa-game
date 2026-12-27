/** What was recorded, see jumps.mjs: pushing off, knees up and opening again; the stride of a running jump; a long fall; the landing. */
export type Take = "hop" | "stride" | "fall" | "land";
/** He is off the ground on his own feet. `up` in m/s, `over` in metres above whatever is below; `jumped` when he did not simply step over an edge. */
export interface Air {
  up: number;
  over: number;
  jumped: boolean;
}
/** `t` counts from the moment he left the ground, or from the landing when he is `down`. `ran` from 0, standing or walking, to 1; `hard` is how he came down. */
export interface Leap {
  t: number;
  down: boolean;
  from: number;
  up: number;
  over: number;
  jumped: boolean;
  ran: number;
  hard: number /** How much of him was in the air when this began. */;
  had: number;
}
/** One recorded picture, which may lie between two, and its share. */
export type Picture = readonly [take: Take, at: number, share: number];
/** What a jump gives to whoever draws him: his bones as twelve numbers each and as turns, `share` of him that is not walking, and how far his feet are still down at the push. */
export interface Drawn<Q, V> {
  cells: Float32Array;
  turns: Q[];
  hips: V;
  share: number;
  sinks: number;
}

export const PUSH = 0.08;
/** How fast he falls, in m/s². */
export const PULL = 14;
const HOP = 5.8,
  BENT = 0.8,
  PUSHED = 4,
  TUCKED = 14,
  OPENS = 26,
  OPEN = 50,
  WIDEST = 18,
  SPREAD = 0.19,
  LONG = 1,
  FLAILS = 3.5,
  REACH = 0.17,
  FPS = 30,
  JOIN = { stand: 0.04, run: 0.1, edge: 0.18, land: 0.12 },
  SINK = { soft: 5, hard: 13 },
  DEEP = { soft: 0.55, hard: 1, ran: 0.65 },
  STAYS = { soft: 0.08, hard: 0.34, ran: 0.5 },
  ENDS = { soft: 0.42, hard: 1 },
  HASTE = 0.8;
const part = (v: number): number => Math.min(1, Math.max(0, v)),
  smooth = (v: number): number => {
    const t = part(v);
    return t * t * (3 - 2 * t);
  },
  lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const runs = (speed: number): number => smooth((speed - 1.8) / 2);
const joins = (l: Leap): number => smooth(l.t / (l.jumped ? lerp(JOIN.stand, JOIN.run, l.ran) : JOIN.edge));
const stays = (l: Leap): number => lerp(STAYS.soft, STAYS.hard, l.hard) * lerp(1, STAYS.ran, l.ran),
  ends = (l: Leap): number => lerp(ENDS.soft, ENDS.hard, l.hard);
/** How much of him still lands; the rest walks, runs or stands. */
const lands = (l: Leap): number => 1 - smooth((l.t - stays(l)) / (ends(l) - stays(l)));
/** How much of him is not walking, for whoever has other plans with his legs. */
export const share = (l: Leap): number => (l.down ? lands(l) : lerp(l.had, 1, joins(l)));
/** How far the picture he had when this began has gone over into what follows. */
export const joined = (l: Leap): number => (l.down ? smooth(l.t / JOIN.land) : joins(l));
/** The next moment, or null when he has both feet on the ground and walks. He is up as soon as he is off the ground: nothing waits for the crouch. */
export const next = (was: Leap | null, air: Air | null, speed: number, dt: number): Leap | null => {
  if (air)
    return was && !was.down
      ? { ...was, t: was.t + dt, up: air.up, over: air.over }
      : {
          t: dt,
          down: false,
          from: Math.max(HOP, air.up),
          up: air.up,
          over: air.over,
          jumped: air.jumped,
          ran: runs(speed),
          hard: 0,
          had: was ? share(was) : 0,
        };
  if (!was) return null;
  if (!was.down)
    return {
      ...was,
      t: dt,
      down: true,
      ran: runs(speed),
      over: 0,
      up: 0,
      hard: part((-was.up - SINK.soft) / (SINK.hard - SINK.soft)),
      had: share(was),
    };
  const t = was.t + dt * (1 + HASTE * smooth(speed / 2));
  return t < ends(was) ? { ...was, t } : null;
};
/** Seconds until his feet touch. */
const left = ({ up, over }: Pick<Air, "up" | "over">): number =>
  (up + Math.sqrt(up * up + 2 * PULL * Math.max(0, over))) / PULL;
/** Which pictures he is made of. In the air it goes by how fast he rises or sinks and how near the ground is, so it fits a hop as well as a drop from a roof. The shares add up to 1 in the air, and to what `lands` leaves of them after it. */
export const pictures = (l: Leap): Picture[] => {
  if (l.down)
    return [
      [
        "land",
        Math.min(48, l.t * FPS * lerp(1.7, 1, l.hard)),
        lands(l) * lerp(DEEP.soft, DEEP.hard, l.hard) * lerp(1, DEEP.ran, l.ran),
      ],
    ];
  const r = l.up / l.from,
    tucks = l.jumped ? TUCKED : OPENS;
  const hop =
    l.jumped && l.t < PUSH
      ? lerp(BENT, PUSHED, smooth(l.t / PUSH))
      : r > 0
        ? lerp(PUSHED, tucks, part((1 - r - SPREAD) / (1 - SPREAD)))
        : lerp(tucks, OPEN, part(-r));
  const fall = smooth((-l.up - l.from - LONG) / FLAILS),
    near = l.jumped && l.t < PUSH ? 0 : 1 - smooth(left(l) / REACH),
    air = 1 - near;
  const all: Picture[] = [
    ["hop", hop, (1 - l.ran) * (1 - fall) * air],
    ["stride", WIDEST * (1 - part(Math.abs(r))), l.ran * (1 - fall) * air],
    ["fall", l.t * FPS, fall * air],
    ["land", 0, near],
  ];
  return all.filter(([, , much]) => much > 0);
};
/** For the first moment his feet stay on the ground while his knees straighten, in metres below where he is. */
export const sinks = (l: Leap): number => (l.jumped && !l.down && l.t < PUSH ? l.over * (1 - smooth(l.t / PUSH)) : 0);
