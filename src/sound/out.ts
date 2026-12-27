import { ease } from "../chrome/ease.ts";

interface Door { city: GainNode; music: GainNode; all: GainNode }
const doors = new Map<BaseAudioContext, Door>(), GLIDE = 0.06, HUSHED = 0.03, RETURNS = 0.7, /** Behind the menu the city is silent, and the music plays far away. */ FAR = 0.3, SHUTS = 0.12;
let shut = false, /** He is choosing music: it plays near, though the city is silent. */ choosing = false;
const away = (): number => (shut && !choosing ? FAR : 1);
/** What plays outside of the graph is told here how much of it may be heard: the live radio. */
export const beside = new Set<(share: number) => void>();
/** A step on the slider sounds as large as the one before it, so the loudness follows its square. */
export const strength = (loud: number): number => loud * loud;
ease.on(() => { for (const [c, { all }] of doors) all.gain.setTargetAtTime(strength(ease.get().loud), c.currentTime, GLIDE); });
const door = (c: BaseAudioContext): Door => {
  const had = doors.get(c);
  if (had) return had;
  const made = { city: c.createGain(), music: c.createGain(), all: c.createGain() };
  made.all.gain.value = strength(ease.get().loud);
  made.city.gain.value = shut ? 0 : 1;
  made.music.gain.value = away();
  made.city.connect(made.all).connect(c.destination);
  made.music.connect(made.all);
  doors.set(c, made);
  return made;
};
/** The one way out for every sound, so that the slider in the menu reaches them all. */
export const out = (c: BaseAudioContext): AudioNode => door(c).city;
/** The way out for the music, which goes on quietly while the city is silent behind the menu. */
export const tunes = (c: BaseAudioContext): AudioNode => door(c).music;
/** The way out for what is not of the city: the menu, and what the game tells him. It is heard while the city is hushed. */
export const above = (c: BaseAudioContext): AudioNode => door(c).all;
/** The whole city falls silent for some seconds and comes back slowly. */
export const hush = (seconds: number): void => {
  for (const tell of beside) tell(HUSHED);
  setTimeout(() => { for (const tell of beside) tell(away()); }, seconds * 1000);
  for (const [c, { city, music }] of doors) for (const [{ gain }, back] of [[city, shut ? 0 : 1], [music, away()]] as const) {
    const t = c.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(Math.min(HUSHED, back), t, GLIDE);
    gain.setTargetAtTime(back, t + seconds, RETURNS);
  }
};
/** He opens the menu, or closes it: engines, sirens, steps and voices of the street stay behind the door. */
export const behindDoor = (on: boolean): void => {
  if (on === shut) return;
  shut = on;
  moves();
};
const moves = (): void => {
  for (const tell of beside) tell(away());
  for (const [c, { city, music }] of doors) for (const [{ gain }, to] of [[city, shut ? 0 : 1], [music, away()]] as const) { gain.cancelScheduledValues(c.currentTime); gain.setTargetAtTime(to, c.currentTime, SHUTS); }
};
/** While the page of the music is open. */
export const listening = (on: boolean): void => { choosing = on; moves(); };
let meter: { c: BaseAudioContext; node: AnalyserNode; wave: Float32Array<ArrayBuffer> } | null = null;
/** For the statistics: how loud the page is right now at its peak, in decibels below the loudest, and what it goes out to. It listens from the first question on. */
export const heard = (c: BaseAudioContext): string => {
  if (meter?.c !== c) { const node = c.createAnalyser(); node.fftSize = 2048; door(c).all.connect(node); meter = { c, node, wave: new Float32Array(node.fftSize) }; }
  meter.node.getFloatTimeDomainData(meter.wave);
  return `${Math.round(20 * Math.log10(Math.max(1e-5, meter.wave.reduce((m, v) => Math.max(m, Math.abs(v)), 0))))} dB, ${c.destination.maxChannelCount} channels`;
};
