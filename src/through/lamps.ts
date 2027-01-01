export type Lamp = readonly [x: number, y: number, z: number];
export const near = (lamps: readonly Lamp[], apart: number): Lamp[][] => [
  ...Map.groupBy(lamps, ([x, y]) => `${Math.floor(x / apart)},${Math.floor(y / apart)}`).values(),
];
