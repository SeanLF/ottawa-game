import type { Spot } from "../houses/outline.ts";
import fields from "./fields.json" with { type: "json" };

export type Crop = "pasture" | "hay" | "oats" | "earth" | "wood" | "stumps";
export interface Field {
  i: number;
  j: number;
  long: number;
  deep: number;
  crop: Crop;
  mown: boolean;
  u: number;
  v: number;
}
const { along, pair: PAIR, split, wide, every, half, bush, kinds } = fields,
  C = Math.cos(along),
  S = Math.sin(along),
  SHIFT = 0.618034,
  WIDTH = 0.754878,
  SPREAD = [0.754878, 0.56984],
  FARM = [0.4142136, 0.7320508],
  SLOW = [0.0021, 0.0057],
  [X0, Y0] = bush.cleared.at,
  AXES = [C * X0 + S * Y0, C * Y0 - S * X0];
const part = (v: number): number => v - Math.floor(v),
  crops = (["pasture", "hay", "oats", "earth"] as const).map((name): [Crop, number] => [name, kinds[name]]);
const hash2 = (x: number, y: number): number => {
  const a = part(x * 0.1031),
    b = part(y * 0.1031),
    d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return part((a + b + 2 * d) * (a + d));
};
const noise2 = (x: number, y: number): number => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    s = u * u * (3 - 2 * u),
    t = v * v * (3 - 2 * v);
  return (
    (hash2(i, j) * (1 - s) + hash2(i + 1, j) * s) * (1 - t) + (hash2(i, j + 1) * (1 - s) + hash2(i + 1, j + 1) * s) * t
  );
};
const rowOf = (j: number) => {
  const k = Math.floor(j / 2),
    low = PAIR * (split[0] + split[1] * part(k * SPREAD[1])),
    odd = j - k * 2;
  return {
    from: k * PAIR + (odd ? low : 0),
    deep: odd ? PAIR - low : low,
    long: wide[0] + wide[1] * part(j * WIDTH),
    shift: 1000 * part(j * SHIFT),
  };
};
const grown = (i: number, j: number): { crop: Crop; mown: boolean } => {
  const { from, deep, long, shift } = rowOf(j),
    dice = part(i * SPREAD[0] + j * SPREAD[1] + 0.1),
    x = (i + 0.5) * long - shift,
    y = from + deep / 2,
    thick =
      noise2(x * SLOW[0] + 11, y * SLOW[0]) * 0.65 +
      noise2(x * SLOW[1], y * SLOW[1] + 3) * 0.35 +
      (dice - 0.5) * bush.loose -
      bush.cleared.much * Math.max(0, 1 - Math.hypot(x - AXES[0], y - AXES[1]) / bush.cleared.reach),
    kind = part(dice * 7.3);
  return {
    crop:
      thick > bush.wood ? "wood" : thick > bush.stumps ? "stumps" : (crops.find(([, up]) => kind < up) ?? crops[3])[0],
    mown: part(kind * 37) >= 0.45,
  };
};
export const fieldAt = (x: number, y: number): Field => {
  const qx = C * x + S * y,
    qy = C * y - S * x,
    k = Math.floor(qy / PAIR),
    odd = qy - k * PAIR >= rowOf(k * 2).deep ? 1 : 0,
    j = k * 2 + odd,
    { from, deep, long, shift } = rowOf(j),
    i = Math.floor((qx + shift) / long);
  return { i, j, long, deep, ...grown(i, j), u: qx + shift - i * long, v: qy - from };
};
export const placeIn = (i: number, j: number, u: number, v: number): Spot => {
  const { from, long, shift } = rowOf(j),
    qx = i * long + u - shift,
    qy = from + v;
  return [C * qx - S * qy, S * qx + C * qy];
};
export const beside = (j: number, high: boolean): boolean => {
  const k = Math.floor(j / 2);
  return high ? j - k * 2 === 1 && (k + 1) % every === 0 : j === k * 2 && k % every === 0;
};
const roads = Object.values(fields.roads).filter((r): r is number[][] => Array.isArray(r));
export const roadAt = (x: number, y: number): number => {
  const { j, v, deep } = fieldAt(x, y);
  let best = Math.max(beside(j, false) ? half - v : -Infinity, beside(j, true) ? half - (deep - v) : -Infinity);
  for (const line of roads)
    for (let k = 1; k < line.length; k += 1) {
      const [ax, ay] = line[k - 1],
        ex = line[k][0] - ax,
        ey = line[k][1] - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
      best = Math.max(best, half - Math.hypot(ax + ex * t - x, ay + ey * t - y));
    }
  return best;
};
export const isFarm = (i: number, j: number): boolean =>
  (beside(j, false) || beside(j, true)) &&
  part(i * FARM[0] + j * FARM[1]) < fields.farms &&
  grown(i, j).crop !== "wood";
