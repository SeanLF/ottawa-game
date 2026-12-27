import type { Spot } from "../houses/outline.ts";
import fields from "./fields.json" with { type: "json" };

export type Crop = "pasture" | "hay" | "oats" | "earth" | "wood" | "stumps";
/** One field: its column and row, its size, what grows there, and where in it a place lies, in metres from its low corner. */
export interface Field {
  i: number;
  j: number;
  long: number;
  deep: number;
  crop: Crop /** Is its hay cut? */;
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
/** hash2 and noise2 of src/buildings/facade.glsl.ts, near enough that both sides come to the same bush. */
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
/** Shares spread evenly by multiples of a fraction, not by a sine: the chip and the processor must come to the same field. */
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
/** A place in a field, on the map. */
export const placeIn = (i: number, j: number, u: number, v: number): Spot => {
  const { from, long, shift } = rowOf(j),
    qx = i * long + u - shift,
    qy = from + v;
  return [C * qx - S * qy, S * qx + C * qy];
};
/** Does a road run along the low side or the high side of a row? */
export const beside = (j: number, high: boolean): boolean => {
  const k = Math.floor(j / 2);
  return high ? j - k * 2 === 1 && (k + 1) % every === 0 : j === k * 2 && k % every === 0;
};
const roads = Object.values(fields.roads).filter((r): r is number[][] => Array.isArray(r));
/** Metres from the edge of the nearest country road, above 0 on it. */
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
/** Which fields hold a farm: a house and a barn at the road. */
export const isFarm = (i: number, j: number): boolean =>
  (beside(j, false) || beside(j, true)) &&
  part(i * FARM[0] + j * FARM[1]) < fields.farms &&
  grown(i, j).crop !== "wood";
const n = (v: number): string => {
    const t = String(v);
    return /[.e]/.test(t) ? t : `${t}.0`;
  },
  pieces = roads.flatMap((line) => line.slice(1).map((b, k) => `vec4(${[...line[k], ...b].map(n).join()})`));
/** Which field a place is in, for a shader: metres in it, its size, its share, how much bush, its row; and whether that field is bush. */
export const PLOTS = `
struct PlotF { vec2 at; vec2 size; float dice; float bush; float side; };
PlotF plotF(vec2 p) {
  vec2 q = vec2(${n(C)} * p.x + ${n(S)} * p.y, ${n(C)} * p.y - ${n(S)} * p.x); float k = floor(q.y / ${n(PAIR)}), low = ${n(PAIR)} * (${n(split[0])} + ${n(split[1])} * fract(k * ${SPREAD[1]})), v = q.y - k * ${n(PAIR)}, odd = step(low, v), j = k * 2.0 + odd;
  vec2 size = vec2(${n(wide[0])} + ${n(wide[1])} * fract(j * ${WIDTH}), mix(low, ${n(PAIR)} - low, odd)); float shift = 1000.0 * fract(j * ${SHIFT}), u = q.x + shift, i = floor(u / size.x), dice = fract(i * ${SPREAD[0]} + j * ${SPREAD[1]} + 0.1); v -= odd * low;
  vec2 mid = vec2((i + 0.5) * size.x - shift, k * ${n(PAIR)} + odd * low + size.y * 0.5); float thick = noise2(mid * ${SLOW[0]} + vec2(11.0, 0.0)) * 0.65 + noise2(mid * ${SLOW[1]} + vec2(0.0, 3.0)) * 0.35 + (dice - 0.5) * ${n(bush.loose)} - ${n(bush.cleared.much)} * max(0.0, 1.0 - distance(mid, vec2(${n(AXES[0])}, ${n(AXES[1])})) / ${n(bush.cleared.reach)});
  return PlotF(vec2(u - i * size.x, v), size, fract(dice * 7.3), thick, odd < 0.5 ? (mod(k, ${n(every)}) < 0.5 ? -1.0 : 0.0) : mod(k + 1.0, ${n(every)}) < 0.5 ? 1.0 : 0.0);
}
bool woodF(vec2 p) { return plotF(p).bush > ${n(bush.wood)}; }`;
/** The same fields for a shader. Needs EARTH of src/old/shader.ts. \`laneF\` is the metres from the edge into a road, below 0 beside it. */
export const FIELDS = `
const vec4 roadsF[${pieces.length}] = vec4[${pieces.length}](${pieces.join()});
${PLOTS}
vec3 fieldsO(vec2 p, float px, out float laneF, out float woodedF) {
  PlotF f = plotF(p); vec2 rim2 = min(f.at, f.size - f.at); float rim = min(rim2.x, rim2.y), close = 1.0 - smoothstep(0.03, 0.25, px), seen = 1.0 - smoothstep(0.35, 1.4, px);
  float slow = fbm(p * 0.013), mid = fbm(p * 0.09 + 5.0), fine = mix(0.5, noise2(p * 7.0) * 0.3 + noise2(p * 23.0) * 0.35 + noise2(p * 61.0) * 0.35, close), wind = noise2(p * vec2(0.05, 0.11) + 3.0);
  vec3 grass = mix(vec3(0.088, 0.128, 0.036), vec3(0.215, 0.210, 0.082), 0.55 * mid + 0.45 * noise2(p * 0.8)) * (0.62 + 0.76 * fine), c = grass; woodedF = 0.0;
  if (f.bush > ${n(bush.wood)}) { woodedF = smoothstep(0.0, 2.5, rim + 2.0 * (mid - 0.5)); c = mix(c, mix(vec3(0.040, 0.050, 0.019), vec3(0.092, 0.080, 0.042), fine) * (0.7 + 0.6 * mid), woodedF); }
  else if (f.bush > ${n(bush.stumps)}) c = mix(c, mix(vec3(0.060, 0.052, 0.040), vec3(0.125, 0.110, 0.060), fine), 0.8 * smoothstep(0.50, 0.70, fbm(p * 0.16 + 21.0)));
  else if (f.dice < ${n(kinds.pasture)}) c = mix(c, vec3(0.170, 0.138, 0.092) * (0.7 + 0.6 * fine), 0.7 * smoothstep(0.66, 0.80, fbm(p * 0.055 + 40.0)) + 0.6 * (1.0 - smoothstep(0.25, 0.6 + px, abs(rim - 4.0 - 3.0 * mid))) * seen);
  else if (f.dice < ${n(kinds.hay)}) { float swath = 0.5 + 0.5 * sin(f.at.y * 2.6 + 0.6 * mid), cut = step(0.45, fract(f.dice * 37.0)); c = mix(vec3(0.165, 0.172, 0.066), vec3(0.270, 0.240, 0.108), 0.5 * slow + 0.5 * mid) * (0.70 + 0.60 * fine); c = mix(c * (0.92 + 0.14 * wind), mix(vec3(0.150, 0.165, 0.062), vec3(0.300, 0.258, 0.128), smoothstep(0.35, 0.75, mix(0.5, swath, seen))) * (0.7 + 0.6 * fine), cut); }
  else if (f.dice < ${n(kinds.oats)}) c = mix(vec3(0.215, 0.180, 0.074), vec3(0.330, 0.262, 0.120), 0.35 * slow + 0.35 * wind + 0.3 * fine) * (1.0 - 0.18 * (0.5 + 0.5 * sin(f.at.y * 20.0)) * close);
  else { float row = 0.5 + 0.5 * sin(f.at.x * 8.2 + 0.3 * mid); c = mix(vec3(0.128, 0.096, 0.066), vec3(0.205, 0.160, 0.115), 0.5 * mid + 0.5 * fine) * mix(0.9, 0.62 + 0.5 * row, 1.0 - smoothstep(0.12, 0.45, px)); if (fract(f.dice * 53.0) < 0.5) c = mix(c, vec3(0.070, 0.115, 0.034) * (0.6 + 0.8 * fine), smoothstep(0.55, 0.85, row) * smoothstep(0.30, 0.45, noise2(p * 2.2))); }
  float weeds = (1.0 - smoothstep(0.7, 2.6 + 1.4 * mid + px, rim)) * (1.0 - 0.8 * step(${n(bush.wood)}, f.bush)); c = mix(c, mix(vec3(0.070, 0.098, 0.030), vec3(0.190, 0.175, 0.075), noise2(p * 1.9)) * (0.6 + 0.8 * fine), weeds * 0.85);
  c = mix(c, vec3(0.165, 0.150, 0.128), (1.0 - smoothstep(0.10, 0.22 + px * 0.6, rim)) * 0.7 / (1.0 + 1.6 * px) * smoothstep(0.08, 0.3, px)); c *= 0.88 + 0.24 * slow;
  vec2 out1 = vec2(${n(-S)}, ${n(C)}) * (f.side > 0.0 ? -1.0 : 1.0); laneF = f.side == 0.0 ? -99.0 : ${n(half)} - (f.side < 0.0 ? f.at.y : f.size.y - f.at.y);
  for (int k = 0; k < ${pieces.length}; k++) strollO(p, roadsF[k].xy, roadsF[k].zw, ${n(half)}, laneF, out1);
  if (laneF > -2.6) { float ragged = laneF + 0.9 * (noise2(p * 0.33 + 7.0) - 0.5) + 0.4 * (noise2(p * 2.7) - 0.5); c = mix(c, grass, smoothstep(-2.6, -1.6, laneF)); if (ragged > -0.1) c = mix(c, mix(oldRoad(p, laneF, out1, px), grass, 0.55 * (1.0 - smoothstep(0.0, 0.5, abs(laneF - ${n(half)}) - 0.15)) * close), smoothstep(-0.1, 0.35, ragged)); }
  return c;
}`;
