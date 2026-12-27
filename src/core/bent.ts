import type { Frame } from "./frame";

type Pair = [number, number];
/** The city grid is a map projection, not a flat sheet: 16 km from the Hill the flat frame is up to 40 m off. These terms, fitted against EPSG:2959 over the whole region, leave 0.1 m. */
const X = [-0.0577, -0.2209, 0.1052, -1380.87, 8.3617],
  Y = [-6.2145, -0.1722, 486.375, 0.2944, 9.6119];
const bend = (a: number, b: number): Pair => {
  const t = [a, b, a * a, a * b, b * b],
    sum = (k: number[]) => k.reduce((s, v, n) => s + v * t[n], 0);
  return [sum(X), sum(Y)];
};
export const bent = ({ lng, lat, toLngLat: G, toLocal: L }: Frame) => ({
  toLocal: (o: number, n: number): Pair => {
    const a = o - lng,
      b = n - lat,
      [x, y] = bend(a, b);
    return [L[0] * a + L[1] * b + x, L[2] * a + L[3] * b + y];
  },
  toLngLat: (x: number, y: number): Pair => {
    let a = G[0] * x + G[1] * y,
      b = G[2] * x + G[3] * y;
    for (let k = 0; k < 4; k += 1) {
      const [p, q] = bend(a, b);
      a = G[0] * (x - p) + G[1] * (y - q);
      b = G[2] * (x - p) + G[3] * (y - q);
    }
    return [lng + a, lat + b];
  },
});
