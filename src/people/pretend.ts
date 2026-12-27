/** Somebody shot with a finger plays along: most of the grown throw themselves down, hold the spot, get up and laugh; the others and the old put their hands up first. Children cheer. An officer only shakes the head. */
export interface Played {
  act: "struck" | "holds" | "wake" | "yields" | "paint-laugh" | "paint-cheer" | "refuses";
  since: number;
  lies?: true;
}
export interface Player {
  own: number;
  child: boolean;
  old: boolean;
  officer: boolean;
}
export interface Lengths {
  struck: number;
  wake: number;
  refuses: number;
}
const DROPS = 0.65,
  LIES = [1.4, 3.2] as const,
  YIELDS = 1.8,
  LAUGHS = 1.8;
/** The lessons in which people learn all of it. */
export const LESSONS = ["undead-4", "alarmed-1", "paintball-1", "manners-1"] as const;
export const pretends = (
  { own, child, old, officer }: Player,
  since: number,
  t: number,
  { struck, wake, refuses }: Lengths,
): Played | null => {
  const age = t - since,
    laughs = (at: number): Played | null =>
      age < at + LAUGHS ? { act: child ? "paint-cheer" : "paint-laugh", since: since + at } : null;
  if (age < 0) return null;
  if (officer) return age < refuses ? { act: "refuses", since } : null;
  if (child || old || (own * 0.7548776662) % 1 >= DROPS)
    return age < YIELDS ? { act: "yields", since } : laughs(YIELDS);
  const rises = struck + LIES[0] + (LIES[1] - LIES[0]) * ((own * 0.5698402909) % 1);
  if (age < struck) return { act: "struck", since, lies: true };
  if (age < rises) return { act: "holds", since: since + struck, lies: true };
  return age < rises + wake ? { act: "wake", since: since + rises } : laughs(rises + wake);
};
