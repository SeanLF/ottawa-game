/** Metres of one white dash between two lanes of a deck, and of the gap behind it in dashes. */
export const DASH = 3,
  GAP = 2;
/** Whether the dashes of a deck's road are drawn. A piece shorter than one dash is the last step into the street, where several roads end side by side, and it would leave only crumbs of paint. */
export const painted = (line: readonly (readonly number[])[]): boolean =>
  line.slice(1).reduce((far, b, k) => far + Math.hypot(b[0] - line[k][0], b[1] - line[k][1]), 0) >= DASH;
