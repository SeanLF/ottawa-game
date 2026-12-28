import limits from "./real.json" with { type: "json" };

type Rgb = [number, number, number];
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const parse = (colour: string): Rgb => {
  const found = HEX.exec(colour.trim());
  if (!found) throw new Error(`not a colour: ${colour}`);
  const body = found[1],
    six = body.length === 3 ? [...body].map((c) => c + c).join("") : body;
  return [0, 2, 4].map((k) => Number.parseInt(six.slice(k, k + 2), 16) / 255) as Rgb;
};
const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lumaOf = ([r, g, b]: Rgb): number => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
const hsvOf = ([r, g, b]: Rgb): Rgb => {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    h =
      d === 0
        ? 0
        : max === r
          ? ((g - b) / d + (g < b ? 6 : 0)) / 6
          : max === g
            ? ((b - r) / d + 2) / 6
            : ((r - g) / d + 4) / 6;
  return [h, max === 0 ? 0 : d / max, max];
};
const rgbOfHsv = ([h, s, v]: Rgb): Rgb => {
  const k = (n: number) => (n + h * 6) % 6,
    f = (n: number) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [f(5), f(3), f(1)];
};
const hexOf = ([r, g, b]: Rgb): string =>
  `#${[r, g, b]
    .map((c) =>
      Math.round(Math.max(0, Math.min(1, c)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const violates = (rgb: Rgb): boolean => {
  const luma = lumaOf(rgb),
    [, s, v] = hsvOf(rgb);
  return luma < limits.min || luma > limits.max || (s > limits.saturation && v > limits.high);
};
export const real = (colour: string): boolean => !violates(parse(colour));
const valueIn = (h: number, s: number, target: number): number => {
  let lo = 0,
    hi = 1;
  for (let n = 0; n < 40; n += 1) {
    const mid = (lo + hi) / 2;
    if (lumaOf(rgbOfHsv([h, s, mid])) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};
const valueRange = (h: number, s: number): [number, number] => {
  const low = lumaOf(rgbOfHsv([h, s, 0])),
    high = lumaOf(rgbOfHsv([h, s, 1]));
  return [low < limits.min ? valueIn(h, s, limits.min) : 0, high > limits.max ? valueIn(h, s, limits.max) : 1];
};
const clampV = (h: number, s: number, v: number, cap: boolean): number | null => {
  const [lo, hi] = valueRange(h, s),
    top = cap ? Math.min(hi, limits.high) : hi;
  if (lo > top) return null;
  return Math.max(lo, Math.min(top, v));
};
const settle = (h: number, s: number, v: number): string => {
  for (let step = 0; step < 600; step += 1) {
    const colour = hexOf(rgbOfHsv([h, s, v]));
    if (real(colour)) return colour;
    const rgb = parse(colour),
      luma = lumaOf(rgb),
      [, liveS, liveV] = hsvOf(rgb);
    if (luma < limits.min) v = Math.min(1, v + 1 / 255);
    else if (luma > limits.max) v = Math.max(0, v - 1 / 255);
    else if (liveS > limits.saturation && liveV > limits.high) s = Math.max(0, s - 1 / 255);
    else v = liveV > limits.high ? Math.max(0, v - 1 / 255) : Math.min(1, v + 1 / 255);
  }
  return hexOf(rgbOfHsv([h, s, v]));
};
const distance = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hueGap = (a: number, b: number): number => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
const offsets: Rgb[] = [];
for (let dr = -3; dr <= 3; dr += 1)
  for (let dg = -3; dg <= 3; dg += 1) for (let db = -3; db <= 3; db += 1) offsets.push([dr, dg, db]);
interface Fit {
  colour: string;
  hue: number;
  distance: number;
}
const rate = (offset: Rgb, rgb: Rgb, target: number, original: Rgb, grey: boolean): Fit | null => {
  const [r, g, b] = rgb,
    next: Rgb = [(r + offset[0]) / 255, (g + offset[1]) / 255, (b + offset[2]) / 255],
    colour = hexOf(next);
  if ((grey && (next[0] !== next[1] || next[0] !== next[2])) || !real(colour)) return null;
  return { colour, hue: grey ? 0 : hueGap(target, hsvOf(next)[0]), distance: distance(next, original) };
};
const closer = (a: Fit, b: Fit): boolean =>
  a.hue < b.hue - 1e-12 || (Math.abs(a.hue - b.hue) <= 1e-12 && a.distance < b.distance);
const refine = (colour: string, target: number, original: Rgb, grey: boolean): string => {
  const rgb: Rgb = parse(colour).map((c) => Math.round(c * 255)) as Rgb,
    fits = offsets
      .map((offset) => rate(offset, rgb, target, original, grey))
      .filter((fit): fit is Fit => fit !== null)
      .sort((a, b) => (closer(a, b) ? -1 : closer(b, a) ? 1 : 0));
  return fits[0]?.colour ?? colour;
};
export const repaired = (colour: string): string => {
  const rgb = parse(colour);
  if (!violates(rgb)) return hexOf(rgb);
  const [h, s, v] = hsvOf(rgb),
    choices: [number, number, number][] = [];
  if (s > limits.saturation) {
    const keep = clampV(h, s, v, true);
    if (keep !== null) choices.push([h, s, keep]);
    choices.push([h, limits.saturation, clampV(h, limits.saturation, v, false) ?? v]);
  } else choices.push([h, s, clampV(h, s, v, false) ?? v]);
  const best = choices
    .map(([hh, ss, vv]) => ({ hh, ss, vv, rgb: rgbOfHsv([hh, ss, vv]) }))
    .sort((a, b) => distance(a.rgb, rgb) - distance(b.rgb, rgb))[0];
  return refine(settle(best.hh, best.ss, best.vv), h, rgb, s === 0);
};
