import { MathUtils } from "three";
export type Take = "hop" | "stride" | "fall" | "land";
export interface Air {
  up: number;
  over: number;
  jumped: boolean;
}
export interface Leap {
  t: number;
  down: boolean;
  from: number;
  up: number;
  over: number;
  jumped: boolean;
  ran: number;
  hard: number;
  had: number;
}
export type Picture = readonly [take: Take, at: number, share: number];
export interface Drawn<Q, V> {
  cells: Float32Array;
  turns: Q[];
  hips: V;
  share: number;
  sinks: number;
}

export const PUSH = 0.08;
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
const runs = (speed: number): number => MathUtils.smoothstep((speed - 1.8) / 2, 0, 1);
const joins = (l: Leap): number =>
  MathUtils.smoothstep(l.t / (l.jumped ? MathUtils.lerp(JOIN.stand, JOIN.run, l.ran) : JOIN.edge), 0, 1);
const stays = (l: Leap): number => MathUtils.lerp(STAYS.soft, STAYS.hard, l.hard) * MathUtils.lerp(1, STAYS.ran, l.ran),
  ends = (l: Leap): number => MathUtils.lerp(ENDS.soft, ENDS.hard, l.hard);
const lands = (l: Leap): number => 1 - MathUtils.smoothstep((l.t - stays(l)) / (ends(l) - stays(l)), 0, 1);
export const share = (l: Leap): number => (l.down ? lands(l) : MathUtils.lerp(l.had, 1, joins(l)));
export const joined = (l: Leap): number => (l.down ? MathUtils.smoothstep(l.t / JOIN.land, 0, 1) : joins(l));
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
      hard: MathUtils.clamp((-was.up - SINK.soft) / (SINK.hard - SINK.soft), 0, 1),
      had: share(was),
    };
  const t = was.t + dt * (1 + HASTE * MathUtils.smoothstep(speed / 2, 0, 1));
  return t < ends(was) ? { ...was, t } : null;
};
const left = ({ up, over }: Pick<Air, "up" | "over">): number =>
  (up + Math.sqrt(up * up + 2 * PULL * Math.max(0, over))) / PULL;
export const pictures = (l: Leap): Picture[] => {
  if (l.down)
    return [
      [
        "land",
        Math.min(48, l.t * FPS * MathUtils.lerp(1.7, 1, l.hard)),
        lands(l) * MathUtils.lerp(DEEP.soft, DEEP.hard, l.hard) * MathUtils.lerp(1, DEEP.ran, l.ran),
      ],
    ];
  const r = l.up / l.from,
    tucks = l.jumped ? TUCKED : OPENS;
  const hop =
    l.jumped && l.t < PUSH
      ? MathUtils.lerp(BENT, PUSHED, MathUtils.smoothstep(l.t / PUSH, 0, 1))
      : r > 0
        ? MathUtils.lerp(PUSHED, tucks, MathUtils.clamp((1 - r - SPREAD) / (1 - SPREAD), 0, 1))
        : MathUtils.lerp(tucks, OPEN, MathUtils.clamp(-r, 0, 1));
  const fall = MathUtils.smoothstep((-l.up - l.from - LONG) / FLAILS, 0, 1),
    near = l.jumped && l.t < PUSH ? 0 : 1 - MathUtils.smoothstep(left(l) / REACH, 0, 1),
    air = 1 - near;
  const all: Picture[] = [
    ["hop", hop, (1 - l.ran) * (1 - fall) * air],
    ["stride", WIDEST * (1 - MathUtils.clamp(Math.abs(r), 0, 1)), l.ran * (1 - fall) * air],
    ["fall", l.t * FPS, fall * air],
    ["land", 0, near],
  ];
  return all.filter(([, , much]) => much > 0);
};
export const sinks = (l: Leap): number =>
  l.jumped && !l.down && l.t < PUSH ? l.over * (1 - MathUtils.smoothstep(l.t / PUSH, 0, 1)) : 0;
