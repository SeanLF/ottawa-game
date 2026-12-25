/** A work of art that stands as a model of ours, with the people who made it. */
export interface Work { name: string; by: string; x: number; y: number; r: number }
const SEEN = 160;
/** What the credit line adds near a work: its title and its makers, the nearest one only. */
export const creditAt = (works: readonly Work[], x: number, y: number): string => {
  let best: Work | null = null, far = SEEN;
  for (const w of works) { const d = Math.hypot(w.x - x, w.y - y) - w.r; if (d < far) { far = d; best = w; } }
  return best ? `. ${best.name}: ${best.by}` : "";
};
export const works: Work[] = [];
