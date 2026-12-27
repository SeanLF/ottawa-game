import list from "./coats.json" with { type: "json" };
import { BANDS, type Kind, longOf, shapes } from "./loft.ts";

/** Paints the picture of each kind for bake.ts; the page only loads the picture. */
export type Rgb = readonly [number, number, number];
const TAU = Math.PI * 2;
/** Where a dot lies on the animal: `along` in metres on the part, `down` from the back (0) to the belly (1). On a wing `along` is the share of its span and `down` goes from the front edge to the back one; on an ear likewise. On a leg `along` is the share from the hip to the toes. */
export interface Spot {
  part: "tail" | "body" | "neck" | "head" | "over" | "under" | "leg";
  along: number;
  down: number /** The same in dots, for the grain. */;
  px: number;
  py: number;
}
export const hex = (v: string): Rgb =>
  [0, 2, 4].map((k) => Number.parseInt(v.slice(k, k + 2), 16) / 255) as unknown as Rgb;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
export const soft = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x: number, y: number): number => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = soft(0, 1, x - i),
    v = soft(0, 1, y - j);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
};
/** Rows of feathers that lie over each other from the head to the tail: how near this dot is to the pale rim of its own feather, and a number of that feather. */
const feathers = (
  along: number,
  across: number,
  long: number,
  wide: number,
): { rim: number; own: number; shaft: number } => {
  let best = { rim: 0, own: 0, shaft: 1 },
    top = -Infinity;
  for (let r = Math.floor(along / long) - 1; r <= Math.floor(along / long) + 2; r += 1)
    for (let c = Math.floor(across / wide) - 1; c <= Math.floor(across / wide) + 1; c += 1) {
      const cy = (c + 0.5 + (r % 2 ? 0.5 : 0)) * wide,
        cx = (r + 0.5) * long,
        dx = (cx - along) / long,
        dy = (across - cy) / (wide * 0.62),
        edge = Math.hypot(Math.max(0, dx + 0.25) / 1.05, dy);
      if (edge < 1 && r > top) {
        top = r;
        best = { rim: soft(0.72, 0.97, edge), own: hash(r, c), shaft: Math.abs(dy) };
      }
    }
  return best;
};
const eye = (rgb: Rgb, along: number, down: number, at: readonly [number, number], r: number, ring: Rgb): Rgb => {
  const d = Math.hypot((along - at[0]) / r, (down - at[1]) / (r * 9));
  return d < 0.75 ? [0.012, 0.01, 0.01] : mix(ring, rgb, soft(0.85, 1.25, d));
};

