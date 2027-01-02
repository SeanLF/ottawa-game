import rules from "./shore-edges.json" with { type: "json" };
import { type Run, spotOn, taperOf, treads } from "./shore-edges.ts";

export const STRIDE = 9,
  STEPS = 4,
  REEDS = 8;
type Row = number[];
export const under =
  (rows: Float32Array, index: Float32Array) =>
  (x: number, y: number): Row | null => {
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [index[k] * STRIDE, index[k + 1] * STRIDE, index[k + 2] * STRIDE],
        ax = rows[a],
        ay = rows[a + 1],
        bx = rows[b] - ax,
        by = rows[b + 1] - ay,
        cx = rows[c] - ax,
        cy = rows[c + 1] - ay,
        all = bx * cy - cx * by;
      if (Math.abs(all) < 1e-9) continue;
      const u = ((x - ax) * cy - cx * (y - ay)) / all,
        v = (bx * (y - ay) - (x - ax) * by) / all;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const near = u > 0.5 ? b : v > 0.5 ? c : a;
      return Array.from({ length: STRIDE }, (_, n) =>
        n === 4 || n === 5 ? rows[near + n] : rows[a + n] * (1 - u - v) + rows[b + n] * u + rows[c + n] * v,
      );
    }
    return null;
  };
const frontOf = ({ kind, nodes }: Run): ((s: number) => number) | null => {
  if (kind === "steps") {
    const mid = nodes[nodes.length >> 1],
      { tread, step } = rules.steps,
      off = rules.wall.lip + step + treads(mid.top - mid.level).length * tread;
    return () => off;
  }
  if (kind === "reeds") {
    const wide = taperOf(nodes);
    return (s) => rules.shallow.reeds * wide(s);
  }
  return null;
};
export const shallows = (rows: Float32Array, index: Float32Array, runs: Run[]): [Float32Array, Float32Array] => {
  const { wide, cuts, every, lift, tuck } = rules.shallow,
    more: number[] = [],
    faces: number[] = [],
    find = under(rows, index),
    base = rows.length / STRIDE;
  for (const run of runs) {
    const front = run.nodes.length > 1 ? frontOf(run) : null;
    if (!front) continue;
    const from = run.nodes[0].s,
      to = run.nodes[run.nodes.length - 1].s,
      many = Math.max(2, Math.round((to - from) / every));
    let last: number[] | null = null;
    for (let k = 0; k <= many; k += 1) {
      const s = from + ((to - from) * k) / many,
        line: number[] = [];
      for (let n = 0; n <= cuts; n += 1) {
        const out = (wide * n) / cuts,
          [x, y] = spotOn(run.nodes, s, -front(s) - out + (n ? 0 : tuck)),
          row = find(x, y);
        if (!row) break;
        row[0] = x;
        row[1] = y;
        row[2] += lift;
        row[3] = k === 0 || k === many ? wide : out;
        row[4] += run.kind === "steps" ? STEPS : REEDS;
        line.push(base + more.length / STRIDE);
        more.push(...row);
      }
      const whole = line.length === cuts + 1;
      if (whole && last) {
        const at = (i: number) => more.slice((i - base) * STRIDE, (i - base) * STRIDE + 2),
          [ax, ay] = at(last[0]),
          [bx, by] = at(line[0]),
          [cx, cy] = at(line[cuts]),
          left = (bx - ax) * (cy - ay) > (cx - ax) * (by - ay);
        for (let n = 0; n < cuts; n += 1)
          for (const [a, b, c] of [
            [last[n], line[n], line[n + 1]],
            [last[n], line[n + 1], last[n + 1]],
          ])
            faces.push(a, ...(left ? [b, c] : [c, b]));
      }
      last = whole ? line : null;
    }
  }
  const all = new Float32Array(rows.length + more.length),
    order = new Float32Array(index.length + faces.length);
  all.set(rows);
  all.set(more, rows.length);
  order.set(index);
  order.set(faces, index.length);
  return [all, order];
};
