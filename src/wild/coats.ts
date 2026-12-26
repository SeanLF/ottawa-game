import { BANDS, type Kind, longOf, shapes } from "./loft.ts";

/** Paints the picture of each kind for bake.ts; the page only loads the picture. */
type Rgb = readonly [number, number, number];
/** Where a dot lies on the animal: `along` in metres on the part, `down` from the back (0) to the belly (1). On a wing `along` is the share of its span and `down` goes from the front edge to the back one. */
export interface Spot { part: "body" | "neck" | "head" | "over" | "under" | "leg"; along: number; down: number; /** The same in dots, for the grain. */ px: number; py: number }
const hex = (v: string): Rgb => [0, 2, 4].map((k) => Number.parseInt(v.slice(k, k + 2), 16) / 255) as unknown as Rgb;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => { const k = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
const soft = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number): number => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), u = soft(0, 1, x - i), v = soft(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
/** Rows of feathers that lie over each other from the head to the tail: how near this dot is to the pale rim of its own feather, and a number of that feather. */
const feathers = (along: number, across: number, long: number, wide: number): { rim: number; own: number; shaft: number } => {
  let best = { rim: 0, own: 0, shaft: 1 }, top = -Infinity;
  for (let r = Math.floor(along / long) - 1; r <= Math.floor(along / long) + 2; r += 1) for (let c = Math.floor(across / wide) - 1; c <= Math.floor(across / wide) + 1; c += 1) {
    const cy = (c + 0.5 + (r % 2 ? 0.5 : 0)) * wide, cx = (r + 0.5) * long, dx = (cx - along) / long, dy = (across - cy) / (wide * 0.62), edge = Math.hypot(Math.max(0, dx + 0.25) / 1.05, dy);
    if (edge < 1 && r > top) { top = r; best = { rim: soft(0.72, 0.97, edge), own: hash(r, c), shaft: Math.abs(dy) }; }
  }
  return best;
};
const eye = (rgb: Rgb, along: number, down: number, at: readonly [number, number], r: number, ring: Rgb): Rgb => { const d = Math.hypot((along - at[0]) / r, (down - at[1]) / (r * 9)); return d < 0.75 ? [0.012, 0.01, 0.01] : mix(ring, rgb, soft(0.85, 1.25, d)); };

const C = { black: hex("14120f"), soot: hex("1d1a17"), white: hex("f1ece2"), back: hex("75614c"), dark: hex("54463a"), rim: hex("b9a68c"), flank: hex("98866f"), pale: hex("cbbca4"), belly: hex("d9cfbd"), quill: hex("2c2621"), under: hex("8f8374"), bill: hex("1b1a1a"), leg: hex("1f1c1a") };
const goose = ({ part, along, down, px, py }: Spot): Rgb => {
  const grain = noise(px * 0.35, py * 0.9) * 0.12 - 0.06;
  if (part === "body") {
    const f = feathers(along, down * 0.36, 0.034, 0.03), high = 1 - soft(0.24, 0.42, down), front = soft(0.02, 0.17, along);
    let own = mix(mix(C.flank, mix(C.pale, C.belly, 0.4), front), C.back, high);
    own = mix(own, mix(C.belly, C.white, 0.2), soft(0.72, 0.9, down) * (1 - soft(-0.02, 0.1, along)));
    own = mix(mix(own, C.dark, (0.35 - f.shaft * 0.3) * (1 - front * 0.8) * (1 - soft(0.7, 0.9, down))), mix(C.rim, C.white, 0.35 * front + 0.2), f.rim * (0.62 - 0.3 * front));
    own = mix(own, C.white, soft(-0.135, -0.165, along) * soft(0.55, 0.68, down));
    own = mix(own, C.white, soft(-0.268, -0.28, along) * (1 - soft(-0.318, -0.306, along) < 0.5 ? 1 : 0));
    own = mix(own, C.black, soft(-0.316, -0.326, along) * (1 - soft(0.72, 0.86, down) * soft(-0.4, -0.36, along)));
    return mix(own, C.black, soft(0.19, 0.203, along + noise(down * 9, 3) * 0.006)).map((v) => v * (1 + grain)) as unknown as Rgb;
  }
  if (part === "neck") return mix(C.black, C.soot, noise(px * 0.5, py * 0.5)).map((v) => v * (1 + grain)) as unknown as Rgb;
  if (part === "head") {
    if (along > 0.063) return mix(C.bill, C.soot, soft(0.4, 0.6, Math.abs(down - 0.55)));
    const strap = Math.hypot((along - 0.008) / 0.0225, Math.max(0, 0.62 - down) / 0.24) + noise(px * 0.25, py * 0.25) * 0.05;
    return eye(mix(C.white, C.black, soft(0.93, 1.03, strap)), along, down, [0.04, 0.36], 0.0062, hex("2c231c"));
  }
  if (part === "leg") return C.leg.map((v) => v * (1 + grain * 2)) as unknown as Rgb;
  if (part === "under") { const f = feathers(-along * 0.72, down * 0.24, 0.05, 0.03); return mix(mix(C.under, C.quill, soft(0.55, 0.95, down) * 0.45 + soft(0.6, 1, along) * 0.35), C.pale, f.rim * 0.25); }
  const f = feathers(along * 0.6, (1 - down) * 0.2, 0.038, 0.03), flight = Math.max(soft(0.6, 0.66, down) * soft(0.1, 0.2, along) * 0.45, soft(0.6, 0.72, along + down * 0.1)), vane = Math.abs(((along * 21 + down * 1.5) % 1) - 0.5) * 2;
  return mix(mix(mix(C.back, C.dark, 0.35 - f.shaft * 0.3), C.rim, f.rim * 0.7), mix(C.quill, C.rim, soft(0.82, 1, vane) * 0.4), flight).map((v) => v * (1 + grain)) as unknown as Rgb;
};
const D = { down: hex("c9b34c"), olive: hex("6a5c2c"), face: hex("dcc862"), bill: hex("2b2724"), leg: hex("4a4636") };
const gosling = ({ part, along, down, px, py }: Spot): Rgb => {
  const fuzz = noise(px * 0.8, py * 0.5) * 0.26 - 0.13, shade = (rgb: Rgb): Rgb => rgb.map((v) => v * (1 + fuzz)) as unknown as Rgb;
  if (part === "body") return shade(mix(D.olive, D.down, soft(0.24, 0.52, down + fuzz * 0.4)));
  if (part === "neck") return shade(mix(D.olive, mix(D.down, D.face, soft(0.04, 0.14, along)), soft(0.16, 0.38, down + fuzz * 0.3)));
  if (part === "head") return along > 0.05 ? D.bill : eye(shade(mix(D.olive, D.face, soft(0.16, 0.34, down + fuzz * 0.3))), along, down, [0.026, 0.38], 0.0058, hex("3a3222"));
  return part === "leg" ? D.leg : shade(mix(D.olive, D.down, 0.35));
};
export const coats: Record<Kind, (s: Spot) => Rgb> = { goose, gosling };
/** What lies at a dot of the picture. */
export const spotAt = (kind: Kind, u: number, v: number, px: number, py: number): Spot => {
  const { body, neck, head } = shapes[kind], from = body[0][0], to = body[body.length - 1][0], tip = head[head.length - 1][0], down = Math.min(1, v * 2);
  if (v >= 0.9) return { part: "leg", along: u, down: 0, px, py };
  if (v >= 0.5) return { part: v < 0.7 ? "over" : "under", along: (u - 0.01) / 0.98, down: Math.max(0, Math.min(1, (v - (v < 0.7 ? 0.51 : 0.71)) / 0.18)), px, py };
  if (u < BANDS.body) return { part: "body", along: from + (to - from) * u / BANDS.body, down, px, py };
  return u < BANDS.neck ? { part: "neck", along: longOf(neck) * (u - BANDS.body) / (BANDS.neck - BANDS.body), down, px, py } : { part: "head", along: tip * (u - BANDS.neck) / (1 - BANDS.neck), down, px, py };
};
export const SIZE = 512;
export const painted = (kind: Kind): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(SIZE * SIZE * 3), paint = coats[kind];
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) out.set(paint(spotAt(kind, (x + 0.5) / SIZE, (y + 0.5) / SIZE, x, y)).map((v) => v * 255), (y * SIZE + x) * 3);
  return out;
};
