import { MINE } from "../people/mine.ts";

type Three = [number, number, number];
/** The middles of the heads that coats were made for, and the rounds of the heads that helmets were made for. */
export interface Heads {
  middles: Record<string, { skull: Three } | undefined>;
  rounds: Record<string, { skull: { size: Three } } | undefined>;
}
/** The head of whoever is drawn, and whose row in the wardrobe he has. A horse is drawn by the same code and has neither: it takes those of the first of them, and wears nothing of his. */
export const headOf = (id: string, { middles, rounds }: Heads): { known: string; skull: Three; size: Three } => {
  const known = middles[id] ? id : MINE.person,
    skull = middles[known]?.skull,
    size = (rounds[id] ?? rounds[MINE.person])?.skull.size;
  if (!skull || !size) throw new Error(`no head for ${id}`);
  return { known, skull, size };
};
