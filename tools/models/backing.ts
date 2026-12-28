type V3 = readonly [number, number, number];
export interface Skin {
  xyz: Float32Array;
  normal: Float32Array;
  list: Uint32Array;
}
const CELL = 0.1,
  REACH = [0.02, 0.06, 0.1];
const MIDDLE: V3 = [1 / 3, 1 / 3, 1 / 3];
const keyOf = (x: number, y: number, z: number): string =>
  `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
const mixed = (from: Float32Array, at: readonly number[], share: V3): V3 => {
  const one = (c: number) =>
    from[at[0] * 3 + c] * share[0] + from[at[1] * 3 + c] * share[1] + from[at[2] * 3 + c] * share[2];
  return [one(0), one(1), one(2)];
};
const corners = (list: Uint32Array, k: number) => [list[k], list[k + 1], list[k + 2]];
const spreads = Array.from({ length: 80 }, (_, last): V3[] => {
  const n = last + 1,
    out: V3[] = [];
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j < n - i; j += 1) {
      const [a, b] = [(i + 1 / 3) / n, (j + 1 / 3) / n];
      out.push([a, b, 1 - a - b]);
    }
  return out;
});
const spreadOf = (xyz: Float32Array, at: readonly number[]): V3[] => {
  const long = Math.max(
    ...[0, 1, 2].map((k) => {
      const [a, b] = [at[k] * 3, at[(k + 1) % 3] * 3];
      return Math.hypot(xyz[a] - xyz[b], xyz[a + 1] - xyz[b + 1], xyz[a + 2] - xyz[b + 2]);
    }),
  );
  return spreads[Math.min(spreads.length, Math.max(2, Math.ceil(long / CELL))) - 1];
};
const cellsOf = ({ xyz, list }: Skin): Set<string> => {
  const cells = new Set<string>();
  for (let k = 0; k < list.length; k += 3) {
    const at = corners(list, k);
    for (const share of spreadOf(xyz, at)) cells.add(keyOf(...mixed(xyz, at, share)));
  }
  return cells;
};
const facing = (skin: Skin, cells: Set<string>, side: number, least: number): boolean[] => {
  const out: boolean[] = [];
  for (let k = 0; k < skin.list.length; k += 3) {
    const at = corners(skin.list, k),
      spread = spreadOf(skin.xyz, at);
    const hits = spread.filter((share) => {
      const p = mixed(skin.xyz, at, share),
        n = mixed(skin.normal, at, share);
      return REACH.some((far) =>
        cells.has(keyOf(p[0] + n[0] * far * side, p[1] + n[1] * far * side, p[2] + n[2] * far * side)),
      );
    }).length;
    out.push(hits / spread.length >= least);
  }
  return out;
};
const picked = (list: Uint32Array, keep: (k: number) => boolean): Uint32Array =>
  list.filter((_, k) => keep(Math.floor(k / 3)));

export const backed = (front: Skin, behind: Skin): { moved: Uint32Array; stays: Uint32Array; proud: Uint32Array } => {
  const covered = facing(behind, cellsOf(front), 1, 0.7),
    moved = picked(behind.list, (k) => covered[k]),
    cells = cellsOf({ ...behind, list: moved }),
    near = (p: V3): boolean =>
      [-1, 0, 1].some((x) =>
        [-1, 0, 1].some((y) =>
          [-1, 0, 1].some((z) => cells.has(keyOf(p[0] + x * CELL, p[1] + y * CELL, p[2] + z * CELL))),
        ),
      );
  return {
    moved,
    stays: picked(behind.list, (k) => !covered[k]),
    proud: picked(front.list, (k) => !near(mixed(front.xyz, corners(front.list, k * 3), MIDDLE))),
  };
};
