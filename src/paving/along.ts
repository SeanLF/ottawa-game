export interface Flat {
  x: readonly number[];
  y: readonly number[];
  index: readonly number[];
}

interface Area {
  size: number;
  long: number;
  kerbs: number[];
}

const NARROW = 2.4,
  CITY = -0.532,
  NEAR = 0.11,
  STEP = Math.PI / 36,
  POSITIVE = 10000;

export const joined = (count: number, index: readonly number[]): ((v: number) => number) => {
  const up = new Uint32Array(count),
    root = (v: number): number => {
      let at = v;
      while (up[at] !== at) {
        up[at] = up[up[at]];
        at = up[at];
      }
      return at;
    };
  for (let i = 0; i < count; i++) up[i] = i;
  for (let k = 0; k < index.length; k += 3) {
    up[root(index[k + 1])] = root(index[k]);
    up[root(index[k + 2])] = root(index[k]);
  }
  return root;
};

const surveyed = (mesh: Flat, kerbs: readonly number[], root: (v: number) => number): Map<number, Area> => {
  const { x, y, index } = mesh,
    areas = new Map<number, Area>(),
    of = (v: number): Area => {
      const r = root(v),
        area = areas.get(r) ?? { size: 0, long: 0, kerbs: [] };
      areas.set(r, area);
      return area;
    };
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2];
    of(a).size += Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) / 2;
  }
  for (let k = 0; k < kerbs.length; k += 2) {
    const a = kerbs[k],
      b = kerbs[k + 1],
      area = of(a);
    area.kerbs.push(a, b);
    area.long += Math.hypot(x[b] - x[a], y[b] - y[a]);
  }
  return areas;
};

const heading = (mesh: Flat, edges: readonly number[], folds: number): number | null => {
  let x = 0,
    y = 0;
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i],
      b = edges[i + 1],
      ax = mesh.x[a],
      ay = mesh.y[a],
      bx = mesh.x[b],
      by = mesh.y[b];
    const long = Math.hypot(bx - ax, by - ay),
      turned = Math.atan2(by - ay, bx - ax) * folds;
    x += Math.cos(turned) * long;
    y += Math.sin(turned) * long;
  }
  return x || y ? Math.atan2(y, x) / folds : null;
};

const squared = (turn: number | null): number => {
  if (turn === null) return CITY;
  const off = turn - CITY,
    quarter = Math.PI / 2,
    rest = off - Math.round(off / quarter) * quarter;
  return Math.abs(rest) < NEAR ? CITY : Math.round(turn / STEP) * STEP;
};

const measured = ({ x, y }: Flat, edges: readonly number[]): Float64Array => {
  const starts = new Map<number, number>(),
    ends = new Set<number>(),
    used = new Uint8Array(edges.length / 2),
    out = new Float64Array(edges.length * 3);
  for (let i = 0; i < edges.length; i += 2) {
    starts.set(edges[i], i);
    ends.add(edges[i + 1]);
  }
  let k = 0;
  const follow = (head: number) => {
    let from = 0;
    for (let i: number | undefined = head; i !== undefined && !used[i / 2]; i = starts.get(edges[i + 1])) {
      used[i / 2] = 1;
      const a = edges[i],
        b = edges[i + 1],
        dx = x[b] - x[a],
        dy = y[b] - y[a],
        long = Math.hypot(dx, dy);
      if (i === head) from = (x[a] * dx + y[a] * dy) / (long || 1);
      out[k++] = x[a];
      out[k++] = y[a];
      out[k++] = dx;
      out[k++] = dy;
      out[k++] = long || 1;
      out[k++] = from;
      from += long;
    }
  };
  for (let i = 0; i < edges.length; i += 2) if (!ends.has(edges[i])) follow(i);
  for (let i = 0; i < edges.length; i += 2) follow(i);
  return out;
};

const travelled = (line: Float64Array, x: number, y: number): number => {
  let least = Infinity,
    found = 0;
  for (let k = 0; k < line.length; k += 6) {
    const px = x - line[k],
      py = y - line[k + 1],
      dx = line[k + 2],
      dy = line[k + 3],
      long = line[k + 4],
      t = Math.max(0, Math.min(long, (px * dx + py * dy) / long)),
      far = Math.hypot(px - (dx * t) / long, py - (dy * t) / long);
    if (far < least) {
      least = far;
      found = line[k + 5] + t;
    }
  }
  return found;
};

type Lay = (out: Float32Array, v: number) => void;

const laying = (mesh: Flat, area: Area, all: readonly number[], road: (x: number, y: number) => number): Lay => {
  const narrow = area.long > 0 && area.size / area.long <= NARROW,
    line = narrow ? measured(mesh, area.kerbs) : null,
    turn = squared(heading(mesh, area.kerbs.length ? area.kerbs : all, 4)),
    cos = Math.cos(turn),
    sin = Math.sin(turn);
  return (out, v) => {
    const x = mesh.x[v],
      y = mesh.y[v];
    out[v * 2] = line ? travelled(line, x, y) : x * cos + y * sin;
    out[v * 2 + 1] = narrow ? -1 - Math.max(0, -road(x, y)) : y * cos - x * sin + POSITIVE;
  };
};

export const coordinates = (
  mesh: Flat,
  kerbs: readonly number[],
  road: (x: number, y: number) => number,
): Float32Array => {
  const root = joined(mesh.x.length, mesh.index),
    lays = new Map([...surveyed(mesh, kerbs, root)].map(([r, area]) => [r, laying(mesh, area, kerbs, road)])),
    out = new Float32Array(mesh.x.length * 2);
  for (let v = 0; v < mesh.x.length; v++) lays.get(root(v))?.(out, v);
  return out;
};
