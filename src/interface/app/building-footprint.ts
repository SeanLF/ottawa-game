export interface Walled {
  own: readonly number[];
  edges: Float32Array;
}
export type Row = [ax: number, ay: number, bx: number, by: number];
const ROW = 8,
  FROM = 4,
  WHOSE = 7;
export const footprint = (edges: Float32Array, whose: number): Row[] => {
  const rows: Row[] = [];
  for (let k = 0; k < edges.length; k += ROW)
    if (edges[k + WHOSE] === whose && edges[k + FROM] === 0)
      rows.push([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]]);
  return rows;
};
export const partsOf = (edges: Float32Array, all: readonly number[], own: number): Row[] =>
  all.flatMap((o, whose) => (o === own ? footprint(edges, whose) : []));
export const inside = (rows: readonly Row[], x: number, y: number): boolean =>
  rows.reduce(
    (odd, [ax, ay, bx, by]) => (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax) ? !odd : odd),
    false,
  );
export const offWall = ([ax, ay, bx, by]: Row, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
};
const REACH = 0.8;
export const ownerAt = (blocks: Iterable<Walled>, x: number, y: number): number | null => {
  let best: number | null = null,
    least = REACH;
  const near: { own: number; edges: Float32Array; whose: number }[] = [];
  for (const { own, edges } of blocks)
    for (let k = 0; k < edges.length; k += ROW) {
      const far = offWall([edges[k], edges[k + 1], edges[k + 2], edges[k + 3]], x, y);
      if (far < least) {
        least = far;
        best = own[edges[k + WHOSE]];
      }
    }
  if (best !== null) return best;
  for (const { own, edges } of blocks) own.forEach((number, whose) => near.push({ own: number, edges, whose }));
  return near.find(({ edges, whose }) => inside(footprint(edges, whose), x, y))?.own ?? null;
};
