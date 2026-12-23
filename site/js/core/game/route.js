/** @typedef {{ x: number, z: number }} Point */

const FURTHEST = 26000;
const SIDES = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];
const WIDE = 65536;
const HALF = 32768;

/** @type {(i: number, j: number) => number} */
const keyOf = (i, j) => (i + HALF) * WIDE + j + HALF;

function makeHeap() {
  /** @type {number[]} */
  const costs = [];
  /** @type {number[]} */
  const keys = [];
  /** @type {(a: number, b: number) => void} */
  const swap = (a, b) => {
    [costs[a], costs[b]] = [costs[b], costs[a]];
    [keys[a], keys[b]] = [keys[b], keys[a]];
  };
  return {
    get size() {
      return keys.length;
    },
    /** @type {(key: number, cost: number) => void} */
    push(key, cost) {
      let i = keys.push(key) - 1;
      costs.push(cost);
      while (i && costs[(i - 1) >> 1] > costs[i]) {
        swap(i, (i - 1) >> 1);
        i = (i - 1) >> 1;
      }
    },
    pop() {
      const top = keys[0];
      swap(0, keys.length - 1);
      keys.pop();
      costs.pop();
      for (let i = 0; ; ) {
        const [l, r] = [i * 2 + 1, i * 2 + 2];
        let least = i;
        if (l < keys.length && costs[l] < costs[least]) least = l;
        if (r < keys.length && costs[r] < costs[least]) least = r;
        if (least === i) return top;
        swap(i, least);
        i = least;
      }
    },
  };
}

/**
 * @param {{ open: (x: number, z: number) => boolean, size?: number, most?: number }} city
 */
export function makeRoutes({ open, size = 3, most = FURTHEST }) {
  /** @type {Map<number, boolean>} */
  const known = new Map();
  /** @type {(i: number, j: number) => boolean} */
  const free = (i, j) => {
    const key = keyOf(i, j);
    const was = known.get(key);
    if (was !== undefined) return was;
    const is = open((i + 0.5) * size, (j + 0.5) * size);
    known.set(key, is);
    return is;
  };
  /** @type {(p: Point) => [number, number]} */
  const cellOf = (p) => [Math.floor(p.x / size), Math.floor(p.z / size)];
  /** @type {(i: number, j: number) => Point} */
  const at = (i, j) => ({ x: (i + 0.5) * size, z: (j + 0.5) * size });

  /** @type {(p: Point) => [number, number] | null} */
  function nearest(p) {
    const [ci, cj] = cellOf(p);
    for (let r = 0; r < 6; r++)
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++)
          if (Math.max(Math.abs(i), Math.abs(j)) === r && free(ci + i, cj + j)) return [ci + i, cj + j];
    return null;
  }

  /** @type {(a: Point, b: Point) => boolean} */
  function clear(a, b) {
    const n = Math.ceil((Math.hypot(b.x - a.x, b.z - a.z) / size) * 2);
    for (let k = 1; k < n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const z = a.z + ((b.z - a.z) * k) / n;
      if (!free(Math.floor(x / size), Math.floor(z / size))) return false;
    }
    return true;
  }

  /** @type {(points: Point[]) => Point[]} */
  function pull(points) {
    const out = [points[0]];
    let from = 0;
    while (from < points.length - 1) {
      let to = from + 1;
      for (let step = 2; from + step < points.length && step < 60; step++)
        if (clear(points[from], points[from + step])) to = from + step;
      out.push(points[to]);
      from = to;
    }
    return out;
  }

  /**
   * @param {Point} from
   * @param {Point} to
   * @returns {Generator<undefined, Point[] | null>}
   */
  function* search(from, to) {
    const start = nearest(from);
    const end = nearest(to);
    if (!start || !end) return null;
    const goal = keyOf(...end);
    /** @type {Map<number, number>} */
    const cost = new Map([[keyOf(...start), 0]]);
    /** @type {Map<number, number>} */
    const back = new Map();
    /** @type {(i: number, j: number) => number} */
    const guess = (i, j) => {
      const [a, b] = [Math.abs(i - end[0]), Math.abs(j - end[1])];
      return (Math.max(a, b) + Math.min(a, b) * 0.414) * 1.05;
    };
    const heap = makeHeap();
    const done = new Set();
    heap.push(keyOf(...start), guess(...start));
    while (heap.size && done.size < most) {
      const key = heap.pop();
      if (done.has(key)) continue;
      done.add(key);
      if (key === goal) {
        const points = [to];
        for (let k = /** @type {number | undefined} */ (key); k !== undefined; k = back.get(k))
          points.push(at(Math.floor(k / WIDE) - HALF, (k % WIDE) - HALF));
        return pull(points.reverse());
      }
      if (done.size % 200 === 0) yield;
      const i = Math.floor(key / WIDE) - HALF;
      const j = (key % WIDE) - HALF;
      const g = cost.get(key) ?? 0;
      for (const [di, dj, by] of SIDES) {
        if (!free(i + di, j + dj)) continue;
        if (di && dj && !(free(i + di, j) && free(i, j + dj))) continue;
        const next = keyOf(i + di, j + dj);
        const c = g + by;
        if (c >= (cost.get(next) ?? Number.POSITIVE_INFINITY)) continue;
        cost.set(next, c);
        back.set(next, key);
        heap.push(next, c + guess(i + di, j + dj));
      }
    }
    return null;
  }

  return {
    search,
    clear,
    /** @type {(from: Point, to: Point) => Point[] | null} */
    find(from, to) {
      const steps = search(from, to);
      for (;;) {
        const { done, value } = steps.next();
        if (done) return value ?? null;
      }
    },
  };
}

/** @param {Point[]} points */
export function makePath(points) {
  const ends = [0];
  for (let i = 1; i < points.length; i++)
    ends.push(ends[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  let k = 0;
  return {
    length: ends[ends.length - 1],
    /** @param {number} metres */
    at(metres) {
      if (metres < ends[k]) k = 0;
      while (k < points.length - 2 && ends[k + 1] < metres) k++;
      const a = points[k];
      const b = points[Math.min(k + 1, points.length - 1)];
      const t = Math.max(0, Math.min(1, (metres - ends[k]) / (ends[k + 1] - ends[k] || 1)));
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    },
  };
}
