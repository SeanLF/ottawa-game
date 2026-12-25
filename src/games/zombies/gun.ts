export interface Gun { rounds: number; ready: number; filled: number | null; shot: number }
export interface Make { rounds: number; every: number; reloads: number }
export const loaded = ({ rounds }: Make): Gun => ({ rounds, ready: 0, filled: null, shot: -9 });
export const settle = (gun: Gun, make: Make, t: number): Gun => (gun.filled !== null && t >= gun.filled ? { ...gun, rounds: make.rounds, filled: null } : gun);
export const reload = (gun: Gun, make: Make, t: number): Gun => (gun.filled !== null || gun.rounds === make.rounds ? gun : { ...gun, filled: t + make.reloads });
export const fire = (gun: Gun, make: Make, t: number): { gun: Gun; bang: boolean } => {
  const now = settle(gun, make, t);
  if (now.filled !== null || t < now.ready) return { gun: now, bang: false };
  if (now.rounds < 1) return { gun: reload(now, make, t), bang: false };
  const next = { ...now, rounds: now.rounds - 1, ready: t + make.every, shot: t };
  return { gun: next.rounds ? next : reload(next, make, t + make.every), bang: true };
};

export type Triple = readonly [number, number, number];
export interface Body { x: number; y: number; z: number; face: number; size: number; wide?: number; lean?: number }
export type Part = "head" | "body";
const LEAN = 0.24, HEAD = { high: 1.52, wide: 0.17 }, TRUNK = { low: 0.25, high: 1.3, wide: 0.27 };
const ball = (from: Triple, way: Triple, at: Triple, wide: number): number | null => {
  const d = at.map((v, k) => v - from[k]), along = d[0] * way[0] + d[1] * way[1] + d[2] * way[2], off = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - along ** 2;
  return along > 0 && off < wide * wide ? along - Math.sqrt(wide * wide - off) : null;
};
const post = (from: Triple, way: Triple, x: number, y: number, low: number, high: number, wide: number): number | null => {
  const flat = way[0] ** 2 + way[1] ** 2, dx = x - from[0], dy = y - from[1];
  if (flat < 1e-6) return null;
  const middle = (dx * way[0] + dy * way[1]) / flat, off = Math.abs(dx * way[1] - dy * way[0]) / Math.sqrt(flat);
  if (off > wide) return null;
  const t = middle - Math.sqrt((wide * wide - off * off) / flat), z = from[2] + way[2] * t;
  return t > 0 && z > low && z < high ? t : null;
};
export const struck = <T extends Body>(from: Triple, way: Triple, bodies: Iterable<T>, reach: number): { body: T; part: Part; far: number } | null => {
  let best: { body: T; part: Part; far: number } | null = null;
  for (const body of bodies) {
    const { x, y, z, face, size, wide: more = 1, lean = LEAN } = body, lx = Math.cos(face) * lean * size, ly = Math.sin(face) * lean * size;
    for (const [part, far] of [["head", ball(from, way, [x + lx, y + ly, z + HEAD.high * size], HEAD.wide * size * more)], ["body", post(from, way, x + lx * 0.4, y + ly * 0.4, z + TRUNK.low * size, z + TRUNK.high * size, TRUNK.wide * size * more)]] as const) if (far !== null && far < (best?.far ?? reach)) best = { body, part, far };
  }
  return best;
};
export const helped = (from: Triple, way: Triple, bodies: Iterable<Body>, cone: number, reach: number): Triple => {
  let best = cone, to = way;
  for (const { x, y, z, face, size, wide: more = 1 } of bodies) {
    const lx = Math.cos(face) * LEAN * size, ly = Math.sin(face) * LEAN * size;
    for (const [high, wide, lean] of [[HEAD.high, HEAD.wide, 1], [1.1, TRUNK.wide, 0.4], [0.7, TRUNK.wide, 0.4]]) {
      const d = [x + lx * lean - from[0], y + ly * lean - from[1], z + high * size - from[2]], far = Math.hypot(...d), along = (d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) / far, off = Math.acos(Math.min(1, along)) - Math.atan2(wide * size * more, far);
      if (far < reach && off < best) { best = off; to = [d[0] / far, d[1] / far, d[2] / far]; }
    }
  }
  return to;
};

export interface Spring { at: number; speed: number }
const STIFF = 230, DAMP = 25;
export const sprung = ({ at, speed }: Spring, dt: number): Spring => { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; let a = at, v = speed; for (let k = 0; k < n; k += 1) { v += (-STIFF * a - DAMP * v) * h; a += v * h; } return { at: a, speed: v }; };
