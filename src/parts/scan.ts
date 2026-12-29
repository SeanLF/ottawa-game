export interface Scanned {
  height?: number;
  rise?: number;
  measured?: number[];
  drawn?: boolean;
}

export const levelled = <T extends Scanned>(parts: T[]): T[] => {
  const groups = new Map<number, T[]>();
  for (const p of parts) {
    if (p.height === undefined || p.drawn) continue;
    groups.set(p.height, [...(groups.get(p.height) ?? []), p]);
  }
  const down = new Map<number, number>();
  for (const [height, group] of groups) {
    const tops = group.map((p) => p.measured?.[2]).filter((v): v is number => v !== undefined);
    if (!tops.length) continue;
    const top = Math.max(...tops);
    if (height > top + 2) down.set(height, height - (top + 1));
  }
  return parts.map((p) => {
    if (p.height === undefined || p.drawn) return p;
    const drop = down.get(p.height);
    if (drop === undefined) return p;
    return {
      ...p,
      height: p.height - drop,
      ...(p.rise !== undefined && { rise: Math.max(1, p.rise - drop) }),
    };
  });
};

export interface SlopePart {
  shape?: string;
  eaves?: number;
  high?: number;
  height?: number;
  rise?: number;
}
export interface Face {
  a: number[];
  b: number[];
  down: number[];
}

export const atEaves = <F extends Face>(part: SlopePart, w: F): { stone: F | null; roof: F | null } => {
  const eaves = part.eaves ?? (part.high ?? part.height ?? 0) - (part.rise ?? 0),
    top = Math.max(w.a[2], w.b[2]),
    single = ["skillion", "tilt"].includes((part.shape ?? "").toLowerCase());
  if (!single || top <= eaves + 0.05) return { stone: w, roof: null };
  if (Math.min(...w.down) >= eaves - 0.05) return { stone: null, roof: w };
  const cap = ([x, y, z]: number[]) => [x, y, Math.min(z, eaves)];
  return {
    stone: { ...w, a: cap(w.a), b: cap(w.b), down: w.down.map((z) => Math.min(z, eaves)) },
    roof: { ...w, down: w.down.map((z) => Math.max(z, eaves)) },
  };
};

export interface Outline {
  ring: number[][];
  holes?: number[][][];
}

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

interface At {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

const segments = (ring: number[][]): Seg[] =>
  ring.map(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length];
    return { ax, ay, bx, by };
  });

const inRing = (ring: number[][], x: number, y: number) => {
  let odd = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[k],
      [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};

const inOutline = (part: Outline, x: number, y: number) =>
  inRing(part.ring, x, y) && !(part.holes ?? []).some((h) => inRing(h, x, y));

const gap = (x: number, y: number, s: Seg) => {
  const dx = s.bx - s.ax,
    dy = s.by - s.ay,
    l2 = dx * dx + dy * dy;
  if (!l2) return Math.hypot(x - s.ax, y - s.ay);
  const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / l2));
  return Math.hypot(x - s.ax - t * dx, y - s.ay - t * dy);
};

const touches = (parts: Outline[], own: number, x: number, y: number) =>
  parts.some((part, q) => q !== own && (inOutline(part, x, y) || segments(part.ring).some((s) => gap(x, y, s) < 0.6)));

const matching = (parts: Outline[], own: number, at: At) =>
  parts.some((part, n) => {
    if (n === own) return false;
    return segments(part.ring).some((s) => {
      const dx = s.bx - s.ax,
        dy = s.by - s.ay,
        long = Math.hypot(dx, dy);
      if (long < 0.05) return false;
      if (Math.abs((dx / long) * at.ty - (dy / long) * at.tx) > 0.03) return false;
      return gap(at.x, at.y, s) <= 0.06;
    });
  });

const edgeOpen = (parts: Outline[], own: number, s: Seg) => {
  const long = Math.hypot(s.bx - s.ax, s.by - s.ay);
  if (long < 0.05) return false;
  const x = (s.ax + s.bx) / 2,
    y = (s.ay + s.by) / 2,
    at = { x, y, tx: (s.bx - s.ax) / long, ty: (s.by - s.ay) / long };
  return touches(parts, own, x, y) && !matching(parts, own, at);
};

export const openEdges = (parts: Outline[]): number =>
  parts.reduce((count, part, n) => count + segments(part.ring).filter((s) => edgeOpen(parts, n, s)).length, 0);