const C = {
  black: hex("14120f"),
  soot: hex("1d1a17"),
  white: hex("f1ece2"),
  back: hex("75614c"),
  dark: hex("54463a"),
  rim: hex("b9a68c"),
  flank: hex("98866f"),
  pale: hex("cbbca4"),
  belly: hex("d9cfbd"),
  quill: hex("2c2621"),
  under: hex("8f8374"),
  bill: hex("1b1a1a"),
  leg: hex("1f1c1a"),
};
const goose = ({ part, along, down, px, py }: Spot): Rgb => {
  const grain = noise(px * 0.35, py * 0.9) * 0.12 - 0.06;
  if (part === "body") {
    const f = feathers(along, down * 0.36, 0.034, 0.03),
      high = 1 - soft(0.24, 0.42, down),
      front = soft(0.02, 0.17, along);
    let own = mix(mix(C.flank, mix(C.pale, C.belly, 0.4), front), C.back, high);
    own = mix(own, mix(C.belly, C.white, 0.2), soft(0.72, 0.9, down) * (1 - soft(-0.02, 0.1, along)));
    own = mix(
      mix(own, C.dark, (0.35 - f.shaft * 0.3) * (1 - front * 0.8) * (1 - soft(0.7, 0.9, down))),
      mix(C.rim, C.white, 0.35 * front + 0.2),
      f.rim * (0.62 - 0.3 * front),
    );
    own = mix(own, C.white, soft(-0.135, -0.165, along) * soft(0.55, 0.68, down));
    own = mix(own, C.white, soft(-0.268, -0.28, along) * (1 - soft(-0.318, -0.306, along) < 0.5 ? 1 : 0));
    own = mix(own, C.black, soft(-0.316, -0.326, along) * (1 - soft(0.72, 0.86, down) * soft(-0.4, -0.36, along)));
    return mix(own, C.black, soft(0.19, 0.203, along + noise(down * 9, 3) * 0.006)).map(
      (v) => v * (1 + grain),
    ) as unknown as Rgb;
  }
  if (part === "neck")
    return mix(C.black, C.soot, noise(px * 0.5, py * 0.5)).map((v) => v * (1 + grain)) as unknown as Rgb;
  if (part === "head") {
    if (along > 0.063) return mix(C.bill, C.soot, soft(0.4, 0.6, Math.abs(down - 0.55)));
    const strap =
      Math.hypot((along - 0.008) / 0.0225, Math.max(0, 0.62 - down) / 0.24) + noise(px * 0.25, py * 0.25) * 0.05;
    return eye(mix(C.white, C.black, soft(0.93, 1.03, strap)), along, down, [0.04, 0.36], 0.0062, hex("2c231c"));
  }
  if (part === "leg") return C.leg.map((v) => v * (1 + grain * 2)) as unknown as Rgb;
  if (part === "under") {
    const f = feathers(-along * 0.72, down * 0.24, 0.05, 0.03);
    return mix(mix(C.under, C.quill, soft(0.55, 0.95, down) * 0.45 + soft(0.6, 1, along) * 0.35), C.pale, f.rim * 0.25);
  }
  const f = feathers(along * 0.6, (1 - down) * 0.2, 0.038, 0.03),
    flight = Math.max(soft(0.6, 0.66, down) * soft(0.1, 0.2, along) * 0.45, soft(0.6, 0.72, along + down * 0.1)),
    vane = Math.abs(((along * 21 + down * 1.5) % 1) - 0.5) * 2;
  return mix(
    mix(mix(C.back, C.dark, 0.35 - f.shaft * 0.3), C.rim, f.rim * 0.7),
    mix(C.quill, C.rim, soft(0.82, 1, vane) * 0.4),
    flight,
  ).map((v) => v * (1 + grain)) as unknown as Rgb;
};
const D = { down: hex("c9b34c"), olive: hex("6a5c2c"), face: hex("dcc862"), bill: hex("2b2724"), leg: hex("4a4636") };
const gosling = ({ part, along, down, px, py }: Spot): Rgb => {
  const fuzz = noise(px * 0.8, py * 0.5) * 0.26 - 0.13,
    shade = (rgb: Rgb): Rgb => rgb.map((v) => v * (1 + fuzz)) as unknown as Rgb;
  if (part === "body") return shade(mix(D.olive, D.down, soft(0.24, 0.52, down + fuzz * 0.4)));
  if (part === "neck")
    return shade(mix(D.olive, mix(D.down, D.face, soft(0.04, 0.14, along)), soft(0.16, 0.38, down + fuzz * 0.3)));
  if (part === "head")
    return along > 0.05
      ? D.bill
      : eye(
          shade(mix(D.olive, D.face, soft(0.16, 0.34, down + fuzz * 0.3))),
          along,
          down,
          [0.026, 0.38],
          0.0058,
          hex("3a3222"),
        );
  return part === "leg" ? D.leg : shade(mix(D.olive, D.down, 0.35));
};
type Paint = (s: Spot) => Rgb;
export const shaded = (rgb: Rgb, by: number): Rgb => rgb.map((v) => v * (1 + by)) as unknown as Rgb;
/** Vanes of the long feathers of a wing, dark between their pale edges. */
const vanes = (along: number, down: number, many: number): number =>
  soft(0.82, 1, Math.abs(((along * many + down * 1.5) % 1) - 0.5) * 2);

