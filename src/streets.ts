export type Named = [name: string, line: number[]];
const NEAR = 30;
export const streetAt = (roads: Named[], x: number, y: number): string => {
  let best = NEAR, text = "";
  for (const [name, c] of roads) for (let k = 2; k < c.length; k += 2) {
    const ax = c[k - 2], ay = c[k - 1], dx = c[k] - ax, dy = c[k + 1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - ax - dx * u, y - ay - dy * u);
    if (q < best) { best = q; text = name; }
  }
  return text;
};
