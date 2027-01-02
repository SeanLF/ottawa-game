const CLEAR = 0.3;
export const belly = (tops: readonly number[], thick: number, z: number, seen = -Infinity): number | null => {
  const over = tops.filter((h) => h > seen - CLEAR && h - thick > z).map((h) => h - thick);
  return over.length ? Math.min(...over) : null;
};