const M = {
  green: hex("174a30"),
  gloss: hex("2c7a52"),
  blue: hex("2a4a8e"),
  ring: hex("f0ede4"),
  breast: hex("55301f"),
  grey: hex("c3bfb5"),
  back: hex("85796a"),
  dark: hex("4d4438"),
  black: hex("17171a"),
  bill: hex("c8b23a"),
  leg: hex("d56f26"),
  tan: hex("a98e6a"),
  brown: hex("5a4531"),
  pale: hex("d3bf9c"),
  orange: hex("b9782f"),
  quill: hex("4e463d"),
};
/** The blue mirror on the wing of a mallard, between two white bars. */
const mirror = (along: number, down: number, rgb: Rgb): Rgb => {
  const on = soft(0.14, 0.17, along) * (1 - soft(0.5, 0.53, along)),
    bar = soft(0.56, 0.6, down);
  return mix(rgb, mix(M.ring, M.blue, soft(0.64, 0.68, down) * (1 - soft(0.9, 0.94, down))), on * bar);
};
const drake: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.9) * 0.12 - 0.06,
    fine = (noise(px * 0.9, py * 0.5) - 0.5) * 0.14;
  if (part === "body") {
    let own = mix(M.back, M.grey, soft(0.2, 0.36, down));
    own = mix(
      own,
      M.breast,
      soft(0.028, 0.045, along + noise(px * 0.1, py * 0.1) * 0.008) * soft(0.12, 0.26, down + soft(0.06, 0.11, along)),
    );
    own = mix(
      own,
      M.black,
      soft(-0.128, -0.14, along) * (1 - soft(-0.196, -0.188, along) < 0.5 ? 1 : 0) +
        (along < -0.128 && down < 0.2 ? 1 : 0),
    );
    return shaded(mix(own, M.ring, soft(-0.186, -0.194, along) * soft(0.16, 0.26, down)), fine);
  }
  if (part === "neck")
    return along < 0.028
      ? shaded(M.breast, grain)
      : along < 0.04
        ? M.ring
        : shaded(mix(M.green, M.gloss, noise(px * 0.06, py * 0.03)), grain);
  if (part === "head")
    return along > 0.047
      ? along > 0.099
        ? M.black
        : shaded(M.bill, grain)
      : eye(
          shaded(mix(M.green, M.gloss, noise(px * 0.06, py * 0.03)), grain),
          along,
          down,
          [0.031, 0.36],
          0.0045,
          M.black,
        );
  if (part === "leg") return along < 0.25 ? M.grey : M.leg;
  if (part === "under") return mix(M.ring, M.grey, soft(0.5, 0.9, down));
  const own = mix(
    mix(M.back, M.dark, 0.3 * noise(px * 0.2, py * 0.2)),
    mix(M.quill, M.grey, vanes(along, down, 20) * 0.4),
    soft(0.58, 0.7, along + down * 0.1),
  );
  return shaded(mirror(along, down, own), grain);
};
const hen: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.9) * 0.16 - 0.08;
  const scaled = (a: number, b: number, long: number): Rgb => {
    const f = feathers(a, b, long, long * 0.85);
    return shaded(mix(mix(M.brown, M.dark, 0.5 - f.shaft * 0.5), M.pale, f.rim * 0.75), grain);
  };
  if (part === "body") return mix(scaled(along, down * 0.24, 0.022), M.pale, soft(0.66, 0.95, down) * 0.45);
  if (part === "neck") return shaded(mix(M.tan, M.brown, 0.35 + 0.4 * noise(px * 0.5, py * 0.25)), grain);
  if (part === "head")
    return along > 0.047
      ? mix(M.orange, M.brown, (1 - soft(0.1, 0.35, down)) * 0.8)
      : eye(
          shaded(
            mix(
              mix(M.tan, M.brown, 1 - soft(0.16, 0.26, down)),
              M.brown,
              (1 - soft(0.02, 0.05, Math.abs(down - 0.37))) * 0.8,
            ),
            grain,
          ),
          along,
          down,
          [0.031, 0.37],
          0.0045,
          M.black,
        );
  if (part === "leg") return along < 0.25 ? M.brown : M.leg;
  if (part === "under") return mix(M.ring, M.tan, soft(0.4, 0.9, down));
  return mirror(
    along,
    down,
    mix(
      scaled(along * 0.36, (1 - down) * 0.12, 0.022),
      mix(M.quill, M.pale, vanes(along, down, 20) * 0.4),
      soft(0.6, 0.72, along + down * 0.1),
    ),
  );
};
const duckling: Paint = ({ part, along, down, px, py }) => {
  const fuzz = noise(px * 0.8, py * 0.5) * 0.26 - 0.13,
    own = (dark: number): Rgb => shaded(mix(M.brown, hex("d9b84e"), dark), fuzz);
  if (part === "body")
    return own(
      Math.max(
        soft(0.36, 0.56, down + fuzz * 0.4),
        (1 - soft(0.012, 0.022, Math.hypot(along + 0.08, (down - 0.3) * 0.12))) * 0.9,
      ),
    );
  if (part === "neck") return own(soft(0.2, 0.42, down));
  if (part === "head")
    return along > 0.05
      ? M.dark
      : eye(
          own(soft(0.18, 0.3, down) * (0.2 + 0.8 * soft(0.02, 0.05, Math.abs(down - 0.38)))),
          along,
          down,
          [0.026, 0.38],
          0.0058,
          M.black,
        );
  return part === "leg" ? M.dark : own(0.15);
};

