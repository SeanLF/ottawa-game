/** Packs an opaque picture into blocks of 4 x 4 dots that lie in 16 bytes, as ASTC of one part with two colours of 8 bits and 8 steps between them. The page needs it for the air photos: offline they would be seven times larger to download, and the known packers for the browser are 1.5 MB of WebAssembly or need WebGPU. */
import { free } from "../draw/onecopy.ts";

export interface Level {
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}
const DOTS = 16,
  HEAD = 0x53 | (8 << 13),
  STEPS = 7,
  TURNS = 3;
const red = new Float32Array(DOTS),
  green = new Float32Array(DOTS),
  blue = new Float32Array(DOTS),
  step = new Uint8Array(DOTS),
  ends = new Float32Array(6),
  whole = new Int32Array(6);
const byte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0);
/** The two colours that lie best on the steps chosen before, by least squares. */
const refit = (): boolean => {
  let aa = 0,
    ab = 0,
    bb = 0,
    ar = 0,
    ag = 0,
    ab1 = 0,
    br = 0,
    bg = 0,
    bb1 = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const b = step[k] / STEPS,
      a = 1 - b;
    aa += a * a;
    ab += a * b;
    bb += b * b;
    ar += a * red[k];
    ag += a * green[k];
    ab1 += a * blue[k];
    br += b * red[k];
    bg += b * green[k];
    bb1 += b * blue[k];
  }
  const by = aa * bb - ab * ab;
  if (by < 1e-4) return false;
  ends[0] = (ar * bb - br * ab) / by;
  ends[1] = (ag * bb - bg * ab) / by;
  ends[2] = (ab1 * bb - bb1 * ab) / by;
  ends[3] = (br * aa - ar * ab) / by;
  ends[4] = (bg * aa - ag * ab) / by;
  ends[5] = (bb1 * aa - ab1 * ab) / by;
  return true;
};
const choose = (): void => {
  for (let q = 0; q < 6; q += 1) whole[q] = byte(ends[q]);
  const x = whole[3] - whole[0],
    y = whole[4] - whole[1],
    z = whole[5] - whole[2],
    long = x * x + y * y + z * z,
    by = long ? STEPS / long : 0;
  for (let k = 0; k < DOTS; k += 1) {
    const s = ((red[k] - whole[0]) * x + (green[k] - whole[1]) * y + (blue[k] - whole[2]) * z) * by + 0.5;
    step[k] = s < 0 ? 0 : s > STEPS ? STEPS : s | 0;
  }
};
const block = (out: Uint32Array, o: number): void => {
  let r = 0,
    g = 0,
    b = 0;
  for (let k = 0; k < DOTS; k += 1) {
    r += red[k];
    g += green[k];
    b += blue[k];
  }
  r /= DOTS;
  g /= DOTS;
  b /= DOTS;
  let rr = 0,
    rg = 0,
    rb = 0,
    gg = 0,
    gb = 0,
    bb = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const x = red[k] - r,
      y = green[k] - g,
      z = blue[k] - b;
    rr += x * x;
    rg += x * y;
    rb += x * z;
    gg += y * y;
    gb += y * z;
    bb += z * z;
  }
  let x = 1,
    y = 1,
    z = 1;
  for (let t = 0; t < TURNS; t += 1) {
    const u = rr * x + rg * y + rb * z,
      v = rg * x + gg * y + gb * z,
      w = rb * x + gb * y + bb * z,
      l = Math.max(Math.abs(u), Math.abs(v), Math.abs(w));
    if (l < 1e-3) break;
    x = u / l;
    y = v / l;
    z = w / l;
  }
  const l = Math.sqrt(x * x + y * y + z * z);
  x /= l;
  y /= l;
  z /= l;
  let low = 0,
    high = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const s = (red[k] - r) * x + (green[k] - g) * y + (blue[k] - b) * z;
    if (s < low) low = s;
    if (s > high) high = s;
  }
  ends[0] = r + x * low;
  ends[1] = g + y * low;
  ends[2] = b + z * low;
  ends[3] = r + x * high;
  ends[4] = g + y * high;
  ends[5] = b + z * high;
  choose();
  if (refit()) choose();
  const turned = whole[3] + whole[4] + whole[5] < whole[0] + whole[1] + whole[2],
    a = turned ? 3 : 0,
    c = 3 - a,
    R0 = whole[a],
    G0 = whole[a + 1],
    B0 = whole[a + 2],
    R1 = whole[c],
    G1 = whole[c + 1],
    B1 = whole[c + 2];
  let top = 0,
    next = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const s = turned ? STEPS - step[k] : step[k];
    for (let q = 0; q < 3; q += 1)
      if ((s >> q) & 1) {
        const at = k * 3 + q;
        if (at < 32) top |= 1 << (31 - at);
        else next |= 1 << (63 - at);
      }
  }
  out[o] = HEAD | (R0 << 17) | (R1 << 25);
  out[o + 1] = (R1 >> 7) | (G0 << 1) | (G1 << 9) | (B0 << 17) | (B1 << 25);
  out[o + 2] = (B1 >> 7) | next;
  out[o + 3] = top;
};
export const astc = (rgba: Uint8Array, width: number, height: number): Uint8Array<ArrayBuffer> => {
  const across = Math.ceil(width / 4),
    down = Math.ceil(height / 4),
    out = new Uint32Array(across * down * 4);
  for (let v = 0; v < down; v += 1)
    for (let u = 0; u < across; u += 1) {
      for (let y = 0; y < 4; y += 1) {
        const row = Math.min(height - 1, v * 4 + y) * width;
        for (let x = 0; x < 4; x += 1) {
          const o = (row + Math.min(width - 1, u * 4 + x)) * 4,
            k = y * 4 + x;
          red[k] = rgba[o];
          green[k] = rgba[o + 1];
          blue[k] = rgba[o + 2];
        }
      }
      block(out, (v * across + u) * 4);
    }
  return new Uint8Array(out.buffer);
};
const FINE = 4095,
  light = Float32Array.from({ length: 256 }, (_, k) => {
    const c = k / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }),
  dark = Uint8Array.from({ length: FINE + 1 }, (_, k) => {
    const c = (k / FINE) ** 2;
    return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  });
