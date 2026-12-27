import type { Folk, Order, Person } from "../people/folk";

/** Whoever walks by stops, turns to the band and listens. Some film it, and when the music is over some clap. Written by the band, read by the crowd. */
const LESSON = "cheers-1",
  NEAR = 20,
  LANE = 5,
  MINDS = 0.75,
  FACES = 0.02;
export interface Band {
  x: number;
  y: number;
  face: number /** Metres from its middle to its first and its last. */;
  half: number;
  quiet: boolean;
}
/** What somebody does with this luck, 0 to 1, who stands there: nobody stops in the lane before them. */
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
