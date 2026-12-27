import table from "./departments.json" with { type: "json" };
import type { Piece, Put } from "./furnish.ts";
import { on, type Plate, type Point, type Room, type Segment } from "./plan.ts";
import type { Tint } from "./shell.ts";

/** One department: what lies on its floor, stands along its walls, and small plans of its blocks, one letter for each thing. The first row of a plan is the one that one sees first. */
interface Department {
  name: string;
  share: number;
  floor: ["wood" | "tile" | "carpet", Tint];
  wall: string[];
  plans: string[][];
  cell?: number /** Its lower ceiling: plain, with timber slats, or none where the roof is glass. */;
  field?: string;
}
interface Thing {
  id: string /** What stands on it or at its back: to its left, before it, and turned. */;
  with?: [id: string, left: number, ahead: number, turn: number][];
  up?: number;
}
export interface Block {
  own: Department;
  at: Point /** The way its first row looks. */;
  turn: number /** The first block of a department has its till and its name. */;
  first: boolean;
  plan: string[];
  plates: Plate[];
  edges: { seg: Segment; out: Point }[];
}
const { large, block: SIZE, aisle: AISLE, main: MAIN, first: FIRST } = table,
  legend = table.legend as unknown as Record<string, Thing>,
  departments = table.departments as unknown as Record<string, Department>,
  groups = table.groups as Record<string, string[]>,
  kits = table.kits as Record<string, string[]>;
const CELL = 2.1,
  LEAST = 14,
  SEEN = 15,
  SHELF = 1.3,
  WINDOW = 1.45,
  DOOR = 2.3,
  STREET = 3.4,
  COLUMN = 0.56,
  EVEN = Math.PI / 2;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const middle = ([ax, ay, bx, by]: Segment): Point => [(ax + bx) / 2, (ay + by) / 2];
/** The tiles of a block that lie wholly in the shop, and the edges between them and the rest, each with the way out. */
const tiled = (r: Room, [x, y]: Point, turn: number): Pick<Block, "plates" | "edges"> => {
  const n = Math.round(SIZE / CELL),
    c = Math.cos(turn),
    s = Math.sin(turn),
    at = (i: number, j: number): Point => {
      const a = i * CELL - SIZE / 2,
        b = j * CELL - SIZE / 2;
      return [x + c * a - s * b, y + s * a + c * b];
    },
    ring = (i: number, j: number): Point[] => [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
    plates: Plate[] = [],
    edges: Block["edges"] = [];
  const has = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      const mid = at(i + 0.5, j + 0.5);
      return (
        ring(i, j).every((p) => on(r.floor, ...p)) &&
        [...r.solid, ...r.glass, ...r.front].every((w) => near(w, ...mid) > CELL * 0.5)
      );
    }),
  );
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j < n; j += 1) {
      if (!has[i][j]) continue;
      const p = ring(i, j);
      plates.push({ outer: p, holes: [] });
      for (const [k, [di, dj]] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].entries())
        if (!has[i + di]?.[j + dj])
          edges.push({ seg: [...p[k], ...p[(k + 1) % 4]], out: [c * di - s * dj, s * di + c * dj] });
    }
  return { plates, edges };
};
/** The direction in which most of the walls of a room run. */
const along = (walls: readonly Segment[]): number => {
  const all = walls.map(([ax, ay, bx, by]) => ({
      a: ((Math.atan2(by - ay, bx - ax) % EVEN) + EVEN) % EVEN,
      long: Math.hypot(bx - ax, by - ay),
    })),
    off = (a: number, b: number): number => {
      const d = Math.abs(a - b);
      return Math.min(d, EVEN - d);
    };
  return all.reduce(
    (best, { a }) => {
      const sum = all.reduce((t, o) => t + (off(o.a, a) < 0.07 ? o.long : 0), 0);
      return sum > best.sum ? { a, sum } : best;
    },
    { a: 0, sum: -1 },
  ).a;
};
const known = new WeakMap<Room, Block[]>();
const lay = (r: Room): Block[] => {
  const names = (r.goods ? kits[r.kind] : groups[r.group]) ?? [];
  if (r.shut || !r.door || r.area < large || !names.length) return [];
  const [gx, gy] = middle(r.door),
    base = along([...r.solid, ...r.glass]),
    pitch = SIZE + AISLE,
    half = SIZE / 2,
    inward = [0, 1, 2, 3]
      .map((k) => base + k * EVEN)
      .reduce((a, b) => {
        const deep = (t: number): number =>
          [2, 5, 9, 14, 20].filter((d) => on(r.floor, gx + Math.cos(t) * d, gy + Math.sin(t) * d)).length;
        return deep(b) > deep(a) ? b : a;
      });
  const c = Math.cos(inward),
    s = Math.sin(inward),
    all: (Pick<Block, "at" | "plates" | "edges"> & { area: number; far: number })[] = [],
    ring = r.floor.flatMap((p) => p.outer),
    most = Math.ceil(Math.max(...ring.map(([x, y]) => Math.hypot(x - gx, y - gy))) / pitch);
  for (let i = -most; i <= most; i += 1)
    for (let j = -most; j <= most; j += 1) {
      const a = FIRST + half + i * pitch,
        b = j < 0 ? -MAIN / 2 - half + (j + 1) * pitch : MAIN / 2 + half + j * pitch,
        at: Point = [gx + c * a - s * b, gy + s * a + c * b],
        own = tiled(r, at, inward),
        area = own.plates.length * CELL * CELL;
      if (area > LEAST) all.push({ at, ...own, area, far: Math.hypot(at[0] - gx, at[1] - gy) });
    }
  const list = names.map((n) => departments[n]),
    shares = list.reduce((sum, d) => sum + d.share, 0),
    total = all.reduce((sum, b) => sum + b.area, 0),
    out: Block[] = [];
  let left = all.sort((p, q) => p.far - q.far);
  list.forEach((own, n) => {
    const seed = left[0],
      last = n === list.length - 1;
    let got = 0,
      many = 0;
    while (left.length && seed && (last || got < ((total * own.share) / shares) * 0.85)) {
      const next = left.reduce((p, q) =>
          Math.hypot(q.at[0] - seed.at[0], q.at[1] - seed.at[1]) <
          Math.hypot(p.at[0] - seed.at[0], p.at[1] - seed.at[1]) - 0.01
            ? q
            : p,
        ),
        glass = r.glass
          .map((w) => ({ w, far: near(w, ...next.at) }))
          .reduce<{ w: Segment; far: number } | null>((p, q) => (!p || q.far < p.far ? q : p), null),
        to = glass && glass.far < SEEN ? middle(glass.w) : ([gx, gy] as Point);
      left = left.filter((b) => b !== next);
      const turn = [0, 1, 2, 3]
        .map((k) => inward + k * EVEN)
        .reduce((p, q) => {
          const facing = (t: number): number => Math.cos(t) * (to[0] - next.at[0]) + Math.sin(t) * (to[1] - next.at[1]);
          return facing(q) > facing(p) ? q : p;
        });
      out.push({
        own,
        at: next.at,
        turn,
        first: many === 0,
        plan: own.plans[many % own.plans.length],
        plates: next.plates,
        edges: next.edges,
      });
      got += next.area;
      many += 1;
    }
  });
  return out;
};
/** The blocks of a large shop with its departments: the first ones are nearest to the door. A small shop has none. */
export const blocks = (r: Room): Block[] => {
  const had = known.get(r) ?? lay(r);
  known.set(r, had);
  return had;
};
/** The department whose block is nearest to a place. */
export const nearest = (all: readonly Block[], x: number, y: number): Block =>
  all.reduce((a, b) => (Math.hypot(b.at[0] - x, b.at[1] - y) < Math.hypot(a.at[0] - x, a.at[1] - y) ? b : a));