const W = {
  white: hex("f4f3ef"),
  shade: hex("dcdcd8"),
  mantle: hex("a9b1b9"),
  rim: hex("c4cacf"),
  black: hex("17181b"),
  bill: hex("dcb83a"),
  leg: hex("d8c04a"),
  eye: hex("d9c86a"),
};
const gull: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.6) * 0.05 - 0.025;
  if (part === "body")
    return shaded(mix(W.white, W.mantle, (1 - soft(0.16, 0.24, down)) * soft(-0.13, -0.11, along)), grain);
  if (part === "neck") return shaded(W.white, grain);
  if (part === "head")
    return along > 0.0405
      ? Math.abs(along - 0.067) < 0.0035
        ? W.black
        : W.bill
      : eye(shaded(W.white, grain), along, down, [0.029, 0.37], 0.0036, W.eye);
  if (part === "leg") return along < 0.3 ? W.white : W.leg;
  if (part === "under") return along > 0.86 ? W.black : mix(W.white, W.shade, soft(0.5, 0.9, down));
  const tip = soft(0.72, 0.76, along + down * 0.05),
    spots = 1 - soft(0.012, 0.02, Math.hypot(along - 0.93, (down - 0.4) * 0.1));
  return shaded(
    mix(
      mix(
        mix(W.mantle, W.rim, feathers(along * 0.5, (1 - down) * 0.12, 0.024, 0.02).rim * 0.5),
        W.white,
        soft(0.88, 0.93, down) * (1 - tip),
      ),
      mix(W.black, W.white, spots),
      tip,
    ),
    grain,
  );
};
const P = {
  grey: hex("8b929b"),
  light: hex("aab0b6"),
  dark: hex("50565f"),
  band: hex("24262b"),
  green: hex("3d6353"),
  purple: hex("65496f"),
  feet: hex("b4524a"),
  cere: hex("e2dfda"),
  eye: hex("d8702c"),
  pale: hex("d3d6d8"),
};
const pigeon: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.6) * 0.08 - 0.04;
  if (part === "body")
    return shaded(
      mix(
        mix(P.light, P.grey, soft(0.3, 0.6, down)),
        P.band,
        soft(-0.138, -0.143, along) * (1 - soft(-0.165, -0.16, along) < 0.5 ? 1 : 0.2),
      ),
      grain,
    );
  if (part === "neck")
    return shaded(
      mix(
        mix(P.purple, P.green, soft(0.1, 0.9, noise(px * 0.04, py * 0.012) * 0.7 + along * 9 - 0.15)),
        P.dark,
        soft(0.05, 0.062, along),
      ),
      grain,
    );
  if (part === "head")
    return along > 0.029
      ? along < 0.034
        ? P.cere
        : P.band
      : eye(shaded(P.dark, grain), along, down, [0.018, 0.38], 0.0031, P.eye);
  if (part === "leg") return along < 0.3 ? P.grey : P.feet;
  if (part === "under") return mix(P.pale, P.grey, soft(0.7, 1, along) * 0.6);
  const bars =
    Math.max(
      1 - soft(0.035, 0.05, Math.abs(down - 0.84)),
      (1 - soft(0.03, 0.045, Math.abs(down - 0.62))) * soft(0.08, 0.12, along),
    ) *
    (1 - soft(0.42, 0.5, along));
  return shaded(
    mix(
      mix(P.light, mix(P.dark, P.light, vanes(along, down, 18) * 0.5), soft(0.6, 0.72, along + down * 0.1)),
      P.band,
      bars,
    ),
    grain,
  );
};

interface Fur {
  back: Rgb;
  side: Rgb;
  belly: Rgb;
  tail: Rgb;
  rim: Rgb;
  ear: Rgb;
  foot: Rgb;
  ring: Rgb;
}
const squirrel =
  ({ back, side, belly, tail, rim, ear, foot, ring }: Fur): Paint =>
  ({ part, along, down, px, py }) => {
    const hair = noise(px * 0.35, py * 0.9) * 0.3 - 0.15;
    if (part === "tail") return shaded(mix(tail, rim, soft(0.5, 0.9, noise(px * 0.9, py * 0.3)) * 0.7), hair);
    if (part === "body" || part === "neck")
      return shaded(mix(mix(back, side, soft(0.2, 0.5, down)), belly, soft(0.62, 0.74, down + hair * 0.1)), hair);
    if (part === "head")
      return along > 0.0475
        ? foot
        : eye(
            shaded(mix(mix(back, side, soft(0.15, 0.4, down)), belly, soft(0.6, 0.72, down)), hair),
            along,
            down,
            [0.0225, 0.36],
            0.0042,
            ring,
          );
    if (part === "leg") return shaded(mix(side, foot, soft(0.5, 0.9, along)), hair);
    return shaded(part === "over" ? back : ear, hair);
  };
