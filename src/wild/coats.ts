import list from "./coats.json" with { type: "json" };
import { BANDS, type Kind, longOf, shapes } from "./loft.ts";

/** Paints the picture of each kind for bake.ts; the page only loads the picture. */
type Rgb = readonly [number, number, number];
/** Where a dot lies on the animal: `along` in metres on the part, `down` from the back (0) to the belly (1). On a wing `along` is the share of its span and `down` goes from the front edge to the back one; on an ear likewise. On a leg `along` is the share from the hip to the toes. */
export interface Spot { part: "tail" | "body" | "neck" | "head" | "over" | "under" | "leg"; along: number; down: number; /** The same in dots, for the grain. */ px: number; py: number }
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
type Paint = (s: Spot) => Rgb;
const shaded = (rgb: Rgb, by: number): Rgb => rgb.map((v) => v * (1 + by)) as unknown as Rgb;
/** Vanes of the long feathers of a wing, dark between their pale edges. */
const vanes = (along: number, down: number, many: number): number => soft(0.82, 1, Math.abs(((along * many + down * 1.5) % 1) - 0.5) * 2);

const M = { green: hex("174a30"), gloss: hex("2c7a52"), blue: hex("2a4a8e"), ring: hex("f0ede4"), breast: hex("55301f"), grey: hex("c3bfb5"), back: hex("85796a"), dark: hex("4d4438"), black: hex("17171a"), bill: hex("c8b23a"), leg: hex("d56f26"), tan: hex("a98e6a"), brown: hex("5a4531"), pale: hex("d3bf9c"), orange: hex("b9782f"), quill: hex("4e463d") };
/** The blue mirror on the wing of a mallard, between two white bars. */
const mirror = (along: number, down: number, rgb: Rgb): Rgb => { const on = soft(0.14, 0.17, along) * (1 - soft(0.5, 0.53, along)), bar = soft(0.56, 0.6, down); return mix(rgb, mix(M.ring, M.blue, soft(0.64, 0.68, down) * (1 - soft(0.9, 0.94, down))), on * bar); };
const drake: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.9) * 0.12 - 0.06, fine = (noise(px * 0.9, py * 0.5) - 0.5) * 0.14;
  if (part === "body") {
    let own = mix(M.back, M.grey, soft(0.2, 0.36, down));
    own = mix(own, M.breast, soft(0.028, 0.045, along + noise(px * 0.1, py * 0.1) * 0.008) * soft(0.12, 0.26, down + soft(0.06, 0.11, along)));
    own = mix(own, M.black, soft(-0.128, -0.14, along) * (1 - soft(-0.196, -0.188, along) < 0.5 ? 1 : 0) + (along < -0.128 && down < 0.2 ? 1 : 0));
    return shaded(mix(own, M.ring, soft(-0.186, -0.194, along) * soft(0.16, 0.26, down)), fine);
  }
  if (part === "neck") return along < 0.028 ? shaded(M.breast, grain) : along < 0.04 ? M.ring : shaded(mix(M.green, M.gloss, noise(px * 0.06, py * 0.03)), grain);
  if (part === "head") return along > 0.047 ? (along > 0.099 ? M.black : shaded(M.bill, grain)) : eye(shaded(mix(M.green, M.gloss, noise(px * 0.06, py * 0.03)), grain), along, down, [0.031, 0.36], 0.0045, M.black);
  if (part === "leg") return along < 0.25 ? M.grey : M.leg;
  if (part === "under") return mix(M.ring, M.grey, soft(0.5, 0.9, down));
  const own = mix(mix(M.back, M.dark, 0.3 * noise(px * 0.2, py * 0.2)), mix(M.quill, M.grey, vanes(along, down, 20) * 0.4), soft(0.58, 0.7, along + down * 0.1));
  return shaded(mirror(along, down, own), grain);
};
const hen: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.9) * 0.16 - 0.08;
  const scaled = (a: number, b: number, long: number): Rgb => { const f = feathers(a, b, long, long * 0.85); return shaded(mix(mix(M.brown, M.dark, 0.5 - f.shaft * 0.5), M.pale, f.rim * 0.75), grain); };
  if (part === "body") return mix(scaled(along, down * 0.24, 0.022), M.pale, soft(0.66, 0.95, down) * 0.45);
  if (part === "neck") return shaded(mix(M.tan, M.brown, 0.35 + 0.4 * noise(px * 0.5, py * 0.25)), grain);
  if (part === "head") return along > 0.047 ? mix(M.orange, M.brown, (1 - soft(0.1, 0.35, down)) * 0.8) : eye(shaded(mix(mix(M.tan, M.brown, 1 - soft(0.16, 0.26, down)), M.brown, (1 - soft(0.02, 0.05, Math.abs(down - 0.37))) * 0.8), grain), along, down, [0.031, 0.37], 0.0045, M.black);
  if (part === "leg") return along < 0.25 ? M.brown : M.leg;
  if (part === "under") return mix(M.ring, M.tan, soft(0.4, 0.9, down));
  return mirror(along, down, mix(scaled(along * 0.36, (1 - down) * 0.12, 0.022), mix(M.quill, M.pale, vanes(along, down, 20) * 0.4), soft(0.6, 0.72, along + down * 0.1)));
};
const duckling: Paint = ({ part, along, down, px, py }) => {
  const fuzz = noise(px * 0.8, py * 0.5) * 0.26 - 0.13, own = (dark: number): Rgb => shaded(mix(M.brown, hex("d9b84e"), dark), fuzz);
  if (part === "body") return own(Math.max(soft(0.36, 0.56, down + fuzz * 0.4), (1 - soft(0.012, 0.022, Math.hypot(along + 0.08, (down - 0.3) * 0.12))) * 0.9));
  if (part === "neck") return own(soft(0.2, 0.42, down));
  if (part === "head") return along > 0.05 ? M.dark : eye(own(soft(0.18, 0.3, down) * (0.2 + 0.8 * soft(0.02, 0.05, Math.abs(down - 0.38)))), along, down, [0.026, 0.38], 0.0058, M.black);
  return part === "leg" ? M.dark : own(0.15);
};

