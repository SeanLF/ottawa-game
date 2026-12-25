import { ease } from "../chrome/ease.ts";

const doors = new Map<BaseAudioContext, GainNode>(), GLIDE = 0.06;
/** A step on the slider sounds as large as the one before it, so the loudness follows its square. */
export const strength = (loud: number): number => loud * loud;
ease.on(() => { for (const [c, gain] of doors) gain.gain.setTargetAtTime(strength(ease.get().loud), c.currentTime, GLIDE); });
/** The one way out for every sound, so that the slider in the menu reaches them all. */
export const out = (c: BaseAudioContext): AudioNode => {
  const had = doors.get(c);
  if (had) return had;
  const gain = c.createGain();
  gain.gain.value = strength(ease.get().loud);
  gain.connect(c.destination);
  doors.set(c, gain);
  return gain;
};
