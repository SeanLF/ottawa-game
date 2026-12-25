export interface Piste { classic: boolean; skating: boolean; at: [x: number, y: number][]; box: [number, number, number, number] }
/** A trail is written as its kind, its first point and then steps, all in tenths of a metre. */
export const unpacked = (rows: readonly (readonly number[])[]): Piste[] => rows.map(([kind, x0, y0, ...steps]) => {
  const at: [number, number][] = [[x0 / 10, y0 / 10]];
  let x = x0, y = y0;
  for (let k = 0; k < steps.length; k += 2) { x += steps[k]; y += steps[k + 1]; at.push([x / 10, y / 10]); }
  const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  return { classic: Boolean(kind & 1), skating: Boolean(kind & 2), at, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});
export const near = ({ box: [ax, ay, bx, by] }: Piste, x: number, y: number, reach: number): boolean => x > ax - reach && x < bx + reach && y > ay - reach && y < by + reach;
/** The pieces of a trail within reach, each as a run of points without a gap. */
export const pieces = ({ at }: Piste, x: number, y: number, reach: number): [number, number][][] => {
  const out: [number, number][][] = [];
  let now: [number, number][] = [];
  for (const p of at) { if (Math.hypot(p[0] - x, p[1] - y) < reach) now.push(p); else if (now.length) { if (now.length > 1) out.push(now); now = []; } }
  if (now.length > 1) out.push(now);
  return out;
};
/** The direction to the left of the trail at each point, so that a ribbon keeps its width in bends. */
export const sideways = (run: readonly (readonly [number, number])[]): [number, number][] => run.map((_, k) => { const [ax, ay] = run[Math.max(0, k - 1)], [bx, by] = run[Math.min(run.length - 1, k + 1)], long = Math.hypot(bx - ax, by - ay) || 1; return [-(by - ay) / long, (bx - ax) / long]; });
