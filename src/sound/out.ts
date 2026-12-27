import { ease } from "../chrome/ease.ts";

interface Door {
  city: GainNode;
  music: GainNode;
  voices: GainNode;
  all: GainNode;
}
const doors = new Map<BaseAudioContext, Door>(),
  GLIDE = 0.06,
  HUSHED = 0.03,
  DIPPED = 0.35,
  ATTACK = 0.05,
  RELEASE = 0.7 / 3,
  RETURNS = 0.7,
  /** Behind the menu the city is silent, and the music plays far away. */ FAR = 0.3,
  SHUTS = 0.12;
const readings = new Set<number>();
let shut = false,
  /** He is choosing music: it plays near, though the city is silent. */ choosing = false,
  hushed = 0,
  radio = 1,
  beat: ReturnType<typeof setTimeout> | undefined,
  last = performance.now();
const away = (): number => (shut && !choosing ? FAR : 1);
const deadline = (now: number): number => {
  for (const end of readings) if (end <= now) readings.delete(end);
  return ease.get().voices ? Math.max(0, ...readings) : 0;
};
const under = (now: number, dip: number): number => (now < hushed ? HUSHED : now < dip ? DIPPED : 1);
/** What plays outside of the graph is told here how much of it may be heard: the live radio. */
export const beside = new (class extends Set<(share: number) => void> {
  override add(tell: (share: number) => void): this {
    super.add(tell);
    tell(ease.get().mute ? 0 : radio);
    return this;
  }
})();
const follows = (): void => {
  clearTimeout(beat);
  const now = performance.now(),
    dip = deadline(now),
    share = under(now, dip),
    to = ease.get().mute ? 0 : Math.min(away(), share);
  const rate = ease.get().mute
    ? GLIDE
    : to < radio && share < 1
      ? share === HUSHED
        ? GLIDE
        : ATTACK
      : to > radio
        ? RELEASE
        : SHUTS;
  radio =
    Math.abs(to - radio) < (ease.get().mute ? 0.007 : 0.001)
      ? to
      : to + (radio - to) * Math.exp((last - now) / (rate * 1000));
  last = now;
  for (const tell of beside) tell(radio);
  if (radio !== to) beat = setTimeout(follows, 16);
  else if (Math.max(hushed, dip) > now)
    beat = setTimeout(follows, Math.min(...[hushed, dip].filter((end) => end > now)) - now);
};
/** A step on the slider sounds as large as the one before it, so the loudness follows its square. */
export const strength = (loud: number): number => loud * loud;
const level = (): number => (ease.get().mute ? 0 : strength(ease.get().loud));
let master = level(),
  voice = ease.get().voices,
  muted = ease.get().mute;
ease.on(({ voices, mute }) => {
  const to = level();
  for (const [c, gains] of doors) {
    const t = c.currentTime;
    if (to !== master || mute !== muted) {
      if (muted) gains.all.gain.cancelScheduledValues(t);
      gains.all.gain.setTargetAtTime(to, t, GLIDE);
      if (mute) gains.all.gain.setValueAtTime(0, t + GLIDE * 5);
    }
    if (voices !== voice) gains.voices.gain.setTargetAtTime(strength(voices), t, GLIDE);
  }
  const changed = !voices !== !voice,
    switched = mute !== muted;
  master = to;
  voice = voices;
  muted = mute;
  if (changed && readings.size) moves(RELEASE);
  else if (switched) {
    last = performance.now();
    follows();
  }
});
const buses = ({ city, music }: Door) =>
  [
    [city.gain, shut ? 0 : 1],
    [music.gain, away()],
  ] as const;
const moves = (rate: number, one?: [BaseAudioContext, Door]): void => {
  const now = performance.now(),
    dip = deadline(now),
    share = under(now, dip);
  for (const [c, gains] of one ? [one] : doors)
    for (const [gain, back] of buses(gains)) {
      const t = c.currentTime;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(Math.min(share, back), t, rate);
      if (hushed > now)
        gain.setTargetAtTime(Math.min(dip > hushed ? DIPPED : 1, back), t + (hushed - now) / 1000, RETURNS);
      if (dip > Math.max(now, hushed)) gain.setTargetAtTime(back, t + (dip - now) / 1000, RELEASE);
    }
  if (!one) {
    last = now;
    follows();
  }
};
const door = (c: BaseAudioContext): Door => {
  const had = doors.get(c);
  if (had) return had;
  const made = { city: c.createGain(), music: c.createGain(), all: c.createGain(), voices: c.createGain() };
  const now = performance.now(),
    share = under(now, deadline(now));
  made.all.gain.value = level();
  made.voices.gain.value = strength(ease.get().voices);
  for (const [gain, back] of buses(made)) gain.value = Math.min(share, back);
  made.city.connect(made.all).connect(c.destination);
  made.music.connect(made.all);
  made.voices.connect(made.all);
  doors.set(c, made);
  if (share < 1) moves(GLIDE, [c, made]);
  return made;
};
/** The one way out for every sound, so that the slider in the menu reaches them all. */
export const out = (c: BaseAudioContext): AudioNode => door(c).city;
/** The way out for the music, which goes on quietly while the city is silent behind the menu. */
export const tunes = (c: BaseAudioContext): AudioNode => door(c).music;
export const voices = (c: BaseAudioContext): AudioNode => door(c).voices;
/** The way out for what is not of the city: the menu, and what the game tells him. It is heard while the city is hushed. */
export const above = (c: BaseAudioContext): AudioNode => door(c).all;
/** The whole city falls silent for some seconds and comes back slowly. */
export const hush = (seconds: number): void => {
  hushed = Math.max(hushed, performance.now() + seconds * 1000);
  moves(GLIDE);
};
export const dips = (seconds: number): (() => void) => {
  if (!ease.get().voices) return () => {};
  const end = performance.now() + seconds * 1000;
  readings.add(end);
  moves(ATTACK);
  return () => {
    if (readings.delete(end)) moves(RELEASE);
  };
};
/** He opens the menu, or closes it: engines, sirens, steps and voices of the street stay behind the door. */
export const behindDoor = (on: boolean): void => {
  if (on !== shut) {
    shut = on;
    moves(SHUTS);
  }
};
/** While the page of the music is open. */
export const listening = (on: boolean): void => {
  choosing = on;
  moves(SHUTS);
};
let meter: { c: BaseAudioContext; node: AnalyserNode; wave: Float32Array<ArrayBuffer> } | null = null;
export const heard = (c: BaseAudioContext): string => {
  if (meter?.c !== c) {
    const node = c.createAnalyser();
    node.fftSize = 2048;
    door(c).all.connect(node);
    meter = { c, node, wave: new Float32Array(node.fftSize) };
  }
  if (ease.get().mute) return "muted";
  meter.node.getFloatTimeDomainData(meter.wave);
  return `${Math.round(
    20 *
      Math.log10(
        Math.max(
          1e-5,
          meter.wave.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
        ),
      ),
  )} dB, ${c.destination.maxChannelCount} channels`;
};
