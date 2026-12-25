export type End = { kind: "caught"; since: number; ride: string } | { kind: "free"; since: number } | { kind: "lost"; since: number } | null;
const HOLDS = 2.4, TELLS = 3.5, BLINK = 0.35;
/** How a chase ends. Caught: a hand on the shoulder, the ride goes back, and then he stands free some streets further. Lost: the last leaf fell. */
export const ended = (was: End, { t, held, grips, fell }: { t: number; held: number | null; grips: number; fell: boolean }): End => {
  if (was?.kind === "caught") return t - was.since > HOLDS ? { kind: "free", since: t } : was;
  if (held !== null && t - held >= grips) return { kind: "caught", since: t, ride: "" };
  if (fell) return { kind: "lost", since: t };
  return was && t - was.since > TELLS ? null : was;
};
/** The eyes close for a moment while he is brought to the other street. */
export const dims = (end: End, t: number): boolean => (end?.kind === "caught" && t - end.since > HOLDS - BLINK) || (end?.kind === "free" && t - end.since < BLINK);
export const says = (end: End, { leaves, hidden, fresh }: { leaves: number; hidden: boolean; fresh: boolean }): string => {
  if (end?.kind === "caught") return end.ride ? `Sorry about this. The ${end.ride} goes back.` : "Sorry about this. That is enough for today.";
  if (end?.kind === "free") return "Mind how you go.";
  if (end?.kind === "lost") return "Lost them.";
  if (!leaves) return "";
  if (fresh) return "Mounties are after you. Get out of their sight, and the leaves fall one by one.";
  return hidden ? "They do not see you. Stay out of sight." : "";
};
/** Where he stands free again: some streets away, out of their sight, and as near as that allows. */
export const release = <T extends { x: number; y: number }>(places: readonly T[], from: { x: number; y: number }, least: number, open: (x: number, y: number) => boolean): T | null => {
  let best: T | null = null, far = Infinity;
  for (const p of places) { const d = Math.hypot(p.x - from.x, p.y - from.y); if (d > least && d < far && open(p.x, p.y)) { far = d; best = p; } }
  return best;
};
