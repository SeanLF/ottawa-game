export const belly = (tops: readonly number[], thick: number, z: number): number | null => {
  const over = tops.map((h) => h - thick).filter((h) => h > z);
  return over.length ? Math.min(...over) : null;
};
