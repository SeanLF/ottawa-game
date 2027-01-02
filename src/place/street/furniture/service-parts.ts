import type { BufferGeometry } from "three";
import { block, disc, WOOD } from "./shape-primitives.ts";

export interface ServiceTone {
  wood: string;
  dark: string;
  metal: string;
  iron: string;
}
const SERVICE: ServiceTone = { wood: "#8a6b4a", dark: "#6b5138", metal: "#7b7e79", iron: "#474b48" };
export const BACK_PARTS = ["door", "vent", "electric", "gas", "crates"] as const;
export type BackPart = (typeof BACK_PARTS)[number];

export const boardedDoor = (tone: ServiceTone = SERVICE): BufferGeometry[] => {
  const leaf = 0.86,
    low = 0.12,
    high = 1.98,
    tall = high - low,
    mid = (low + high) / 2,
    plank = leaf / 4,
    out: BufferGeometry[] = [
      block([1.24, 0.1, 0.34], [0, 0.05, 0.17], tone.dark, WOOD),
      block([0.1, 1.98, 0.09], [-0.48, 1.09, 0.04], tone.dark, WOOD),
      block([0.1, 1.98, 0.09], [0.48, 1.09, 0.04], tone.dark, WOOD),
      block([1.06, 0.1, 0.09], [0, 2.03, 0.04], tone.dark, WOOD),
    ];
  for (let k = 0; k < 4; k += 1)
    out.push(block([plank - 0.008, tall, 0.05], [(k - 1.5) * plank, mid, 0.025], k % 2 ? tone.dark : tone.wood, WOOD));
  for (const y of [0.48, 1.55]) out.push(block([leaf + 0.04, 0.09, 0.035], [0, y, 0.065], tone.dark, WOOD));
  for (const y of [0.55, 1.55]) {
    out.push(
      block([0.2, 0.07, 0.025], [-0.34, y, 0.0625], tone.iron),
      block([0.05, 0.12, 0.04], [-0.46, y, 0.07], tone.iron),
    );
  }
  out.push(
    block([0.06, 0.16, 0.02], [0.33, 1.02, 0.06], tone.metal),
    block([0.14, 0.035, 0.035], [0.29, 1.02, 0.0875], tone.metal),
  );
  return out;
};

export const roundVent = (tone: ServiceTone = SERVICE): BufferGeometry[] => {
  const out: BufferGeometry[] = [
    disc(0.25, 0.07, tone.metal, false).rotateX(Math.PI / 2),
    disc(0.18, 0.02, tone.iron, false)
      .rotateX(Math.PI / 2)
      .translate(0, 0, 0.06),
  ];
  for (const [y, wide] of [
    [-0.09, 0.32],
    [0, 0.36],
    [0.09, 0.32],
  ] as const)
    out.push(block([wide, 0.035, 0.03], [0, y, 0.085], tone.metal));
  return out;
};

export const electricBox = (tone: ServiceTone = SERVICE): BufferGeometry[] => [
  block([0.42, 0.56, 0.14], [0, 0, 0.07], tone.metal),
  block([0.34, 0.46, 0.02], [0, 0, 0.15], tone.iron),
  block([0.06, 0.1, 0.03], [0.11, 0, 0.17], tone.metal),
  block([0.04, 0.8, 0.04], [0.1, 0.67, 0.04], tone.metal),
  block([0.1, 0.05, 0.06], [0.1, 0.3, 0.045], tone.iron),
  block([0.1, 0.05, 0.06], [0.1, 0.8, 0.045], tone.iron),
  block([0.12, 0.05, 0.07], [0.1, 1.07, 0.045], tone.iron),
];

export const bottleCage = (tone: ServiceTone = SERVICE): BufferGeometry[] => {
  const out: BufferGeometry[] = [block([0.78, 0.06, 0.4], [0, 0.03, 0.22], tone.dark, WOOD)];
  for (const x of [-0.36, 0.36])
    for (const z of [0.07, 0.37]) out.push(block([0.045, 1.02, 0.045], [x, 0.57, z], tone.metal));
  for (const y of [0.18, 1.06]) {
    for (const z of [0.07, 0.37]) out.push(block([0.76, 0.045, 0.045], [0, y, z], tone.metal));
    for (const x of [-0.36, 0.36]) out.push(block([0.045, 0.045, 0.34], [x, y, 0.22], tone.metal));
  }
  for (const [x, color] of [
    [-0.18, tone.metal],
    [0.18, tone.iron],
  ] as const) {
    out.push(
      disc(0.13, 0.68, color, false).translate(x, 0.06, 0.22),
      block([0.07, 0.09, 0.07], [x, 0.785, 0.22], tone.iron),
    );
  }
  return out;
};

export const stackedCrates = (tone: ServiceTone = SERVICE): BufferGeometry[] => {
  const out: BufferGeometry[] = [],
    wide = 0.46,
    high = 0.36,
    deep = 0.36,
    z = 0.21,
    crate = (x: number, y: number): void => {
      out.push(block([wide, high, deep], [x, y + high / 2, z], tone.wood, WOOD));
      for (const dy of [0.06, high - 0.06])
        out.push(block([wide + 0.02, 0.05, 0.025], [x, y + dy, z + deep / 2 + 0.005], tone.dark, WOOD));
      for (const dx of [-wide / 2 + 0.045, wide / 2 - 0.045])
        out.push(block([0.05, high - 0.06, 0.025], [x + dx, y + high / 2, z + deep / 2 + 0.005], tone.dark, WOOD));
    };
  crate(-0.24, 0);
  crate(0.24, 0);
  crate(0, 0.36);
  return out;
};
