export interface Run {
  from: number;
  to: number;
  low: number;
  high: number;
}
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
export const joined = (list: readonly Run[], most: number): Run[][] => {
  const out: Run[][] = [];
  let low = 0,
    high = 0;
  for (const run of list) {
    const from = Math.min(low, run.low),
      to = Math.max(high, run.high),
      last = out.at(-1);
    if (last && to - from <= most) {
      last.push(run);
      [low, high] = [from, to];
    } else {
      out.push([run]);
      ({ low, high } = run);
    }
  }
  return out;
};
