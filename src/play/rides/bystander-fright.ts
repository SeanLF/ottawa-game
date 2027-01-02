import type { Rush } from "./dodge-rules.ts";

export type Fright = "startle" | "fist" | "shield";
export interface Shy {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  act?: Fright;
}
export interface Onlooker {
  x: number;
  y: number;
  own: number;
  child: boolean;
}
const SLOW = 2.5,
  SOON = 1.1,
  SEEN = 2.4,
  PAST = 7,
  LOOK = 0.6,
  LONG: Record<Fright, number> = { startle: 1.1, shield: 2.2, fist: 2.6 };
const nerve = (own: number, salt: number): number => (own * salt) % 1;
export const alarm = (
  { x, y, own, child }: Onlooker,
  { x: rx, y: ry, vx, vy, dread = 0, down = false }: Rush,
): Shy | null => {
  const dx = x - rx,
    dy = y - ry,
    far = Math.hypot(dx, dy),
    speed = Math.hypot(vx, vy),
    brave = nerve(own, 0.6180339887),
    ux = speed ? vx / speed : 1,
    uy = speed ? vy / speed : 0;
  const shy = (act?: Fright): Shy => ({
    x: rx,
    y: ry,
    dx: ux,
    dy: uy,
    left: act ? LONG[act] : LOOK,
    ...(act ? { act } : {}),
  });
  if (down) return far > 16 ? null : shy(far < 6 && brave < dread ? (child ? "shield" : "startle") : undefined);
  if (speed < SLOW) return null;
  const along = dx * ux + dy * uy,
    off = Math.abs(dy * ux - dx * uy);
  if (along > speed * SEEN * (0.4 + dread * 0.6) || along < -PAST || off > 2.5 + dread * 5) return null;
  if (along < -1) return shy(off < 3.2 && nerve(own, 0.7548776662) < dread * 0.4 ? "fist" : undefined);
  return shy(
    along < speed * SOON && off < 1.2 + dread * 1.8 && (child || brave < dread)
      ? child
        ? "shield"
        : "startle"
      : undefined,
  );
};
