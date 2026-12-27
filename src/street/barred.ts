/** What a school bus with its stop sign out keeps free: posts across the lanes on its left, before and behind it, at which everybody stops who comes from either side. `reach` is how far over the road they stand. */
export const barred = (
  { x, y }: { x: number; y: number },
  { face, front, rear, wide, halts }: { face: number; front: number; rear: number; wide: number; halts: number },
): { x: number; y: number; r: number }[] => {
  const c = Math.cos(face),
    s = Math.sin(face),
    many = Math.ceil(halts / EACH);
  return [front, rear].flatMap((d) =>
    Array.from({ length: many }, (_, k) => {
      const off = wide / 2 + (k + 0.5) * (halts / many);
      return { x: x + c * d - s * off, y: y + s * d + c * off, r: halts / many / 2 };
    }),
  );
};
const EACH = 2;
