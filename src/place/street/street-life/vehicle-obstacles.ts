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
