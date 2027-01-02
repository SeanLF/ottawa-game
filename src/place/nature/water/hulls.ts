export interface Hull {
  long: number;
  wide: number;
  deep: number;
  lift: number;
  blunt: number;
  full: number;
}
export const ribs = (
  { long, wide, deep, lift, blunt, full }: Hull,
  cuts = 14,
  sides = 8,
): [x: number, y: number, z: number][][] =>
  Array.from({ length: cuts + 1 }, (_, i) => {
    const t = (i / cuts) * 2 - 1,
      half = (wide / 2) * Math.max(t < 0 ? blunt : 0, (1 - Math.abs(t) ** full) ** 0.75),
      high = deep + lift * Math.abs(t) ** 3,
      low = deep * 0.55 * Math.abs(t) ** 6;
    return Array.from({ length: sides + 1 }, (_, j) => {
      const a = Math.PI * (j / sides);
      return [(t * long) / 2, -Math.cos(a) * half, high - (high - low) * Math.sin(a) ** 0.6];
    });
  });
export const hulls = {
  canoe: { long: 5, wide: 0.92, deep: 0.36, lift: 0.2, blunt: 0, full: 2.2 },
  kayak: { long: 4.4, wide: 0.64, deep: 0.26, lift: 0.1, blunt: 0, full: 1.7 },
  rowing: { long: 3.9, wide: 1.4, deep: 0.5, lift: 0.14, blunt: 0.62, full: 2.4 },
} satisfies Record<string, Hull>;
