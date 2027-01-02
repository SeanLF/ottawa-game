export interface Deed {
  leaves: number;
  says: string;
}
export interface Limits {
  most: number;
  falls: number;
  tells: number;
}
export interface Law {
  leaves: number;
  why: string;
  since: number;
  hidden: number;
}
export const CLEAN: Law = { leaves: 0, why: "", since: -Infinity, hidden: 0 };
export const did = (law: Law, deed: Deed, seen: boolean, t: number, { most }: Limits, what = ""): Law =>
  seen
    ? {
        leaves: Math.min(most, law.leaves + deed.leaves),
        why: deed.says.replace("{ride}", what).replace(/\ba (?=[aeiou])/, "an "),
        since: t,
        hidden: t,
      }
    : law;
export const pass = (law: Law, seen: boolean, t: number, { falls }: Limits): Law => {
  if (!law.leaves) return law;
  if (seen) return { ...law, hidden: t };
  return t - law.hidden < falls ? law : { ...law, leaves: law.leaves - 1, hidden: law.hidden + falls };
};
export const eased = (law: Law, by: number, t: number): Law => ({
  ...law,
  leaves: Math.max(0, law.leaves - by),
  hidden: t,
});
export const waits = (law: Law, dt: number, pace: number): Law =>
  law.leaves ? { ...law, hidden: law.hidden + dt * (1 - pace) } : law;
export const fades = ({ leaves, hidden }: Law, t: number, { falls }: Limits): number =>
  leaves ? Math.max(0, Math.min(1, (t - hidden) / falls)) : 0;
export const ahead = (law: Law, t: number, limits: Limits): number =>
  (law.leaves - fades(law, t, limits)) / limits.most;
export const reason = ({ why, since }: Law, t: number, { tells }: Limits): string => (t - since < tells ? why : "");

interface Looker {
  x: number;
  y: number;
  face: number;
}
export const witnessed = (
  all: Iterable<Looker>,
  { x, y }: { x: number; y: number },
  { far, close }: { far: number; close: number },
): boolean => {
  for (const p of all) {
    const dx = x - p.x,
      dy = y - p.y,
      off = Math.hypot(dx, dy);
    if (off < close || (off < far && dx * Math.cos(p.face) + dy * Math.sin(p.face) > off * 0.25)) return true;
  }
  return false;
};
export const tally = <T>(
  was: ReadonlyMap<T, number>,
  who: Iterable<T>,
  t: number,
  { many, within }: { many: number; within: number },
): { now: ReadonlyMap<T, number>; full: boolean } => {
  const now = new Map([...was].filter(([, at]) => t - at < within));
  for (const one of who) if (!now.has(one)) now.set(one, t);
  return now.size >= many ? { now: new Map(), full: true } : { now, full: false };
};
