import limits from "./colour-repair.json" with { type: "json" };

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
const bytesOf = (rgb: Rgb): Rgb => rgb.map((c) => Math.round(Math.max(0, Math.min(1, c)) * 255)) as Rgb;
const hexOf = ([r, g, b]: Rgb): string => `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
const violates = (rgb: Rgb): boolean => {
  const luma = lumaOf(rgb),
    [, s, v] = hsvOf(rgb);
  return luma < limits.min || luma > limits.max || (s > limits.saturation && v > limits.high);
};
export const real = (colour: string): boolean => !violates(parse(colour));
const distance = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hueGap = (a: number, b: number): number => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
interface Fit {
  colour: string;
  hue: number;
  distance: number;
}
const closer = (a: Fit, b: Fit): boolean =>
  a.distance < b.distance - 1e-12 || (Math.abs(a.distance - b.distance) <= 1e-12 && a.hue < b.hue - 1e-12);
const repairGrey = (rgb: Rgb): Fit => {
  const original = bytesOf(rgb);
  let best: Fit | null = null;
  for (let v = 0; v <= 255; v += 1) {
    const next: Rgb = [v, v, v],
      unit = next.map((c) => c / 255) as Rgb;
    if (violates(unit)) continue;
    const fit: Fit = { colour: hexOf(next), hue: 0, distance: distance(next, original) };
    if (!best || closer(fit, best)) best = fit;
  }
  return best ?? { colour: hexOf(original), hue: 0, distance: 0 };
};
const repairColour = (rgb: Rgb): Fit | null => {
  const [h] = hsvOf(rgb),
    original = bytesOf(rgb);
  let best: Fit | null = null;
  for (let si = 0; si <= 255; si += 1) {
    for (let vi = 0; vi <= 255; vi += 1) {
      const next = bytesOf(rgbOfHsv([h, si / 255, vi / 255])),
        unit = next.map((c) => c / 255) as Rgb;
      if (violates(unit)) continue;
      const hue = hueGap(h, hsvOf(unit)[0]);
      if (hue >= limits.hue) continue;
      const fit: Fit = { colour: hexOf(next), hue, distance: distance(next, original) };
      if (!best || closer(fit, best)) best = fit;
    }
  }
  return best;
};
export const repaired = (colour: string): string => {
  const rgb = parse(colour);
  if (!violates(rgb)) return hexOf(bytesOf(rgb));
  const [, s] = hsvOf(rgb);
  const best = s === 0 ? repairGrey(rgb) : repairColour(rgb);
  return (best ?? repairGrey(rgb)).colour;
};
