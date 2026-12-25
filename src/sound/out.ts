import { ease } from "../chrome/ease.ts";

interface Door { city: GainNode; all: GainNode }
const doors = new Map<BaseAudioContext, Door>(), GLIDE = 0.06, HUSHED = 0.03, RETURNS = 0.7;
/** A step on the slider sounds as large as the one before it, so the loudness follows its square. */
export const strength = (loud: number): number => loud * loud;
ease.on(() => { for (const [c, { all }] of doors) all.gain.setTargetAtTime(strength(ease.get().loud), c.currentTime, GLIDE); });
const door = (c: BaseAudioContext): Door => {
  const had = doors.get(c);
  if (had) return had;
  const made = { city: c.createGain(), all: c.createGain() };
  made.all.gain.value = strength(ease.get().loud);
  made.city.connect(made.all).connect(c.destination);
  doors.set(c, made);
  return made;
};
/** The one way out for every sound, so that the slider in the menu reaches them all. */
export const out = (c: BaseAudioContext): AudioNode => door(c).city;
/** The way out for what is not of the city: the menu, and what the game tells him. It is heard while the city is hushed. */
export const above = (c: BaseAudioContext): AudioNode => door(c).all;
/** The whole city falls silent for some seconds and comes back slowly. */
export const hush = (seconds: number): void => { for (const [c, { city: { gain } }] of doors) { const t = c.currentTime; gain.cancelScheduledValues(t); gain.setTargetAtTime(HUSHED, t, GLIDE); gain.setTargetAtTime(1, t + seconds, RETURNS); } };
