import { HEIGHTS } from "./nordic-lamps.ts";
import { ALWAYS, FLARE, type Part, type Stand } from "./part-layout.ts";
import type { Signals } from "./shape-catalogue.ts";
import { shift } from "./traffic-light-phases.ts";

const POLES = [
    ["signal_pole", 0.2],
    ["signal_post", 0.17],
    ["signal_short", 0.13],
  ] as const,
  BEAMS = [3, 5, 8],
  REACH = 320,
  NEAR = 55,
  READ = 75,
  SILVER = [1, 1, 1, 0] as const,
  BLACK = [0.055, 0.063, 0.066, 0] as const;
export const signalParts = ({ poles, beams, heads, names = [], dark = [] }: Signals): Part[] => {
  const part = (more: Partial<Part> & Pick<Part, "shape" | "x" | "y">): Part => ({
      up: 0,
      turn: 0,
      long: 1,
      size: 1,
      tone: [1, 1, 1, 0],
      reach: REACH,
      near: NEAR,
      city: 1,
      months: ALWAYS,
      ...more,
    }),
    foot = (k: number) => ({ x: poles[k][0], y: poles[k][1], high: poles[k][3] }),
    black = new Set(dark),
    paint = (k: number): Part["tone"] => [...(black.has(k) ? BLACK : SILVER)];
  return [
    ...poles.map(([, , size], k) => part({ shape: POLES[size][0], ...foot(k), tone: paint(k) })),
    ...beams.map(([k, turn, long]) => {
      const own = BEAMS.reduce((a, b) => (Math.abs(b - long) < Math.abs(a - long) ? b : a));
      return part({ shape: `signal_beam_${own}`, ...foot(k), turn, long: long / own, tone: paint(k) });
    }),
    ...names.map(([k, out, turn, up, face, wide, name]) => {
      const { x, y, high } = foot(k);
      return part({
        shape: "arm_plate",
        foot: [x, y],
        high,
        x: x + Math.cos(turn) * out + Math.cos(face) * 0.075,
        y: y + Math.sin(turn) * out + Math.sin(face) * 0.075,
        up,
        turn: face + Math.PI / 2,
        long: wide,
        near: READ,
        words: [String(wide), name],
      });
    }),
    ...heads.flatMap(([k, out, turn, up, face, crossing, way, walk]) => {
      const { x, y, high } = foot(k),
        at = {
          high,
          foot: [x, y] as [number, number],
          x: x + Math.cos(turn) * out + Math.cos(face) * 0.24,
          y: y + Math.sin(turn) * out + Math.sin(face) * 0.24,
          up,
          turn: face + Math.PI / 2,
          tone: [shift(crossing), way, walk, 1] as Part["tone"],
        };
      return [
        part({ shape: walk ? "signal_walk" : "signal_head", ...at, reach: walk ? 140 : REACH, near: walk ? 40 : NEAR }),
        part({ shape: FLARE, ...at, reach: walk ? 90 : REACH * 1.6, near: 0 }),
      ];
    }),
  ];
};
export const signalStands = ({ poles }: Signals): Stand[] =>
  poles.map(([x, y, size]) => ({ x, y, r: POLES[size][1], city: 1, months: ALWAYS }));
const slim = ({ poles, heads, names = [] }: Signals): Part[] => {
  const part = (more: Partial<Part> & Pick<Part, "shape" | "x" | "y">): Part => ({
      up: 0,
      turn: 0,
      long: 1,
      size: 1,
      tone: [1, 1, 1, 0],
      reach: REACH,
      near: NEAR,
      city: 1,
      months: ALWAYS,
      ...more,
    }),
    foot = (k: number) => ({ x: poles[k][0], y: poles[k][1], high: poles[k][3] });
  const at = (k: number, out: number, face: number) => {
    const { x, y, high } = foot(k);
    return {
      high,
      foot: [x, y] as [number, number],
      x: x + Math.cos(face) * out,
      y: y + Math.sin(face) * out,
      turn: face + Math.PI / 2,
    };
  };
  const one = new Map(heads.map((h) => [`${h[0]} ${h[7]} ${h[6]} ${h[4].toFixed(1)}`, h]));
  return [
    ...poles.map((_, k) => part({ shape: "nordic_pole", ...foot(k) })),
    ...names.map(([k, , , , face, , name]) =>
      part({ shape: "nordic_blade", ...at(k, 0.07, face), up: HEIGHTS.walk + 0.4, near: READ, words: [name] }),
    ),
    ...[...one.values()].flatMap(([k, , , , face, crossing, way, walk]) => {
      const tone = [shift(crossing), way, walk, 1] as Part["tone"];
      if (walk)
        return [part({ shape: "nordic_walk", ...at(k, 0.12, face), up: HEIGHTS.walk, tone, reach: 140, near: 40 })];
      return [
        part({ shape: "nordic_head", ...at(k, 0.13, face), up: HEIGHTS.head, tone }),
        part({ shape: FLARE, ...at(k, 0.13, face), up: HEIGHTS.head, tone, size: 0.58, reach: REACH * 1.6, near: 0 }),
      ];
    }),
  ];
};
export const FRONTS: Record<"ottawa" | "nordic", { signals: (of: Signals) => Part[]; as: Record<string, string> }> = {
  ottawa: { signals: signalParts, as: {} },
  nordic: {
    signals: slim,
    as: {
      sign_post: "nordic_post",
      street_blade: "nordic_blade",
      lamp_town: "nordic_lamp_market_one",
      lamp_globes: "nordic_lamp_market",
      bench_back: "nordic_bench_rib",
      bench_block: "nordic_bench_plank",
      bin_slats: "nordic_bin_slats",
      shelter_town: "nordic_stop_shelter",
      stop_flag: "nordic_stop_sign",
    },
  },
};
