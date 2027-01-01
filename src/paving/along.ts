export type Edge = [ax: number, ay: number, bx: number, by: number];

export interface Flat {
  x: readonly number[];
  y: readonly number[];
  index: readonly number[];
}

interface Area {
  size: number;
  long: number;
  kerbs: Edge[];
}

const NARROW = 2.4,
  CITY = -0.532,
  NEAR = 0.11,
  STEP = Math.PI / 36,
  POSITIVE = 10000;

const key = (x: number, y: number): string => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

export const joined = ({ x, index }: Pick<Flat, "x" | "index">): ((v: number) => number) => {
  const up = x.map((_, k) => k),
    root = (v: number): number => {
      let at = v;
      while (up[at] !== at) {
        up[at] = up[up[at]];
        at = up[at];
      }
      return at;
    };
  for (let k = 0; k < index.length; k += 3) {
    up[root(index[k + 1])] = root(index[k]);
    up[root(index[k + 2])] = root(index[k]);
  }
  return root;
};

const surveyed = (mesh: Flat, kerbs: readonly Edge[], root: (v: number) => number): Map<number, Area> => {
  const { x, y, index } = mesh,
    areas = new Map<number, Area>(),
    of = (v: number): Area => {
      const r = root(v),
        area = areas.get(r) ?? { size: 0, long: 0, kerbs: [] };
      areas.set(r, area);
      return area;
    },
    named = new Map(x.map((px, k) => [key(px, y[k]), k]));
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k], index[k + 1], index[k + 2]];
    of(a).size += Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a])) / 2;
  }
  for (const edge of kerbs) {
    const v = named.get(key(edge[0], edge[1]));
    if (v === undefined) continue;
    const area = of(v);
    area.kerbs.push(edge);
    area.long += Math.hypot(edge[2] - edge[0], edge[3] - edge[1]);
  }
  return areas;
};

const heading = (edges: readonly Edge[], folds: number): number | null => {
  let x = 0,
    y = 0;
  for (const [ax, ay, bx, by] of edges) {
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

type Measured = [edge: Edge, from: number];

const measured = (edges: readonly Edge[]): Measured[] => {
  const starts = new Map(edges.map((e) => [key(e[0], e[1]), e])),
    ends = new Set(edges.map((e) => key(e[2], e[3]))),
    used = new Set<Edge>(),
    out: Measured[] = [];
  for (const head of [...edges.filter((e) => !ends.has(key(e[0], e[1]))), ...edges]) {
    const [ax, ay, bx, by] = head;
    let from = (ax * (bx - ax) + ay * (by - ay)) / (Math.hypot(bx - ax, by - ay) || 1);
    for (let e: Edge | undefined = head; e && !used.has(e); e = starts.get(key(e[2], e[3]))) {
      used.add(e);
      out.push([e, from]);
      from += Math.hypot(e[2] - e[0], e[3] - e[1]);
    }
  }
  return out;
};

const travelled = (line: readonly Measured[], x: number, y: number): number => {
  let least = Infinity,
    found = 0;
  for (const [[ax, ay, bx, by], from] of line) {
    const long = Math.hypot(bx - ax, by - ay) || 1,
      t = Math.max(0, Math.min(long, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)),
      far = Math.hypot(x - ax - ((bx - ax) * t) / long, y - ay - ((by - ay) * t) / long);
    if (far < least) {
      least = far;
      found = from + t;
    }
  }
  return found;
};

type Lay = (x: number, y: number) => [number, number];

const laying = (area: Area, all: readonly Edge[], road: (x: number, y: number) => number): Lay => {
  const narrow = area.long > 0 && area.size / area.long <= NARROW,
    line = narrow ? measured(area.kerbs) : null,
    turn = squared(heading(area.kerbs.length ? area.kerbs : all, 4)),
    cos = Math.cos(turn),
    sin = Math.sin(turn);
  return (x, y) => [
    line ? travelled(line, x, y) : x * cos + y * sin,
    narrow ? -1 - Math.max(0, -road(x, y)) : y * cos - x * sin + POSITIVE,
  ];
};

export const coordinates = (
  mesh: Flat,
  kerbs: readonly Edge[],
  road: (x: number, y: number) => number,
): Float32Array => {
  const root = joined(mesh),
    lays = new Map([...surveyed(mesh, kerbs, root)].map(([r, area]) => [r, laying(area, kerbs, road)])),
    known = new Map<number, [number, number]>(),
    out = new Float32Array(mesh.index.length * 2);
  mesh.index.forEach((v, k) => {
    const uv = known.get(v) ?? lays.get(root(v))?.(mesh.x[v], mesh.y[v]) ?? [0, 0];
    known.set(v, uv);
    out.set(uv, k * 2);
  });
  return out;
};
