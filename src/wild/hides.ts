import sharp from "sharp";
import { E, hex, HORN, mix, noise, type Rgb, shaded, soft, TIP } from "./coats.ts";

/** Paints the pictures of the bodies in found.json for fit.ts, on the picture their maker laid out. */
export interface Point {
  at: [number, number, number];
  up: [number, number, number];
  uv: [number, number] /** How far along the neck, and how much of it is head. */;
  s: number;
  head: number;
  horn: boolean;
  pair: number;
  leg: number;
  tail: number;
}
/** `was` is the maker's own colour there, `grain` how much lighter than its surroundings that dot is. */
type Paint = (p: Point, was: Rgb, grain: number) => Rgb;
const hair = ([x, y, z]: readonly number[]): number =>
  noise(x * 110 + y * 60, y * 330 + z * 240) * 0.15 +
  noise(x * 240 + z * 90, z * 420 + y * 160) * 0.12 +
  noise(x * 9 + z * 7, y * 11) * 0.08 -
  0.175;
const ELK = {
  back: hex("7f6a50"),
  side: hex("93795a"),
  belly: hex("6b4d34"),
  neck: hex("55392a"),
  leg: hex("4a3526"),
  rump: hex("bfa880"),
  hoof: hex("171412"),
};
const elk: Paint = ({ at: [x, y, z], s, head, horn, tail }, was, grain) => {
  if (horn) return shaded(mix(HORN, TIP, soft(2.4, 2.85, y) * 0.6), grain - 1);
  const front = Math.max(soft(0.05, 0.4, s), soft(0.35, 0.75, x)),
    trunk = mix(mix(ELK.belly, ELK.side, soft(0.78, 0.98, y)), ELK.back, soft(1.15, 1.4, y));
  let own = mix(trunk, ELK.neck, front);
  own = mix(own, ELK.leg, soft(0.86, 0.6, y));
  own = mix(own, ELK.rump, soft(-1, -1.06, x - Math.abs(z) * 0.25) * soft(0.95, 1.05, y));
  if (tail > 0) own = ELK.rump;
  own = mix(own, ELK.hoof, soft(0.09, 0.05, y));
  const lit = was.map((v) => Math.min(1, v * 1.55)) as unknown as Rgb;
  return mix(shaded(own, (grain - 1) * 0.9), lit, head * 0.6);
};
const EYE = [0.535, 1.134, 0.079] as const,
  DEER = {
    back: hex("5c4735"),
    side: hex("765c45"),
    leg: hex("80664c"),
    eye: hex("120d0a"),
    lid: hex("2a1d14"),
    muzzle: hex("4a3a2e"),
  };
const deer: Paint = ({ at, up, s, head, horn, tail, leg }) => {
  const [x, y, z] = at,
    out = up[2] * Math.sign(z),
    h = hair(at);
  if (horn) return shaded(mix(HORN, TIP, soft(1.24, 1.5, y) * 0.75), h * 0.5);
  if (tail > 0.02) return shaded(mix(DEER.back, E.white, soft(0.15, -0.15, up[0])), h);
  let own = mix(DEER.side, DEER.back, soft(0.72, 0.9, y));
  own = mix(own, DEER.leg, soft(0.55, 0.4, y));
  own = mix(
    own,
    E.white,
    Math.max(
      soft(-0.35, -0.75, up[1]) * soft(0.7, 0.62, y) * soft(-0.5, -0.42, x) * (1 - soft(0.05, 0.2, x)),
      leg * soft(-0.1, -0.6, out) * soft(0.3, 0.42, y) * 0.8,
      soft(-0.545, -0.575, x) * soft(0.08, 0.04, Math.abs(z)) * soft(0.92, 0.88, y),
    ),
  );
  if (s > 0)
    own = mix(
      own,
      E.white,
      soft(0.2, 0.26, s) * (1 - head) * soft(0.05, 0.45, up[0] - up[1] * 0.3) * soft(0.07, 0.03, Math.abs(z)),
    );
  if (head > 0.5) {
    own = mix(own, DEER.back, soft(1.17, 1.22, y) * 0.6);
    own = mix(
      own,
      E.white,
      Math.max(soft(-0.2, -0.6, up[1]) * soft(1.09, 1.05, y), soft(0.6, 0.63, x) * soft(1.075, 1.045, y) * 0.75),
    );
    if (Math.abs(z) > 0.095 && y > 1.13 && x < 0.52)
      own = mix(own, E.ear, soft(0, 0.4, up[0]) * soft(0.225, 0.2, Math.abs(z)));
    own = mix(own, DEER.muzzle, soft(0.6, 0.66, x) * soft(1.05, 1.075, y) * 0.55);
    own = mix(own, E.nose, soft(0.676, 0.684, x) * soft(1.035, 1.045, y) * soft(0.024, 0.018, Math.abs(z)));
    const d = Math.hypot(x - EYE[0], y - EYE[1], Math.abs(z) - EYE[2]);
    own = mix(own, E.ring, soft(0.044, 0.034, d) * 0.4);
    own = mix(own, DEER.lid, soft(0.027, 0.023, d));
  }
  return y < 0.05 ? E.nose : shaded(own, h);
};
const paints: Record<string, Paint> = { elk, deer, moose: (_, was) => was };

