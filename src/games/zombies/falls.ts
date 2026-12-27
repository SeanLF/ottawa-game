/** Whoever crawls already only slumps. */
export type Fall = "kneels" | "spins" | "backs" | "whirls" | "flung" | "slumps";
/** How it was hit: which way the shot went, which way it looked, how hard and from how far; `room` is whether nothing stands behind it. `lot` is a number from 0 to 1. */
export interface Shot {
  way: number;
  face: number;
  push: number;
  far: number;
  head: boolean;
  heavy: boolean;
  room: boolean;
  lot: number;
}
const AHEAD = 1,
  BEHIND = 2.1,
  HARD = 3.5,
  NEAR = 9,
  TURNS = 0.8,
  BACKWARD: readonly Fall[] = ["backs", "whirls", "flung"];
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const actOf = ({ way, face, push, far, head, heavy, room, lot }: Shot): Fall => {
  const from = Math.abs(wrap(way - face));
  if (from < AHEAD) return heavy || lot < 0.65 ? "kneels" : "spins";
  if (from < BEHIND) return heavy || lot > 0.6 ? "kneels" : "spins";
  if (push >= HARD && far < NEAR && room && !heavy) return "flung";
  if (head || heavy) return lot < 0.55 ? "backs" : "kneels";
  return lot < 0.42 ? "backs" : lot < 0.74 ? "whirls" : "kneels";
};
/** How it goes down, and which way it turns as it does, so that it falls the way the shot went. Whoever sinks to the knees before the shot stays as it stood. */
export const fallen = (shot: Shot): { act: Fall; face: number } => {
  const act = actOf(shot),
    { way, face } = shot,
    off = wrap((BACKWARD.includes(act) ? way + Math.PI : way) - face);
  return {
    act,
    face: !BACKWARD.includes(act) && Math.abs(off) > BEHIND ? face : face + Math.max(-TURNS, Math.min(TURNS, off)),
  };
};
/** What a hit in the legs does, by how hard all of them were: it limps, and then it can only crawl. */
export const lamed = (legs: number): "whole" | "limps" | "crawls" =>
  legs >= 1.9 ? "crawls" : legs >= 0.9 ? "limps" : "whole";