/** Whether a thing half so wide has room there: clear of the walls, the windows and the doors. */
const roomy =
  (r: Room, gates: readonly Point[]) =>
  (x: number, y: number, half: number): boolean =>
    on(r.floor, x, y) &&
    r.solid.every((w) => near(w, x, y) > half + SHELF) &&
    r.glass.every((w) => near(w, x, y) > half + WINDOW) &&
    (!r.door || near(r.door, x, y) > half + DOOR) &&
    gates.every((g) => Math.hypot(g[0] - x, g[1] - y) > half + STREET);
/** One column at a corner of every block. */
export const columns = (r: Room, gates: readonly Point[]): { x: number; y: number; turn: number }[] => {
  const free = roomy(r, gates);
  return r.once
    ? []
    : blocks(r)
        .map(({ at, turn }) => {
          const c = Math.cos(turn),
            s = Math.sin(turn),
            h = SIZE / 2;
          return { x: at[0] - c * h + s * h, y: at[1] - s * h - c * h, turn };
        })
        .filter(({ x, y }) => free(x, y, COLUMN));
};
/** Everything that stands in the blocks of a shop, clear of the walls, the windows, the doors and of what is there already. `stage`: what the seats look at. */
export const stock = function* (
  r: Room,
  z: number,
  pieces: readonly Piece[],
  there: readonly Put[],
  gates: readonly Point[],
  stage: Point | null = null,
): Generator<"more", Put[]> {
  const all = blocks(r),
    kinds = new Map(pieces.map((p) => [p.id, p])),
    out: Put[] = columns(r, gates).map((p) => ({ id: "column", ...p, z, r: COLUMN * 0.7, w: COLUMN, d: COLUMN })),
    free = roomy(r, gates);
  const clear = (x: number, y: number, half: number): boolean =>
    free(x, y, half) && there.every((p) => Math.hypot(p.x - x, p.y - y) > Math.max(p.r, p.w / 2) + half + 0.7);
  for (const b of all) {
    yield "more";
    const turn = stage
        ? Math.round((Math.atan2(stage[1] - b.at[1], stage[0] - b.at[0]) - b.turn) / EVEN) * EVEN + b.turn
        : b.turn,
      c = Math.cos(turn),
      s = Math.sin(turn),
      cell = b.own.cell ?? CELL,
      spot = (ahead: number, left: number): Point => [b.at[0] + c * ahead - s * left, b.at[1] + s * ahead + c * left];
    b.plan.forEach((row, i) => {
      [...row].forEach((letter, j) => {
        const thing = legend[letter],
          own = thing && kinds.get(thing.id),
          [x, y] = spot(SIZE / 2 - (i + 0.5) * cell, (row.length / 2 - j - 0.5) * cell);
        if (!own) return;
        const [w, , d] = own.size,
          add = (p: Piece, px: number, py: number, up: number, to: number): void => {
            out.push({
              id: p.id,
              x: px,
              y: py,
              z: z + up,
              turn: to,
              r: Math.min(0.75, Math.max(p.size[0], p.size[2]) / 2),
              w: p.size[0],
              d: p.size[2],
            });
          };
        if (!clear(x, y, Math.min(1.2, Math.max(w, d) / 2))) return;
        add(own, x, y, 0, turn);
        for (const [id, left, ahead, more] of thing.with ?? []) {
          const p = kinds.get(id);
          if (p) add(p, x + c * ahead - s * left, y + s * ahead + c * left, thing.up ?? 0, turn + more);
        }
      });
    });
  }
  return out;
};
export const STORE = { field: table.field, path: table.path as unknown as ["wood" | "tile", Tint], column: COLUMN };
