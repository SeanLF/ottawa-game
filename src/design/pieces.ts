export interface Run {
  from: number;
  to: number;
  low: number;
  high: number;
}
/** Cuts a list of triangles into runs of at most `most` triangles, each with the stretch of corners it needs. The files keep triangles that share corners next to each other, so the stretches hardly overlap. */
export const runs = (index: ArrayLike<number>, most: number): Run[] => {
  const out: Run[] = [],
    step = most * 3;
  for (let from = 0; from < index.length; from += step) {
    const to = Math.min(index.length, from + step);
    let low = Number.POSITIVE_INFINITY,
      high = 0;
    for (let k = from; k < to; k += 1) {
      const at = index[k];
      if (at < low) low = at;
      if (at > high) high = at;
    }
    out.push({ from, to, low, high: high + 1 });
  }
  return out;
};
