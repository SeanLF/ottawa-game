import type { Folk } from "../people/crowd.ts";
import type { Order, Person } from "../people/person.ts";

const LESSON = "cheers-1",
  NEAR = 20,
  LANE = 5,
  MINDS = 0.75,
  FACES = 0.02;
export interface Band {
  x: number;
  y: number;
  face: number;
  half: number;
  quiet: boolean;
}
export const minds = (
  { x, y, face, half, quiet }: Band,
  p: { x: number; y: number },
  luck: number,
): "stand" | "films" | "claps" | null => {
  const dx = p.x - x,
    dy = p.y - y,
    along = dx * Math.cos(face) + dy * Math.sin(face),
    aside = Math.abs(dy * Math.cos(face) - dx * Math.sin(face)),
    past = Math.max(0, Math.abs(along) - half);
  if (luck > MINDS || aside < LANE || Math.hypot(past, aside) > NEAR) return null;
  const pick = luck / MINDS;
  return pick > 0.85 ? "films" : quiet && pick < 0.6 ? "claps" : "stand";
};
let taught: Folk | null = null,
  knows = false;
export const watching = {
  now: null as Band | null,
  teaches: (crowd: Folk | null): void => {
    if (!crowd || crowd === taught) return;
    taught = crowd;
    knows = false;
    crowd
      .learn(LESSON)
      .then(() => {
        knows = true;
      })
      .catch((e: unknown) => {
        taught = null;
        console.warn("nobody claps", String(e));
      });
  },
  of: (p: Person): Order | null => {
    const { now } = watching,
      does = now && minds(now, p, (p.own * 0.7071) % 1);
    return now && does
      ? { act: does === "claps" && !knows ? "stand" : does, pace: FACES, to: [now.x - p.x, now.y - p.y] }
      : null;
  },
};
