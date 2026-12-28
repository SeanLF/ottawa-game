export type Edge = [ax: number, ay: number, bx: number, by: number];

export interface Run {
  ax: number;
  ay: number;
  tx: number;
  ty: number;
  long: number;
  from: number;
  narrow: boolean;
}

export const NARROW = 100;
const ONE = 2.2,
  MOST = 4,
  PROBE = 0.25,
  OPEN = 3.4,
  EASE = 4,
  ALIKE = 0.9;

const key = (x: number, y: number): string => `${Math.round(x * 100)},${Math.round(y * 100)}`;

const ordered = (edges: Edge[]): Edge[][] => {
  const starts = new Map(edges.map((e) => [key(e[0], e[1]), e])),
    ended = new Set(edges.map((e) => key(e[2], e[3]))),
    used = new Set<Edge>(),
    chains: Edge[][] = [];
  const heads = [...edges.filter((e) => !ended.has(key(e[0], e[1]))), ...edges];
  for (const head of heads) {
    const chain: Edge[] = [];
    for (let e: Edge | undefined = head; e && !used.has(e); e = starts.get(key(e[2], e[3]))) {
      used.add(e);
      chain.push(e);
    }
    if (chain.length) chains.push(chain);
  }
  return chains;
};

const narrowAt = ([ax, ay, bx, by]: Edge, long: number, walk: (x: number, y: number) => number): boolean => {
  const x = (ax + bx) / 2,
    y = (ay + by) / 2,
    ix = -(by - ay) / long,
    iy = (bx - ax) / long;
  for (let d = PROBE; d <= MOST; d += PROBE) if (walk(x + ix * d, y + iy * d) < 0) return d <= ONE;
  return false;
};

const eased = (chain: Edge[], k: number): [number, number] => {
  const [ax, ay, bx, by] = chain[k],
    long = Math.hypot(bx - ax, by - ay);
  let tx = 0,
    ty = 0;
  for (const [x, y, u, v] of chain.slice(Math.max(0, k - EASE), k + EASE + 1))
    if ((u - x) * (bx - ax) + (v - y) * (by - ay) > ALIKE * long * Math.hypot(u - x, v - y)) {
      tx += u - x;
      ty += v - y;
    }
  const size = Math.hypot(tx, ty);
  return [tx / size, ty / size];
};

export const bearing = (list: Run[]): number => {
  let x = 0,
    y = 0;
  for (const { tx, ty, long } of list) {
    const turned = Math.atan2(ty, tx) * 4;
    x += Math.cos(turned) * long;
    y += Math.sin(turned) * long;
  }
  return Math.atan2(y, x) / 4;
};

export const runs = (edges: Edge[], walk: (x: number, y: number) => number): Run[] =>
  ordered(edges.filter(([ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay) > 0.02)).flatMap((chain) => {
    const [x, y, u, v] = chain[0],
      lead = Math.hypot(u - x, v - y);
    let from = (x * (u - x) + y * (v - y)) / lead;
    return chain.map((edge, k) => {
      const [ax, ay, bx, by] = edge,
        long = Math.hypot(bx - ax, by - ay),
        [tx, ty] = eased(chain, k),
        run = { ax, ay, tx, ty, long, from, narrow: narrowAt(edge, long, walk) };
      from += long;
      return run;
    });
  });

const nearest = (list: Run[], x: number, y: number): Run | null => {
  let best: Run | null = null,
    least = Infinity;
  for (const run of list) {
    const px = x - run.ax,
      py = y - run.ay,
      t = Math.max(0, Math.min(run.long, px * run.tx + py * run.ty)),
      dx = px - run.tx * t,
      dy = py - run.ty * t,
      far = dx * dx + dy * dy;
    if (far < least) {
      least = far;
      best = run;
    }
  }
  return best;
};

export const coordinates = (list: Run[], turn: number, corners: readonly number[]): number[] => {
  const [ax, ay, bx, by, cx, cy] = corners,
    mx = (ax + bx + cx) / 3,
    my = (ay + by + cy) / 3,
    run = nearest(list, mx, my),
    open = !run || (!run.narrow && Math.hypot(mx - run.ax, my - run.ay) > OPEN),
    cos = Math.cos(turn),
    sin = Math.sin(turn);
  return [0, 2, 4].flatMap((k) => {
    const x = corners[k],
      y = corners[k + 1];
    if (open) return [x * cos + y * sin, Math.abs(y * cos - x * sin)];
    const px = x - run.ax,
      py = y - run.ay,
      across = Math.abs(run.tx * py - run.ty * px);
    return [run.from + px * run.tx + py * run.ty, across + (run.narrow ? NARROW : 0)];
  });
};
