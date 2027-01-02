export const EACH = 14;
export const vented = (vents: readonly (readonly number[])[]): { at: number[]; soot: number[] } => ({
  at: vents.flatMap(([x, y, z, size]) => Array.from({ length: EACH }, () => [x, z, -y, size]).flat()),
  soot: vents.flatMap(([, , , , dark = 0]) => Array.from({ length: EACH }, () => dark)),
});
