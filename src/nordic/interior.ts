export interface Card {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
  out: number;
  deep: number;
  hex: string;
  glow: boolean;
}
export const BACK = -0.95;
const FRONT = -0.45,
  BOARD = 0.04,
  FLOOR = 0.12;
const WALLS = ["#8a6a4c", "#c79c66", "#8d9a94", "#a3a284"],
  WOOD = "#6e5138";
const GOODS = [
  ["#7a3b33", "#35524a", "#c2a15a", "#3a4a66", "#d8cdb4"],
  ["#c98d45", "#b06f2e", "#dcb170", "#e8d9b5"],
  ["#3f4a5e", "#9c5a4a", "#d9d2c0", "#5e6e56", "#b9965c"],
  ["#4f6b3c", "#7b8f4a", "#c25b52", "#d9b13f", "#8a6aa0"],
];
const roll = (a: number, b: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
export const inside = (kind: number, from: number, to: number, sill: number, head: number, seed: number): Card[] => {
  const wide = to - from,
    k = kind % WALLS.length;
  if (wide < 0.4) return [];
  const out: Card[] = [
    { u0: from, u1: to, y0: FLOOR, y1: head, out: BACK, deep: 0, hex: WALLS[k], glow: true },
    { u0: from, u1: to, y0: FLOOR, y1: FLOOR, out: -0.14, deep: -0.14 - BACK, hex: WOOD, glow: false },
  ];
  const card = (u: number, w: number, y: number, h: number, at: number, deep: number, hex: string) =>
    out.push({ u0: u, u1: Math.min(to, u + w), y0: y, y1: y + h, out: at, deep, hex, glow: false });
  const row = (
    y: number,
    at: number,
    deep: number,
    size: readonly [number, number],
    tall: readonly [number, number],
    gap: number,
    salt: number,
  ) => {
    for (let u = from + 0.08, n = 0; n < 24; n += 1) {
      const w = size[0] + (size[1] - size[0]) * roll(seed + salt, n);
      if (u + w > to - 0.06) return;
      card(
        u,
        w,
        y,
        tall[0] + (tall[1] - tall[0]) * roll(seed + salt, n + 31),
        at,
        deep,
        GOODS[k][Math.floor(roll(seed + salt, n + 67) * GOODS[k].length)],
      );
      u += w + gap * (0.5 + roll(seed + salt, n + 97));
    }
  };
  card(from + 0.04, wide - 0.08, sill - BOARD, BOARD, FRONT, 0.3, WOOD);
  if (k === 0) {
    row(sill, FRONT - 0.05, 0.2, [0.12, 0.28], [0.2, 0.34], 0.08, 1);
    for (const [n, y] of [1.25, 1.75, 2.2].entries())
      if (y + 0.34 < head) {
        card(from, wide, y - BOARD, BOARD, BACK + 0.2, 0.2, WOOD);
        row(y, BACK + 0.14, 0, [0.09, 0.22], [0.2, 0.33], 0.02, 2 + n);
      }
  }
  if (k === 1) {
    row(sill, FRONT - 0.04, 0.2, [0.22, 0.34], [0.1, 0.17], 0.12, 5);
    for (const [n, y] of [1.35, 1.8].entries())
      if (y + 0.2 < head) {
        card(from, wide, y - BOARD, BOARD, BACK + 0.22, 0.22, WOOD);
        row(y, BACK + 0.16, 0, [0.2, 0.32], [0.11, 0.18], 0.1, 6 + n);
      }
  }
  if (k === 2) {
    row(sill, FRONT - 0.1, 0, [0.3, 0.42], [0.75, 1.05], 0.45, 9);
    card(from, wide, 1.95, BOARD, BACK + 0.2, 0.05, WOOD);
    row(0.9, BACK + 0.18, 0, [0.26, 0.36], [0.8, 1.03], 0.06, 10);
  }
  if (k === 3) {
    row(sill, FRONT, 0.18, [0.18, 0.28], [0.14, 0.24], 0.16, 12);
    row(sill + 0.18, FRONT - 0.09, 0, [0.26, 0.42], [0.22, 0.46], 0.08, 13);
    row(FLOOR, BACK + 0.2, 0.2, [0.3, 0.5], [0.5, 1.2], 0.14, 14);
  }
  return out;
};
