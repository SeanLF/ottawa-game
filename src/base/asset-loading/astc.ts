import { free } from "../drawing/free-after-upload.ts";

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
const CLEAR_HEAD = 0x42 | (12 << 13),
  PARTS = [0, 21, 43, 64],
  THIRDS = 3;
const alpha = new Float32Array(DOTS),
  inks = [red, green, blue, alpha],
  mean = new Float32Array(4),
  axis = new Float32Array(4),
  turn = new Float32Array(4),
  from = new Float32Array(4),
  to = new Float32Array(4),
  lower = new Int32Array(4),
  upper = new Int32Array(4);
const along = (k: number, way: Float32Array): number =>
  (red[k] - mean[0]) * way[0] +
  (green[k] - mean[1]) * way[1] +
  (blue[k] - mean[2]) * way[2] +
  (alpha[k] - mean[3]) * way[3];
const settle = (): void => {
  let long = 0;
  for (let q = 0; q < 4; q += 1) {
    lower[q] = byte(from[q]);
    upper[q] = byte(to[q]);
    axis[q] = upper[q] - lower[q];
    long += axis[q] * axis[q];
  }
  const by = long ? THIRDS / long : 0;
  for (let k = 0; k < DOTS; k += 1) {
    let s = 0;
    for (let q = 0; q < 4; q += 1) s += (inks[q][k] - lower[q]) * axis[q];
    s = s * by + 0.5;
    step[k] = s < 0 ? 0 : s > THIRDS ? THIRDS : s | 0;
  }
};
const fitAgain = (): boolean => {
  let aa = 0,
    ab = 0,
    bb = 0;
  from.fill(0);
  to.fill(0);
  for (let k = 0; k < DOTS; k += 1) {
    const b = PARTS[step[k]] / 64,
      a = 1 - b;
    aa += a * a;
    ab += a * b;
    bb += b * b;
    for (let q = 0; q < 4; q += 1) {
      from[q] += a * inks[q][k];
      to[q] += b * inks[q][k];
    }
  }
  const by = aa * bb - ab * ab;
  if (by < 1e-4) return false;
  for (let q = 0; q < 4; q += 1) {
    const a = from[q],
      b = to[q];
    from[q] = (a * bb - b * ab) / by;
    to[q] = (b * aa - a * ab) / by;
  }
  return true;
};
const clearBlock = (out: Uint32Array, o: number): void => {
  for (let q = 0; q < 4; q += 1) {
    let sum = 0;
    for (let k = 0; k < DOTS; k += 1) sum += inks[q][k];
    mean[q] = sum / DOTS;
    axis[q] = q === 3 ? 1 : 0.5;
  }
  for (let t = 0; t <= TURNS; t += 1) {
    turn.fill(0);
    for (let k = 0; k < DOTS; k += 1) {
      const s = along(k, axis);
      for (let q = 0; q < 4; q += 1) turn[q] += s * (inks[q][k] - mean[q]);
    }
    const l = Math.hypot(turn[0], turn[1], turn[2], turn[3]);
    if (l < 1e-3) break;
    for (let q = 0; q < 4; q += 1) axis[q] = turn[q] / l;
  }
  const l = Math.hypot(axis[0], axis[1], axis[2], axis[3]);
  for (let q = 0; q < 4; q += 1) axis[q] /= l;
  let low = 0,
    high = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const s = along(k, axis);
    if (s < low) low = s;
    if (s > high) high = s;
  }
  for (let q = 0; q < 4; q += 1) {
    from[q] = mean[q] + axis[q] * low;
    to[q] = mean[q] + axis[q] * high;
  }
  settle();
  if (fitAgain()) settle();
  const turned = upper[0] + upper[1] + upper[2] < lower[0] + lower[1] + lower[2],
    a = turned ? upper : lower,
    b = turned ? lower : upper;
  let top = 0;
  for (let k = 0; k < DOTS; k += 1) {
    const s = turned ? THIRDS - step[k] : step[k];
    for (let q = 0; q < 2; q += 1) if ((s >> q) & 1) top |= 1 << (31 - k * 2 - q);
  }
  out[o] = CLEAR_HEAD | (a[0] << 17) | (b[0] << 25);
  out[o + 1] = (b[0] >> 7) | (a[1] << 1) | (b[1] << 9) | (a[2] << 17) | (b[2] << 25);
  out[o + 2] = (b[2] >> 7) | (a[3] << 1) | (b[3] << 9);
  out[o + 3] = top;
};
const hide = (): void => {
  let r = 0,
    g = 0,
    b = 0,
    all = 0;
  for (let k = 0; k < DOTS; k += 1) {
    r += red[k] * alpha[k];
    g += green[k] * alpha[k];
    b += blue[k] * alpha[k];
    all += alpha[k];
  }
  for (let k = 0; k < DOTS; k += 1)
    if (!alpha[k]) {
      red[k] = all ? r / all : 0;
      green[k] = all ? g / all : 0;
      blue[k] = all ? b / all : 0;
    }
};
export const astc = (rgba: Uint8Array, width: number, height: number): Uint8Array<ArrayBuffer> => {
  const across = Math.ceil(width / 4),
    down = Math.ceil(height / 4),
    out = new Uint32Array(across * down * 4);
  for (let v = 0; v < down; v += 1)
    for (let u = 0; u < across; u += 1) {
      let solid = true;
      for (let y = 0; y < 4; y += 1) {
        const row = Math.min(height - 1, v * 4 + y) * width;
        for (let x = 0; x < 4; x += 1) {
          const o = (row + Math.min(width - 1, u * 4 + x)) * 4,
            k = y * 4 + x;
          red[k] = rgba[o];
          green[k] = rgba[o + 1];
          blue[k] = rgba[o + 2];
          alpha[k] = rgba[o + 3];
          solid &&= rgba[o + 3] === 255;
        }
      }
      if (solid) block(out, (v * across + u) * 4);
      else {
        hide();
        clearBlock(out, (v * across + u) * 4);
      }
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
const mixed = (rgba: Uint8Array, at: number[], q: number, colour: boolean): number => {
  let sum = 0,
    all = 0;
  for (const o of at) {
    const by = rgba[o + 3] || 1e-3;
    sum += (colour ? light[rgba[o + q]] : rgba[o + q]) * by;
    all += by;
  }
  return colour ? dark[(Math.sqrt(sum / all) * FINE + 0.5) | 0] : byte(sum / all);
};
const half = (rgba: Uint8Array<ArrayBuffer>, width: number, height: number, colour: boolean) => {
  const w = Math.max(1, width >> 1),
    h = Math.max(1, height >> 1),
    out = new Uint8Array(w * h * 4),
    right = width > 1 ? 4 : 0,
    below = height > 1 ? width * 4 : 0,
    at = [0, 0, 0, 0];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const o = (y * 2 * width + x * 2) * 4,
        into = (y * w + x) * 4;
      at[0] = o;
      at[1] = o + right;
      at[2] = o + below;
      at[3] = o + right + below;
      for (let q = 0; q < 3; q += 1) out[into + q] = mixed(rgba, at, q, colour);
      out[into + 3] = byte((rgba[at[0] + 3] + rgba[at[1] + 3] + rgba[at[2] + 3] + rgba[at[3] + 3]) / 4);
    }
  return out;
};
export const levels = (
  rgba: Uint8Array<ArrayBuffer>,
  width: number,
  height: number,
  { colour = true, mips = true } = {},
): Level[] => {
  const all: Level[] = [];
  for (let from = rgba, w = width, h = height; ; ) {
    all.push({ data: astc(from, w, h), width: w, height: h });
    const last = !mips || (w === 1 && h === 1),
      next = last ? from : half(from, w, h, colour);
    free(from);
    if (last) return all;
    [from, w, h] = [next, Math.max(1, w >> 1), Math.max(1, h >> 1)];
  }
};
export const layered = (
  rgba: Uint8Array<ArrayBuffer>,
  width: number,
  height: number,
  tall: number,
  how: { colour?: boolean; mips?: boolean } = {},
): Level[] => {
  const many = height / tall,
    size = width * tall * 4;
  if (many === 1) return levels(rgba, width, height, how);
  const layers = Array.from({ length: many }, (_, k) => levels(rgba.slice(k * size, (k + 1) * size), width, tall, how));
  free(rgba);
  return layers[0].map(({ width, height, data }, m) => {
    const each = data.length,
      all = new Uint8Array(each * many);
    layers.forEach((layer, k) => {
      all.set(layer[m].data, k * each);
      free(layer[m].data);
    });
    return { data: all, width, height };
  });
};
