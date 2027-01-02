import { halts } from "./gait.ts";
import type { Part } from "./person.ts";
import type { Turn } from "./person-turn.ts";
import type { walkingAnimations } from "./walking-animations.ts";

type Needs = Pick<ReturnType<typeof walkingAnimations>, "legs" | "rides">;

export const personAnimating = (needs: Needs) => {
  const { legs, rides } = needs;
  const feelsPace = ({ p, order, tied, wasX, wasY, dt }: Turn, g: Part["gait"]): number => {
    const far = dt > 0 ? Math.hypot(p.x - wasX, p.y - wasY) / dt : 0;
    g.vx = dt > 0 ? (p.x - wasX) / dt : 0;
    g.vy = dt > 0 ? (p.y - wasY) / dt : 0;
    if (order?.ill !== undefined || order?.backs || tied) g.v += (far - g.v) * Math.min(1, dt * 9);
    return far;
  };
  const animates = (turn: Turn): void => {
    const { p, part, order, lead, holds } = turn;
    if (!part) return;
    const g = part.gait;
    if (!lead && (holds || (!order && !p.pace))) halts(g);
    const far = feelsPace(turn, g);
    if (order?.mount) rides(p, part, far < g.v ? far : g.v);
    else if (order?.since === undefined) legs(p, part, g.v);
  };
  return { animates };
};
