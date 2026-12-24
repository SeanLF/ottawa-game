export const CELL = 128, WORLD = 32768, ROOT = 32768;
const FINE = 3.2, FADE = 0.7, GROWN = 1.3, SLOW = 0.0025, PATIENCE = 8, LEAVE = 90;

export interface Loaded { i: number; j: number; ready: boolean }
export interface Cell { i: number; j: number; since: number; share: number }
export interface Node { x: number; y: number; size: number }
export interface Eye { x: number; y: number; up: number }
export const key = (i: number, j: number): string => `${i},${j}`;
const home = (size: number, x: number, y: number): string => `${size} ${Math.floor(x / size)} ${Math.floor(y / size)}`;

export const covering = (forget: number) => {
  const cells = new Map<string, Cell>();
  let touched = new Set<string>(), shape = "", begun = false, wave = false;
  const step = (dt: number, now: number, eye: Eye, away: (x: number, y: number) => number, blocks: Iterable<Loaded>, running = false): boolean => {
    const seen = new Set<string>();
    let moved = wave !== running;
    wave = running;
    for (const { i, j, ready } of blocks) {
      const k = key(i, j), x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      let c = cells.get(k);
      seen.add(k);
      if (!c) { c = { i, j, since: begun ? now : -Infinity, share: begun || running ? 0 : 1 }; cells.set(k, c); }
      if (running && ready) c.since = -Infinity;
      const age = now - c.since, shown = age > GROWN + Math.hypot(x - eye.x, y - eye.y) * SLOW && (ready || age > PATIENCE) && away(x, y) < forget - LEAVE;
      const share = running ? Number(ready) : Math.min(1, Math.max(0, c.share + (shown ? dt : -dt) / FADE));
      if (share !== c.share) { c.share = share; moved = true; }
    }
    begun = true;
    for (const k of cells.keys()) if (!seen.has(k)) cells.delete(k);
    const now2 = [...cells.keys()].sort().join(" ");
    if (now2 === shape) return moved;
    shape = now2;
    touched = new Set();
    for (const c of cells.values()) for (let size = CELL; size <= ROOT; size *= 2) touched.add(home(size, (c.i + 0.5) * CELL, (c.j + 0.5) * CELL));
    return true;
  };
  const share = (i: number, j: number): number => cells.get(key(i, j))?.share ?? 0;
  const nodes = (eye: Eye): Node[] => {
    const out: Node[] = [];
    const visit = (x: number, y: number, size: number): void => {
      const has = touched.has(home(size, x + size / 2, y + size / 2));
      if (size === CELL) { if (wave || share(Math.floor(x / CELL), Math.floor(y / CELL)) < 1) out.push({ x, y, size }); return; }
      const dx = Math.max(x - eye.x, 0, eye.x - x - size), dy = Math.max(y - eye.y, 0, eye.y - y - size);
      if (!has && Math.hypot(dx, dy, eye.up) > size * FINE) { out.push({ x, y, size }); return; }
      const h = size / 2;
      for (const [a, b] of [[0, 0], [h, 0], [0, h], [h, h]]) visit(x + a, y + b, h);
    };
    for (let x = -WORLD; x < WORLD; x += ROOT) for (let y = -WORLD; y < WORLD; y += ROOT) visit(x, y, ROOT);
    return out;
  };
  return { cells, step, share, nodes };
};
