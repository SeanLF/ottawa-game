const GAP = 0.45;
const hash = (n: number): number => { const s = Math.sin(n * 91.3458) * 47453.5453; return s - Math.floor(s); };

/** For every corner of the glass: a number of its window (0 to 1) and how high in that window it sits (0 to 1). The corners of a triangle always belong together, and panes closer than GAP are one window. */
export const grouped = (spots: Float32Array, index: ArrayLike<number>): Float32Array => {
  const n = spots.length / 3, cells = new Map<string, number>(), head: number[] = [], cell = new Int32Array(n), out = new Float32Array(n * 2);
  const root = (k: number): number => { let r = k; while (head[r] !== r) { head[r] = head[head[r]]; r = head[r]; } return r; };
  const at = (k: number): [number, number, number] => [Math.floor(spots[k * 3] / GAP), Math.floor(spots[k * 3 + 1] / GAP), Math.floor(spots[k * 3 + 2] / GAP)];
  for (let k = 0; k < n; k += 1) {
    const key = at(k).join(), known = cells.get(key) ?? head.push(head.length) - 1;
    cells.set(key, known);
    cell[k] = known;
  }
  for (const [key, own] of cells) {
    const [x, y, z] = key.split(",").map(Number);
    for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) for (let c = -1; c < 2; c += 1) { const next = cells.get(`${x + a},${y + b},${z + c}`); if (next !== undefined) head[root(next)] = root(own); }
  }
  for (let k = 0; k < index.length; k += 3) { const own = root(cell[index[k]]); head[root(cell[index[k + 1]])] = own; head[root(cell[index[k + 2]])] = own; }
  const low = new Map<number, number>(), high = new Map<number, number>(), first = new Map<number, number>();
  for (let k = 0; k < n; k += 1) {
    const r = root(cell[k]), y = spots[k * 3 + 1];
    low.set(r, Math.min(low.get(r) ?? y, y));
    high.set(r, Math.max(high.get(r) ?? y, y));
    if (!first.has(r)) first.set(r, hash(spots[k * 3] * 0.37 + y * 1.9 + spots[k * 3 + 2] * 0.73));
  }
  for (let k = 0; k < n; k += 1) {
    const r = root(cell[k]), foot = low.get(r) ?? 0;
    out[k * 2] = first.get(r) ?? 0;
    out[k * 2 + 1] = (spots[k * 3 + 1] - foot) / Math.max((high.get(r) ?? 0) - foot, 0.01);
  }
  return out;
};

export interface Part { name: string; white: boolean }
/** The reduced files lost the names of all parts without a colour of their own. Their order is still that of the full model, so the names come back from there. */
export const named = (parts: readonly Part[], names: readonly string[]): string[] => {
  let next = 0;
  return parts.map(({ name, white }) => {
    const found = white ? next : names.indexOf(name, next);
    if (found < 0 || found >= names.length) return name;
    next = found + 1;
    return names[found];
  });
};
