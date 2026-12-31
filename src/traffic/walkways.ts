export interface Way {
  kind: number;
  ends: [number, number];
  at: number[];
  far: number[];
  long: number;
  fits: boolean | null;
  done: number;
}
export const walkways = (raw: readonly number[][], grid: number) => {
  const meets = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    walked = new Map<number, Way>();
  raw.forEach(([, a, b, , x, y], k) => {
    for (const e of [a, b]) meets.set(e, [...(meets.get(e) ?? []), k]);
    const cell = `${Math.floor(x / grid)},${Math.floor(y / grid)}`;
    near.set(cell, (near.get(cell) ?? new Set()).add(k));
  });
  const wayAt = (k: number): Way => {
    const had = walked.get(k);
    if (had) return had;
    const [kind, a, b, , ...at] = raw[k],
      far = [0];
    for (let q = 2; q < at.length; q += 2)
      far.push(far[far.length - 1] + Math.hypot(at[q] - at[q - 2], at[q + 1] - at[q - 1]));
    const made: Way = { kind, ends: [a, b], at, far, long: far[far.length - 1], fits: null, done: -1e9 };
    walked.set(k, made);
    return made;
  };
  return { meets, near, wayAt, walked };
};
