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
interface Spot { x: number; y: number }
const BEHIND = 2.5, AHEAD = 12, BROAD = 0.9, STEP = 0.5, ASIDE = 1.2;
/** Where somebody walks he can stand too: with the street before him, never a wall. Null where neither way along it is open. */
export const outlook = ({ x, y, face }: Spot & { face: number }, open: (x: number, y: number) => boolean): (Spot & { face: number }) | null => {
  for (const turn of [face, face + Math.PI]) for (const side of [ASIDE, -ASIDE]) {
    const c = Math.cos(turn), s = Math.sin(turn), at = { x: x - s * side, y: y + c * side };
    let clear = true;
    for (let d = -BEHIND; clear && d <= AHEAD; d += STEP) for (const w of [-BROAD, 0, BROAD]) clear &&= open(at.x + c * d - s * w, at.y + s * d + c * w);
    if (clear) return { ...at, face: turn };
  }
  return null;
};
/** Where he stands free again: some streets away, and as near as that and an open place allow. */
export const release = <T extends Spot, P>(places: readonly T[], from: Spot, least: number, place: (p: T) => P | null): P | null => {
  const all = places.map((p) => ({ p, far: Math.hypot(p.x - from.x, p.y - from.y) })).filter(({ far }) => far > least).sort((a, b) => a.far - b.far);
  for (const { p } of all) { const found = place(p); if (found) return found; }
  return null;
};
