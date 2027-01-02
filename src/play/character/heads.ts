import { MINE } from "../../life/people/player-model.ts";

type Three = [number, number, number];
export interface Heads {
  middles: Record<string, { skull: Three } | undefined>;
  rounds: Record<string, { skull: { size: Three } } | undefined>;
}
export const headOf = (id: string, { middles, rounds }: Heads): { known: string; skull: Three; size: Three } => {
  const known = middles[id] ? id : MINE.person,
    skull = middles[known]?.skull,
    size = (rounds[id] ?? rounds[MINE.person])?.skull.size;
  if (!skull || !size) throw new Error(`no head for ${id}`);
  return { known, skull, size };
};
