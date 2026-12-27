export const DASH = 3,
  GAP = 2;
export const painted = (line: readonly (readonly number[])[]): boolean =>
  line.slice(1).reduce((far, b, k) => far + Math.hypot(b[0] - line[k][0], b[1] - line[k][1]), 0) >= DASH;