const W = { white: hex("f4f3ef"), shade: hex("dcdcd8"), mantle: hex("a9b1b9"), rim: hex("c4cacf"), black: hex("17181b"), bill: hex("dcb83a"), leg: hex("d8c04a"), eye: hex("d9c86a") };
const gull: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.6) * 0.05 - 0.025;
  if (part === "body") return shaded(mix(W.white, W.mantle, (1 - soft(0.16, 0.24, down)) * soft(-0.13, -0.11, along)), grain);
  if (part === "neck") return shaded(W.white, grain);
  if (part === "head") return along > 0.0405 ? (Math.abs(along - 0.067) < 0.0035 ? W.black : W.bill) : eye(shaded(W.white, grain), along, down, [0.029, 0.37], 0.0036, W.eye);
  if (part === "leg") return along < 0.3 ? W.white : W.leg;
  if (part === "under") return along > 0.86 ? W.black : mix(W.white, W.shade, soft(0.5, 0.9, down));
  const tip = soft(0.72, 0.76, along + down * 0.05), spots = 1 - soft(0.012, 0.02, Math.hypot(along - 0.93, (down - 0.4) * 0.1));
  return shaded(mix(mix(mix(W.mantle, W.rim, feathers(along * 0.5, (1 - down) * 0.12, 0.024, 0.02).rim * 0.5), W.white, soft(0.88, 0.93, down) * (1 - tip)), mix(W.black, W.white, spots), tip), grain);
};
const P = { grey: hex("8b929b"), light: hex("aab0b6"), dark: hex("50565f"), band: hex("24262b"), green: hex("3d6353"), purple: hex("65496f"), feet: hex("b4524a"), cere: hex("e2dfda"), eye: hex("d8702c"), pale: hex("d3d6d8") };
const pigeon: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.6) * 0.08 - 0.04;
  if (part === "body") return shaded(mix(mix(P.light, P.grey, soft(0.3, 0.6, down)), P.band, soft(-0.138, -0.143, along) * (1 - soft(-0.165, -0.16, along) < 0.5 ? 1 : 0.2)), grain);
  if (part === "neck") return shaded(mix(mix(P.purple, P.green, soft(0.1, 0.9, noise(px * 0.04, py * 0.012) * 0.7 + along * 9 - 0.15)), P.dark, soft(0.05, 0.062, along)), grain);
  if (part === "head") return along > 0.029 ? (along < 0.034 ? P.cere : P.band) : eye(shaded(P.dark, grain), along, down, [0.018, 0.38], 0.0031, P.eye);
  if (part === "leg") return along < 0.3 ? P.grey : P.feet;
  if (part === "under") return mix(P.pale, P.grey, soft(0.7, 1, along) * 0.6);
  const bars = Math.max(1 - soft(0.035, 0.05, Math.abs(down - 0.84)), (1 - soft(0.03, 0.045, Math.abs(down - 0.62))) * soft(0.08, 0.12, along)) * (1 - soft(0.42, 0.5, along));
  return shaded(mix(mix(P.light, mix(P.dark, P.light, vanes(along, down, 18) * 0.5), soft(0.6, 0.72, along + down * 0.1)), P.band, bars), grain);
};

