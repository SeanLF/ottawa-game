import type { Post, Topped } from "../../base/core/body-collision.ts";

export interface Foot {
  west: number;
  east: number;
  back: number;
  front: number;
}
interface Stance {
  ahead: "x" | "z";
  wide: number;
  tall: number;
}
const LEAST = 0.15,
  MOST = 0.6,
  ACROSS = 14,
  plain: Stance = { ahead: "z", wide: 1, tall: 1 },
  along: Stance = { ...plain, ahead: "x" };
const own: Record<string, Stance> = { "kit/lamp_street": { ahead: "x", wide: 1.45, tall: 1.7 }, "kit/hoop": along };
export const stance = (model: string): Stance => own[model] ?? (/^(kit|shop)\//.test(model) ? plain : along);
export const spin = (model: string, turn: number): number => turn + (stance(model).ahead === "z" ? Math.PI / 2 : 0);
const spread = (from: number, to: number, r: number): number[] => {
  const room = to - from - 2 * r,
    n = room > 0.05 ? Math.ceil(room / (r * 1.5)) + 1 : 1;
  return Array.from({ length: n }, (_, k) => (n === 1 ? (from + to) / 2 : from + r + (room * k) / (n - 1)));
};
export const footing = (
  { west, east, back, front }: Foot,
  { x, y, angle, size, tall }: { x: number; y: number; angle: number; size: number; tall: number },
): Topped<Post>[] => {
  const long = east - west,
    deep = front - back,
    r = Math.max(LEAST, Math.min(Math.min(long, deep) / 2, Math.max(MOST, Math.max(long, deep) / ACROSS))),
    c = Math.cos(angle),
    s = Math.sin(angle);
  return spread(west, east, r).flatMap((a) =>
    spread(back, front, r).map((b) => ({
      x: x + (a * c + b * s) * size,
      y: y + (a * s - b * c) * size,
      r: r * size,
      tall,
    })),
  );
};
