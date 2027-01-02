type Point = [number, number];
export interface Opening {
  open: number;
  high: number;
  head?: "flat" | "round" | "pointed";
  spring?: number;
}
export const archOf = ({ open, high, head = "flat", spring }: Opening) => {
  if (head === "flat") return null;
  const start = spring ?? (head === "round" ? high - open : high - open * Math.sqrt(3)),
    rise = high - start,
    shift = head === "round" ? 0 : (rise * rise - open * open) / (2 * open),
    radius = head === "round" ? (open * open + rise * rise) / (2 * rise) : open + shift,
    centre = head === "round" ? high - radius : start;
  return { shift, radius, centre };
};
const CURVE = 32;
export const outlineOf = (door: Opening): Point[] => {
  const { open, high } = door,
    arch = archOf(door);
  if (!arch)
    return [
      [-open, 0],
      [open, 0],
      [open, high],
      [-open, high],
    ];
  const { shift, radius, centre } = arch,
    from = Math.atan2((door.spring ?? centre) - centre, open + shift),
    to = Math.atan2(high - centre, shift),
    arc = Array.from({ length: CURVE + 1 }, (_, k): Point => {
      const a = from + ((to - from) * k) / CURVE;
      return [radius * Math.cos(a) - shift, centre + radius * Math.sin(a)];
    });
  return [
    [-open, 0],
    [open, 0],
    ...arc,
    ...arc
      .slice(0, -1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
};
