export const nearestTo = (
  models: readonly string[],
  from: { x: number; y: number },
  out: readonly { model: string; x: number; y: number }[],
): readonly [number, number] | null => {
  const far = (p: { x: number; y: number }): number => Math.hypot(p.x - from.x, p.y - from.y),
    [one] = out.filter((p) => models.includes(p.model)).sort((a, b) => far(a) - far(b));
  return one ? [one.x, one.y] : null;
};