interface Fur { back: Rgb; side: Rgb; belly: Rgb; tail: Rgb; rim: Rgb; ear: Rgb; foot: Rgb; ring: Rgb }
const squirrel = ({ back, side, belly, tail, rim, ear, foot, ring }: Fur): Paint => ({ part, along, down, px, py }) => {
  const hair = noise(px * 0.35, py * 0.9) * 0.3 - 0.15;
  if (part === "tail") return shaded(mix(tail, rim, soft(0.5, 0.9, noise(px * 0.9, py * 0.3)) * 0.7), hair);
  if (part === "body" || part === "neck") return shaded(mix(mix(back, side, soft(0.2, 0.5, down)), belly, soft(0.62, 0.74, down + hair * 0.1)), hair);
  if (part === "head") return along > 0.0475 ? foot : eye(shaded(mix(mix(back, side, soft(0.15, 0.4, down)), belly, soft(0.6, 0.72, down)), hair), along, down, [0.0225, 0.36], 0.0042, ring);
  if (part === "leg") return shaded(mix(side, foot, soft(0.5, 0.9, along)), hair);
  return shaded(part === "over" ? back : ear, hair);
};
const furs: Record<"grey" | "black", Fur> = {
  grey: { back: hex("7d7263"), side: hex("8d7a62"), belly: hex("ded8cc"), tail: hex("6f665b"), rim: hex("d8d3c8"), ear: hex("a8917a"), foot: hex("8f8376"), ring: hex("cfc4b2") },
  black: { back: hex("1e1a18"), side: hex("292220"), belly: hex("33291f"), tail: hex("1b1716"), rim: hex("3a2e27"), ear: hex("3b2f2a"), foot: hex("1a1716"), ring: hex("3a3029") },
};
export type Coat = keyof typeof list;
export const COATS = Object.keys(list) as Coat[];
const coats: Record<Coat, Paint> = { goose, gosling, drake, hen, duckling, gull, pigeon, "grey squirrel": squirrel(furs.grey), "black squirrel": squirrel(furs.black) };
/** What lies at a dot of the picture. */
export const spotAt = (kind: Kind, u: number, v: number, px: number, py: number): Spot => {
  const { body, neck, head, tail } = shapes[kind], from = body[0][0], to = body[body.length - 1][0], tip = head[head.length - 1][0], down = Math.min(1, v * 2), start = tail ? BANDS.tail : 0;
  if (v >= 0.9) return { part: "leg", along: u, down: v < 0.945 ? 0 : 1, px, py };
  if (v >= 0.5) return { part: v < 0.7 ? "over" : "under", along: (u - 0.01) / 0.98, down: Math.max(0, Math.min(1, (v - (v < 0.7 ? 0.51 : 0.71)) / 0.18)), px, py };
  if (tail && u < start) return { part: "tail", along: longOf(tail) * (1 - u / start), down, px, py };
  if (u < BANDS.body) return { part: "body", along: from + (to - from) * (u - start) / (BANDS.body - start), down, px, py };
  return u < BANDS.neck ? { part: "neck", along: longOf(neck) * (u - BANDS.body) / (BANDS.neck - BANDS.body), down, px, py } : { part: "head", along: tip * (u - BANDS.neck) / (1 - BANDS.neck), down, px, py };
};
export const SIZE = 512;
export const painted = (coat: Coat): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(SIZE * SIZE * 3), paint = coats[coat], kind = list[coat] as Kind;
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) out.set(paint(spotAt(kind, (x + 0.5) / SIZE, (y + 0.5) / SIZE, x, y)).map((v) => v * 255), (y * SIZE + x) * 3);
  return out;
};
