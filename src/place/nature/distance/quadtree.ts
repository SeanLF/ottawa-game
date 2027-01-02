import { cellOf } from "../../../base/core/spatial-hash-cells.ts";

export const CELL = 128,
  WORLD = 32768;
const ROOT = 32768;
const FINE = 3.2,
  FADE = 0.7,
  GROWN = 1.3,
  SLOW = 0.0025,
  PATIENCE = 8,
  LEAVE = 90;

export interface Loaded {
  i: number;
  j: number;
  ready: boolean;
}
export interface Cell {
  i: number;
  j: number;
  since: number;
  share: number;
  seen: number;
}
export interface Node {
  x: number;
  y: number;
  size: number;
}
export interface Eye {
  x: number;
  y: number;
  up: number;
}
const home = (size: number, x: number, y: number): string => `${size} ${Math.floor(x / size)} ${Math.floor(y / size)}`;

export const covering = (forget: number) => {
  const cells = new Map<number, Cell>();
  let touched = new Set<string>(),
    begun = false,
    wave = false,
    turn = 0;
  const step = (
    dt: number,
    now: number,
    eye: Eye,
    away: (x: number, y: number) => number,
    blocks: Iterable<Loaded>,
    running = false,
  ): boolean => {
    let moved = wave !== running,
      other = !begun;
    turn += 1;
    wave = running;
    for (const { i, j, ready } of blocks) {
      const k = cellOf(i, j),
        x = (i + 0.5) * CELL,
        y = (j + 0.5) * CELL;
      let c = cells.get(k);
      if (!c) {
        c = { i, j, since: begun ? now : -Infinity, share: begun || running ? 0 : 1, seen: turn };
        cells.set(k, c);
        other = true;
      }
      c.seen = turn;
      if (running && ready) c.since = -Infinity;
      const age = now - c.since,
        shown =
          age > GROWN + Math.hypot(x - eye.x, y - eye.y) * SLOW &&
          (ready || age > PATIENCE) &&
          away(x, y) < forget - LEAVE;
      const share = running ? Number(ready) : Math.min(1, Math.max(0, c.share + (shown ? dt : -dt) / FADE));
      if (share !== c.share) {
        c.share = share;
        moved = true;
      }
    }
    begun = true;
    cells.forEach((c, k) => {
      if (c.seen !== turn) {
        cells.delete(k);
        other = true;
      }
    });
    if (!other) return moved;
    touched = new Set();
    for (const c of cells.values())
      for (let size = CELL; size <= ROOT; size *= 2) touched.add(home(size, (c.i + 0.5) * CELL, (c.j + 0.5) * CELL));
    return true;
  };
  const share = (i: number, j: number): number => cells.get(cellOf(i, j))?.share ?? 0;
  const hides = (x: number, y: number): boolean => !wave && share(Math.floor(x / CELL), Math.floor(y / CELL)) === 1;
  const nodes = (eye: Eye, near = 1): Node[] => {
    const out: Node[] = [];
    const visit = (x: number, y: number, size: number): void => {
      const has = touched.has(home(size, x + size / 2, y + size / 2));
      if (size === CELL) {
        if (!hides(x, y)) out.push({ x, y, size });
        return;
      }
      const dx = Math.max(x - eye.x, 0, eye.x - x - size),
        dy = Math.max(y - eye.y, 0, eye.y - y - size);
      if (!has && Math.hypot(dx, dy, eye.up) > size * FINE * near) {
        out.push({ x, y, size });
        return;
      }
      const h = size / 2;
      for (const [a, b] of [
        [0, 0],
        [h, 0],
        [0, h],
        [h, h],
      ])
        visit(x + a, y + b, h);
    };
    for (let x = -WORLD; x < WORLD; x += ROOT) for (let y = -WORLD; y < WORLD; y += ROOT) visit(x, y, ROOT);
    return out;
  };
  return { cells, step, share, hides, nodes };
};