const furs: Record<"grey" | "black", Fur> = {
  grey: {
    back: hex("7d7263"),
    side: hex("8d7a62"),
    belly: hex("ded8cc"),
    tail: hex("6f665b"),
    rim: hex("d8d3c8"),
    ear: hex("a8917a"),
    foot: hex("8f8376"),
    ring: hex("cfc4b2"),
  },
  black: {
    back: hex("1e1a18"),
    side: hex("292220"),
    belly: hex("33291f"),
    tail: hex("1b1716"),
    rim: hex("3a2e27"),
    ear: hex("3b2f2a"),
    foot: hex("1a1716"),
    ring: hex("3a3029"),
  },
};
const H = {
  back: hex("6f7f8f"),
  rim: hex("94a1ad"),
  dark: hex("39434e"),
  pale: hex("c9cbc8"),
  white: hex("eceae4"),
  black: hex("1b1e23"),
  buff: hex("a79b8e"),
  bill: hex("c9a24a"),
  top: hex("5d5a4c"),
  thigh: hex("8a5a3e"),
  leg: hex("5b5548"),
  eye: hex("e6c84a"),
};
const heron: Paint = ({ part, along, down, px, py }) => {
  const grain = noise(px * 0.35, py * 0.6) * 0.08 - 0.04,
    streaks = soft(0.52, 0.62, noise(px * 0.05, py * 0.5));
  if (part === "body")
    return shaded(
      mix(
        mix(H.back, H.rim, feathers(along, down * 0.22, 0.04, 0.026).rim * 0.6),
        mix(H.white, H.dark, streaks * 0.8),
        soft(0.58, 0.74, down),
      ),
      grain,
    );
  if (part === "neck")
    return shaded(
      mix(mix(H.buff, H.pale, soft(0.3, 0.7, down)), mix(H.white, H.black, streaks), soft(0.74, 0.84, down)),
      grain,
    );
  if (part === "head")
    return along > 0.071
      ? mix(H.top, H.bill, soft(0.3, 0.5, down))
      : eye(
          shaded(
            mix(
              H.white,
              H.black,
              soft(0.1, 0.15, down) * (1 - soft(0.29, 0.34, down)) * (1 - soft(0.05, 0.062, along)),
            ),
            grain,
          ),
          along,
          down,
          [0.056, 0.4],
          0.0056,
          H.eye,
        );
  if (part === "leg") return along < 0.16 ? H.thigh : H.leg;
  if (part === "under") return shaded(mix(H.back, H.dark, soft(0.35, 0.7, down)), grain);
  return shaded(
    mix(
      mix(H.back, H.rim, feathers(along * 0.9, (1 - down) * 0.25, 0.045, 0.034).rim * 0.6),
      H.dark,
      Math.max(soft(0.62, 0.74, along), soft(0.66, 0.78, down)) * 0.9,
    ),
    grain,
  );
};
const F = { black: hex("191615"), white: hex("ece6da"), pink: hex("a98474") };
const furry = (px: number, py: number): number => noise(px * 0.35, py * 0.9) * 0.3 - 0.15;
const R = {
  back: hex("5f574d"),
  side: hex("7d7468"),
  belly: hex("9b9184"),
  ring: hex("26211e"),
  light: hex("a89d8d"),
  mask: hex("1b1817"),
  white: hex("ddd6c9"),
  foot: hex("3a332e"),
};
const raccoon: Paint = ({ part, along, down, px, py }) => {
  const hair = furry(px, py);
  if (part === "tail")
    return shaded(
      mix(
        R.light,
        R.ring,
        Math.max(soft(0.35, 0.65, 0.5 + 0.5 * Math.sin((along * TAU) / 0.052 + 1.2)), soft(0.225, 0.235, along)),
      ),
      hair,
    );
  if (part === "body" || part === "neck")
    return shaded(mix(mix(R.back, R.side, soft(0.15, 0.5, down)), R.belly, soft(0.62, 0.8, down)), hair);
  if (part === "head") {
    if (along > 0.111) return F.black;
    const mask =
        soft(0.028, 0.038, along) *
        (1 - soft(0.074, 0.084, along)) *
        soft(0.24, 0.3, down) *
        (1 - soft(0.56, 0.64, down)),
      brow = soft(0.03, 0.045, along) * soft(0.1, 0.16, down) * (1 - soft(0.24, 0.3, down)),
      muzzle = soft(0.068, 0.082, along) * soft(0.14, 0.24, down);
    return eye(
      shaded(
        mix(
          mix(mix(R.side, R.white, Math.max(brow, soft(0.6, 0.68, down) * 0.7)), R.white, muzzle),
          R.mask,
          Math.max(mask, soft(0.06, 0.08, along) * (1 - soft(0.08, 0.14, down))),
        ),
        hair * 0.6,
      ),
      along,
      down,
      [0.056, 0.36],
      0.0066,
      R.mask,
    );
  }
  if (part === "leg") return shaded(mix(R.side, R.foot, soft(0.3, 0.7, along)), hair);
  return part === "over" ? shaded(mix(R.side, R.white, soft(0.62, 0.8, along)), hair) : mix(R.ring, R.light, 0.5);
};
const skunk: Paint = ({ part, along, down, px, py }) => {
  const hair = furry(px, py),
    fur = mix(F.black, hex("2a2522"), 0.5 + hair),
    rag = (noise(px * 0.12, py * 0.3) - 0.5) * 0.07;
  if (part === "tail")
    return shaded(
      mix(
        fur,
        F.white,
        Math.max(soft(0.5, 0.62, noise(px * 0.1, py * 0.45)) * 0.75, soft(0.25, 0.28, along)) *
          (1 - soft(0.45, 0.6, down) * 0.6),
      ),
      hair * 0.5,
    );
  if (part === "body") {
    const middle = 0.2 * (1 - soft(0.02, 0.12, along));
    return shaded(mix(fur, F.white, 1 - soft(0.055, 0.085, Math.abs(down - middle) + rag)), hair * 0.5);
  }
  if (part === "neck") return shaded(mix(fur, F.white, 1 - soft(0.17, 0.22, down + rag)), hair * 0.5);
  if (part === "head")
    return along > 0.078
      ? F.pink
      : eye(
          shaded(
            mix(fur, F.white, 1 - soft(along < 0.014 ? 0.16 : 0.045, along < 0.014 ? 0.2 : 0.075, down)),
            hair * 0.5,
          ),
          along,
          down,
          [0.043, 0.36],
          0.0042,
          hex("3b332e"),
        );
  return fur;
};
const X = {
  back: hex("a8541f"),
  side: hex("c4702f"),
  white: hex("eee6d8"),
  black: hex("1f1916"),
  grey: hex("6b5a4c"),
  eye: hex("c98f3a"),
};
const fox: Paint = ({ part, along, down, px, py }) => {
  const hair = furry(px, py),
    own = mix(X.back, X.side, soft(0.15, 0.5, down));
  if (part === "tail")
    return shaded(
      mix(
        mix(own, X.grey, soft(0.45, 0.7, noise(px * 0.2, py * 0.5)) * 0.55),
        X.white,
        soft(0.325, 0.345, along + hair * 0.03),
      ),
      hair,
    );
  if (part === "body") return shaded(mix(own, X.white, soft(0.78, 0.88, down + hair * 0.1)), hair);
  if (part === "neck") return shaded(mix(own, X.white, soft(0.56, 0.68, down + hair * 0.1)), hair);
  if (part === "head")
    return along > 0.152
      ? F.black
      : eye(
          shaded(
            mix(own, X.white, Math.max(soft(0.55, 0.64, down), soft(0.085, 0.1, along) * soft(0.36, 0.46, down))),
            hair * 0.7,
          ),
          along,
          down,
          [0.074, 0.33],
          0.0058,
          X.eye,
        );
  if (part === "leg") return shaded(mix(X.side, X.black, soft(0.36, 0.5, along)), hair);
  return part === "over" ? mix(X.side, X.black, soft(0.3, 0.55, along)) : X.white;
};
const B = {
  back: hex("79664f"),
  side: hex("93805f"),
  nape: hex("9c6b3f"),
  white: hex("ece7dd"),
  foot: hex("a8957a"),
  ear: hex("b79a86"),
  ring: hex("d9cbb0"),
};
const rabbit: Paint = ({ part, along, down, px, py }) => {
  const hair = furry(px, py) * 1.3,
    own = mix(mix(B.back, B.side, soft(0.15, 0.5, down)), F.black, soft(0.62, 0.78, noise(px * 0.6, py * 0.8)) * 0.35);
  if (part === "tail") return shaded(mix(B.back, B.white, soft(0.16, 0.26, 1 - down)), hair * 0.5);
  if (part === "body") return shaded(mix(own, B.white, soft(0.7, 0.8, down)), hair);
  if (part === "neck")
    return shaded(mix(mix(own, B.nape, 1 - soft(0.2, 0.36, down)), B.white, soft(0.82, 0.9, down)), hair);
  if (part === "head")
    return along > 0.074
      ? B.ear
      : eye(shaded(mix(own, B.white, soft(0.66, 0.76, down)), hair * 0.7), along, down, [0.035, 0.36], 0.0062, B.ring);
  if (part === "leg") return shaded(mix(B.side, B.foot, soft(0.4, 0.8, along)), hair);
  return part === "over" ? shaded(mix(B.back, F.black, soft(0.86, 0.98, along) * 0.6), hair) : B.ear;
};
const V = {
  back: hex("4a2f1d"),
  side: hex("5f3f28"),
  belly: hex("6b4c34"),
  scale: hex("37322f"),
  rim: hex("56504b"),
  foot: hex("2e2723"),
};
const beaver: Paint = ({ part, along, down, px, py }) => {
  const hair = furry(px, py) * 1.4,
    own = mix(mix(V.back, V.side, soft(0.15, 0.5, down)), V.belly, soft(0.65, 0.85, down));
  if (part === "tail")
    return mix(
      shaded(own, hair),
      mix(V.scale, V.rim, feathers(along, down * 0.16, 0.012, 0.012).rim),
      soft(0.045, 0.06, along),
    );
  if (part === "body" || part === "neck") return shaded(own, hair);
  if (part === "head")
    return along > 0.1465
      ? F.black
      : eye(
          shaded(mix(own, V.belly, soft(0.08, 0.12, along) * 0.7), hair * 0.8),
          along,
          down,
          [0.075, 0.33],
          0.0052,
          V.back,
        );
  return part === "leg" ? mix(V.side, V.foot, soft(0.3, 0.6, along)) : V.back;
};
export const E = {
  back: hex("8a5f3d"),
  side: hex("a4754b"),
  white: hex("efe8db"),
  nose: hex("1c1816"),
  leg: hex("a57c56"),
  ear: hex("d6c6b2"),
  ring: hex("dccbb0"),
};
/** The big ones: their colours, how dark the neck is, where the eye sits and where the nose begins. */
interface Hide {
  back: Rgb;
  side: Rgb;
  belly: Rgb;
  neck: Rgb;
  leg: Rgb;
  hoof: Rgb;
  muzzle: Rgb;
  nose: Rgb;
  ring: Rgb;
  ear: Rgb;
  eye: readonly [along: number, down: number, r: number];
  muzzles: number;
  noses: number /** Behind this a pale rump begins. */;
  rump?: readonly [at: number, rgb: Rgb];
  coarse: number;
}
export const HORN = hex("7d6547"),
  TIP = hex("d8c8a6");
