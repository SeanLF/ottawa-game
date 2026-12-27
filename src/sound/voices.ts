/** What sounds now: how loud it is where he stands, until when, and how to end it. */
export interface Voice {
  loud: number;
  until: number;
  end: () => void;
}
const MOST = 16;
const CLEARLY = 1.4;
/** Which voice has to go so that one more can be heard: null when there is room, false when the new one is too quiet to push another out. */
export const gives = (voices: readonly Voice[], loud: number, most = MOST): Voice | null | false => {
  if (voices.length < most) return null;
  const least = voices.reduce((a, b) => (b.loud < a.loud ? b : a));
  return loud > least.loud * CLEARLY && least;
};
const all = new Set<Voice>();
/** Lets a voice in if he could tell it from the others. */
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
