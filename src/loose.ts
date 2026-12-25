import pieces from "./loose.json" with { type: "json" };

const SIZE = 32, NEAR = 0.4, SAME = 0.9;
type Piece = [number, number, number, number];
/** Ends of bike lanes that run into the open carriageway: the map ties them to the middle of the road, the paint stops before. */
export const sorted = (lines: number[][]) => {
  const cells = new Map<string, Piece[]>();
  for (const line of lines) for (let k = 0; k + 3 < line.length; k += 2) {
    const [ax, ay, bx, by] = line.slice(k, k + 4) as Piece;
    for (let i = Math.floor((Math.min(ax, bx) - 1) / SIZE); i <= Math.floor((Math.max(ax, bx) + 1) / SIZE); i += 1) for (let j = Math.floor((Math.min(ay, by) - 1) / SIZE); j <= Math.floor((Math.max(ay, by) + 1) / SIZE); j += 1) cells.set(`${i},${j}`, [...(cells.get(`${i},${j}`) ?? []), [ax, ay, bx, by]]);
  }
  return ([x0, y0, x1, y1]: Float32Array | number[]) => {
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, long = Math.hypot(x1 - x0, y1 - y0) || 1;
    return (cells.get(`${Math.floor(x / SIZE)},${Math.floor(y / SIZE)}`) ?? []).some(([ax, ay, bx, by]) => {
      const l = Math.hypot(bx - ax, by - ay) || 1, ex = (bx - ax) / l, ey = (by - ay) / l, u = (x - ax) * ex + (y - ay) * ey;
      return u > -0.2 && u < l + 0.2 && Math.abs((y - ay) * ex - (x - ax) * ey) < NEAR && Math.abs((x1 - x0) * ex + (y1 - y0) * ey) / long > SAME;
    });
  };
};
export const loose = sorted(pieces);