const hide =
  (h: Hide): Paint =>
  ({ part, along, down, px, py }) => {
    const hair = furry(px, py) * h.coarse,
      own = mix(mix(h.back, h.side, soft(0.1, 0.45, down)), h.belly, soft(0.74, 0.92, down));
    if (part === "tail") return shaded(h.back, hair);
    if (part === "body")
      return shaded(
        mix(
          mix(own, h.neck, soft(0.3, 0.75, along) * 0.6),
          h.rump?.[1] ?? own,
          h.rump
            ? (1 - soft(h.rump[0] - 0.05, h.rump[0] + 0.03, along + hair * 0.1)) * (1 - soft(0.62, 0.74, down))
            : 0,
        ),
        hair,
      );
    if (part === "neck") return shaded(mix(h.neck, h.back, (1 - soft(0.05, 0.3, down)) * 0.4), hair);
    if (part === "head")
      return along > h.noses
        ? mix(h.nose, h.muzzle, down > 0.75 ? 0.5 : 0)
        : eye(
            shaded(
              mix(mix(h.neck, h.side, 0.45), h.muzzle, soft(h.muzzles - 0.03, h.muzzles + 0.03, along)),
              hair * 0.7,
            ),
            along,
            down,
            [h.eye[0], h.eye[1]],
            h.eye[2],
            h.ring,
          );
    if (part === "leg") return along > 0.9 ? h.hoof : shaded(mix(h.side, h.leg, soft(0.25, 0.55, along)), hair);
    return part === "over" ? shaded(h.back, hair) : mix(h.ear, h.back, soft(0.75, 0.95, along));
  };
