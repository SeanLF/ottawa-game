import type { Kerb } from "../roads.ts";

export interface Verge { pace: number; wide: number; inside: number; tilt: number; hand: number }
const ALONG = 0.86, FREE = { most: Infinity, side: 0 }, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const rein = ({ pace, wide, inside, tilt, hand }: Verge, face: number, kerb: Kerb | null): { most: number; side: number } => {
  if (!kerb || kerb.off > wide || kerb.off < -inside * 2.5) return FREE;
  const { off, dx, dy, nx, ny } = kerb, c = Math.cos(face), s = Math.sin(face), most = off > 0 ? pace : Infinity;
  if (Math.abs(c * nx + s * ny) > ALONG) return { most, side: 0 };
  const way = c * dx + s * dy < 0 ? -1 : 1, much = Math.max(-0.3, Math.min(1, (off + inside) / (wide * 0.6))) * tilt, goal = Math.atan2(dy * way * Math.cos(much) + ny * Math.sin(much), dx * way * Math.cos(much) + nx * Math.sin(much));
  return { most, side: Math.max(-hand, Math.min(hand, -2 * wrap(goal - face))) };
};