/** The picture at half the size, mixed as light and not as numbers, which is what the chip does for a plain one. */
const half = (rgba: Uint8Array<ArrayBuffer>, width: number, height: number): Uint8Array<ArrayBuffer> => {
  const w = Math.max(1, width >> 1),
    h = Math.max(1, height >> 1),
    out = new Uint8Array(w * h * 4),
    right = width > 1 ? 4 : 0,
    below = height > 1 ? width * 4 : 0;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const o = (y * 2 * width + x * 2) * 4,
        to = (y * w + x) * 4;
      for (let q = 0; q < 3; q += 1)
        out[to + q] =
          dark[
            (Math.sqrt(
              (light[rgba[o + q]] +
                light[rgba[o + right + q]] +
                light[rgba[o + below + q]] +
                light[rgba[o + right + below + q]]) /
                4,
            ) *
              FINE +
              0.5) |
              0
          ];
      out[to + 3] = 255;
    }
  return out;
};
/** The packed picture with all its smaller ones, down to one dot. The plain picture is gone afterwards. */
export const levels = (rgba: Uint8Array<ArrayBuffer>, width: number, height: number): Level[] => {
  const all: Level[] = [];
  for (let from = rgba, w = width, h = height; ; ) {
    all.push({ data: astc(from, w, h), width: w, height: h });
    const last = w === 1 && h === 1,
      next = last ? from : half(from, w, h);
    free(from);
    if (last) return all;
    [from, w, h] = [next, Math.max(1, w >> 1), Math.max(1, h >> 1)];
  }
};