const hides: Record<"bear", Hide> = {
  bear: {
    back: hex("151312"),
    side: hex("1a1716"),
    belly: hex("1c1917"),
    neck: hex("161413"),
    leg: hex("141211"),
    hoof: hex("0d0c0b"),
    muzzle: hex("6f5439"),
    nose: hex("0d0b0b"),
    ring: hex("7a5c3e"),
    ear: hex("2a2421"),
    eye: [0.125, 0.3, 0.0125],
    muzzles: 0.215,
    noses: 0.318,
    coarse: 1.5,
  },
};
/** Small birds and the crow: above, below, on the wing and at the head, in metres from the back of the skull. */
interface Plumes {
  back: Rgb;
  belly: Rgb;
  breast: Rgb;
  wing: Rgb;
  quill: Rgb;
  bar?: Rgb;
  cap: Rgb;
  cheek: Rgb;
  bib: Rgb;
  bill: Rgb;
  leg: Rgb;
  ring: Rgb;
  beak: number;
  eye: readonly [along: number, down: number, r: number];
  tail?: Rgb;
  necklace?: Rgb;
  gloss?: number;
}
const plumed =
  (k: Plumes): Paint =>
  ({ part, along, down, px, py }) => {
    const grain = (noise(px * 0.35, py * 0.9) * 0.16 - 0.08) * (1 + (k.gloss ?? 0));
    if (part === "body")
      return shaded(
        mix(
          k.tail && along < -0.6 * k.beak * 4 ? k.tail : k.back,
          mix(k.belly, k.breast, soft(-0.02, 0.02, (along / k.beak) * 0.03)),
          soft(0.42, 0.58, down),
        ),
        grain,
      );
    if (part === "neck")
      return shaded(
        mix(k.necklace && down > 0.1 ? k.necklace : k.cap, k.breast, soft(0.4, 0.56, down) * (k.necklace ? 0.2 : 1)),
        grain,
      );
    if (part === "head") {
      if (along > k.beak) return k.bill;
      const face = mix(k.cap, k.cheek, soft(0.36, 0.44, down));
      return eye(
        shaded(mix(face, k.bib, soft(0.66, 0.76, down)), grain),
        along,
        down,
        [k.eye[0], k.eye[1]],
        k.eye[2],
        k.ring,
      );
    }
    if (part === "leg") return k.leg;
    if (part === "under") return mix(k.belly, k.quill, soft(0.5, 0.95, down) * 0.5);
    const flight = soft(0.5, 0.66, along + down * 0.1),
      bars = k.bar
        ? soft(0.8, 1, Math.abs(((along * 13) % 1) - 0.5) * 2) * soft(0.3, 0.4, down) +
          soft(0.5, 0.54, down) * (1 - soft(0.6, 0.64, down)) * 0.8
        : 0;
    return shaded(
      mix(mix(k.wing, mix(k.quill, k.wing, vanes(along, down, 20) * 0.5), flight), k.bar ?? k.wing, Math.min(1, bars)),
      grain,
    );
  };
const INK = hex("131419"),
  SNOW = hex("e9e6df");
