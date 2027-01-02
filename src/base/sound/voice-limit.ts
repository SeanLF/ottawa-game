export interface Voice {
  loud: number;
  until: number;
  end: () => void;
}
const MOST = 16;
const CLEARLY = 1.4;
export const gives = (voices: readonly Voice[], loud: number, most = MOST): Voice | null | false => {
  if (voices.length < most) return null;
  const least = voices.reduce((a, b) => (b.loud < a.loud ? b : a));
  return loud > least.loud * CLEARLY && least;
};
const all = new Set<Voice>();
export const enter = (now: number, voice: Voice): boolean => {
  for (const v of all) if (v.until < now) all.delete(v);
  const out = gives([...all], voice.loud);
  if (out === false) return false;
  if (out) {
    all.delete(out);
    out.end();
  }
  all.add(voice);
  return true;
};
export const leave = (voice: Voice): void => {
  all.delete(voice);
};