/** One picture, square, in rows of three bytes. */
export const coated = async (
  coat: string,
  image: Uint8Array | null,
  points: readonly Point[],
  index: ArrayLike<number>,
  side: number,
): Promise<Buffer> => {
  const paint = paints[coat],
    flat = async (soften: boolean): Promise<Buffer | null> => {
      if (!image) return null;
      const s = sharp(image).removeAlpha().resize(side, side);
      return (soften ? s.blur(3) : s).raw().toBuffer();
    };
  const [was, around] = [await flat(false), await flat(true)],
    out = Buffer.alloc(side * side * 3),
    done = new Uint8Array(side * side),
    light = (b: Buffer, k: number): number => (b[k] * 0.3 + b[k + 1] * 0.59 + b[k + 2] * 0.11) / 255;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => points[index[t + j]]),
      [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((p) => [p.uv[0] * side, p.uv[1] * side]),
      area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const pad =
      (0.75 * Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - ax, cy - ay), Math.hypot(cx - bx, cy - by))) /
      Math.abs(area);
    for (
      let y = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1);
      y <= Math.min(side - 1, Math.ceil(Math.max(ay, by, cy)) + 1);
      y += 1
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1);
        x <= Math.min(side - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
        x += 1
      ) {
        const px = x + 0.5,
          py = y + 0.5,
          v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area,
          w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area,
          u = 1 - v - w,
          least = Math.min(u, v, w),
          dot = y * side + x;
        if (least < -pad || (least < 0 && done[dot] === 2)) continue;
        const blend = (f: (p: Point) => number): number => f(a) * u + f(b) * v + f(c) * w,
          k = dot * 3,
          at = [0, 1, 2].map((q) => blend((p) => p.at[q])) as Point["at"],
          up = [0, 1, 2].map((q) => blend((p) => p.up[q])) as Point["up"];
        const own: Rgb = was ? [was[k] / 255, was[k + 1] / 255, was[k + 2] / 255] : [0.5, 0.5, 0.5],
          grain = was && around ? Math.max(0.6, Math.min(1.5, (light(was, k) + 0.02) / (light(around, k) + 0.02))) : 1;
        paint(
          {
            at,
            up,
            uv: [px / side, py / side],
            s: blend((p) => p.s),
            head: blend((p) => p.head),
            horn: a.horn && b.horn && c.horn,
            pair: a.pair,
            leg: blend((p) => p.leg),
            tail: blend((p) => p.tail),
          },
          own,
          grain,
        ).forEach((n, q) => {
          out[k + q] = Math.max(0, Math.min(255, Math.round(n * 255)));
        });
        done[dot] = least < 0 ? 1 : 2;
      }
  }
  if (coat === "deer")
    for (let y = -20; y < 20; y += 1)
      for (let x = -20; x < 20; x += 1) {
        const dot = (Math.round(side * 0.9) + y) * side + side / 2 + x;
        DEER.eye.forEach((n, q) => {
          out[dot * 3 + q] = Math.round(n * 255);
        });
        done[dot] = 2;
      }
  for (let round = 0; round < 6; round += 1) {
    const was1 = done.slice();
    for (let y = 1; y < side - 1; y += 1)
      for (let x = 1; x < side - 1; x += 1) {
        const dot = y * side + x;
        if (was1[dot]) continue;
        const next = [dot - 1, dot + 1, dot - side, dot + side].find((n) => was1[n]);
        if (next !== undefined) {
          out.copyWithin(dot * 3, next * 3, next * 3 + 3);
          done[dot] = 1;
        }
      }
  }
  const mean = [0, 1, 2].map((q) => {
    let sum = 0,
      many = 0;
    for (let k = 0; k < done.length; k += 1)
      if (done[k]) {
        sum += out[k * 3 + q];
        many += 1;
      }
    return Math.round(sum / many);
  });
  for (let k = 0; k < done.length; k += 1) if (!done[k]) out.set(mean, k * 3);
  return out;
};