const plumes: Record<"crow" | "jay" | "red" | "tan" | "robin" | "chickadee", Plumes> = {
  crow: {
    back: INK,
    belly: INK,
    breast: hex("17181e"),
    wing: hex("15161d"),
    quill: hex("0d0e12"),
    cap: INK,
    cheek: INK,
    bib: INK,
    bill: hex("0c0c0d"),
    leg: hex("121212"),
    ring: hex("1d1b1a"),
    beak: 0.045,
    eye: [0.028, 0.36, 0.0046],
    gloss: 1,
  },
  jay: {
    back: hex("5b7fb4"),
    belly: hex("dcdad5"),
    breast: hex("bdbcbd"),
    wing: hex("3f74be"),
    quill: hex("27549c"),
    bar: SNOW,
    cap: hex("4e79b6"),
    cheek: hex("dfe1e4"),
    bib: hex("d9d9d9"),
    bill: INK,
    leg: hex("262527"),
    ring: hex("8f9db0"),
    beak: 0.0265,
    eye: [0.0165, 0.4, 0.003],
    necklace: hex("26262c"),
  },
  red: {
    back: hex("9c2c22"),
    belly: hex("c42b1c"),
    breast: hex("cd2a1a"),
    wing: hex("93302a"),
    quill: hex("6d2622"),
    cap: hex("c62a1b"),
    cheek: hex("cf2a1a"),
    bib: hex("1c1212"),
    bill: hex("d8562c"),
    leg: hex("5a3a30"),
    ring: hex("3a1512"),
    beak: 0.0195,
    eye: [0.0125, 0.42, 0.0026],
  },
  tan: {
    back: hex("8f7d66"),
    belly: hex("c0a37d"),
    breast: hex("c49f74"),
    wing: hex("8d5a45"),
    quill: hex("7a4438"),
    cap: hex("a4694f"),
    cheek: hex("b39572"),
    bib: hex("3b2f2a"),
    bill: hex("d8662f"),
    leg: hex("5a3a30"),
    ring: hex("6d5a48"),
    beak: 0.0195,
    eye: [0.0125, 0.42, 0.0026],
  },
  robin: {
    back: hex("5c564e"),
    belly: hex("c1602c"),
    breast: hex("c65f28"),
    wing: hex("575149"),
    quill: hex("3d3934"),
    cap: hex("26231f"),
    cheek: hex("2b2824"),
    bib: hex("4a4038"),
    bill: hex("d3a137"),
    leg: hex("5e5046"),
    ring: hex("d8d4ca"),
    beak: 0.0225,
    eye: [0.0145, 0.36, 0.0028],
  },
  chickadee: {
    back: hex("8a877c"),
    belly: hex("d9c3a2"),
    breast: hex("e4e0d6"),
    wing: hex("7a7b7c"),
    quill: hex("44464a"),
    cap: INK,
    cheek: SNOW,
    bib: INK,
    bill: hex("151515"),
    leg: hex("3f4246"),
    ring: INK,
    beak: 0.0145,
    eye: [0.0098, 0.35, 0.0021],
  },
};
export const COATS = Object.keys(list) as (keyof typeof list)[];
const coats: Record<keyof typeof list, Paint> = {
  goose,
  gosling,
  drake,
  hen,
  duckling,
  gull,
  pigeon,
  "grey squirrel": squirrel(furs.grey),
  "black squirrel": squirrel(furs.black),
  heron,
  raccoon,
  skunk,
  fox,
  rabbit,
  beaver,
  "black bear": hide(hides.bear),
  crow: plumed(plumes.crow),
  "blue jay": plumed(plumes.jay),
  cardinal: plumed(plumes.red),
  "cardinal hen": plumed(plumes.tan),
  robin: plumed(plumes.robin),
  chickadee: plumed(plumes.chickadee),
};
/** What lies at a dot of the picture. */
export const spotAt = (kind: Kind, u: number, v: number, px: number, py: number): Spot => {
  const { body, neck, head, tail } = shapes[kind],
    from = body[0][0],
    to = body[body.length - 1][0],
    tip = head[head.length - 1][0],
    down = Math.min(1, v * 2),
    start = tail ? BANDS.tail : 0;
  if (v >= 0.9) return { part: "leg", along: u, down: v < 0.945 ? 0 : 1, px, py };
  if (v >= 0.5)
    return {
      part: v < 0.7 ? "over" : "under",
      along: (u - 0.01) / 0.98,
      down: Math.max(0, Math.min(1, (v - (v < 0.7 ? 0.51 : 0.71)) / 0.18)),
      px,
      py,
    };
  if (tail && u < start) return { part: "tail", along: longOf(tail) * (1 - u / start), down, px, py };
  if (u < BANDS.body)
    return { part: "body", along: from + ((to - from) * (u - start)) / (BANDS.body - start), down, px, py };
  return u < BANDS.neck
    ? { part: "neck", along: (longOf(neck) * (u - BANDS.body)) / (BANDS.neck - BANDS.body), down, px, py }
    : { part: "head", along: (tip * (u - BANDS.neck)) / (1 - BANDS.neck), down, px, py };
};
export const SIZE = 512;
export const painted = (coat: keyof typeof list): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(SIZE * SIZE * 3),
    paint = coats[coat],
    kind = list[coat] as Kind;
  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1)
      out.set(
        paint(spotAt(kind, (x + 0.5) / SIZE, (y + 0.5) / SIZE, x, y)).map((v) => v * 255),
        (y * SIZE + x) * 3,
      );
  return out;
};
