import type { Node } from "three/webgpu";
import { vec2, vec3 } from "three/tsl";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type Shade = F | V2 | V3 | V4;

const part = (v: number): number => v - Math.floor(v);

export const hash = (x: number, y: number): number => {
  let a = (x * 0.1031) % 1,
    b = (y * 0.1031) % 1,
    c = a;
  if (a < 0) {
    a += 1;
    c += 1;
  }
  if (b < 0) b += 1;
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  const v = ((a + b) * c) % 1;
  return v < 0 ? v + 1 : v;
};

export const hash2 = (x: number, y: number): number => {
  const a = part(x * 0.1031),
    b = part(y * 0.1031),
    d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return part((a + b + 2 * d) * (a + d));
};

export const hash32 = (x: number, y: number): number => {
  const p = [x, y, x].map((v) => part(Math.fround(v * 0.1031))),
    d = p[0] * (p[1] + 33.33) + p[1] * (p[2] + 33.33) + p[2] * (p[0] + 33.33),
    [a, b, c] = p.map((v) => v + d);
  return part((a + b) * c);
};

const smoothOf = (h: (x: number, y: number) => number, x: number, y: number): number => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
};

export const smooth = (x: number, y: number): number => smoothOf(hash, x, y);

export const smooth2 = (x: number, y: number): number => smoothOf(hash2, x, y);

export const chance = (x: number, y = 0, salt = 0, more = 0): number => {
  const v =
    salt || more
      ? Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719 + more) * 43758.5453
      : Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export const chanceAbs = (x: number, y: number): number =>
  Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

export const grain = (x: number, y = 0, more = 0): number => {
  const v = Math.sin(x * 127.1 + y * 311.7 + more) * 43758.5453;
  return v - Math.floor(v);
};

export const smoothGrain = (x: number, y: number): number => smoothOf(grain, x, y);

export const grainMod = (x: number, y = 0, more = 0): number =>
  (Math.sin(x * 127.1 + y * 311.7 + more) * 43758.5453) % 1;

export const chanceMod = (x: number, y = 0, salt = 0, more = 0): number =>
  (salt || more
    ? Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719 + more) * 43758.5453
    : Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

export const speck = (x: number, y = 0, plus = 0, rate = 91.345): number => {
  const v = Math.sin(x * rate + y * 47.853 + plus) * 47453.5453;
  return v - Math.floor(v);
};

export const fraction = (own: number, salt: number): number => (own * salt) % 1;

export const dice = (seed: number, add = 11): (() => number) => {
  let s = seed;
  return () => (s = (s * 16807 + add) % 2147483647) / 2147483647;
};

export const diceOpen = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

export const diceWide = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

export const stipple = (x: number, y: number, k: number): number => {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(k + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const toss = (a: number, b: number, salt: number): number => {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(salt, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const hashText = (s: string): number => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
};

export const hashNode = (p: V2): F => {
  const q = vec3(p.x, p.y, p.x).mul(0.1031).fract(),
    d = q.dot(vec3(q.y, q.z, q.x).add(33.33)),
    a = q.add(d);
  return a.x.add(a.y).mul(a.z).fract() as F;
};

export const chanceNode = (p: V2): F => p.dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as F;

export const grainNode = (p: V2): F => p.x.mul(127.1).add(p.y.mul(311.7)).sin().mul(43758.5453).fract() as F;

export const sineNode = <T extends Shade>(x: T): T =>
  (x as unknown as { sin: () => { mul: (n: number) => { fract: () => T } } }).sin().mul(43758.5453).fract();

export const glintNode = <T extends Shade>(x: T): T =>
  (x as unknown as { sin: () => { mul: (n: number) => { fract: () => T } } }).sin().mul(47453.5453).fract();
