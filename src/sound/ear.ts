import { out, tunes } from "./out.ts";

/** What plays the songs: made once, because Safari lets only those play later that began inside a key press. */
export interface Player { own: HTMLAudioElement; gain: GainNode; free: boolean }
const WAKES = ["keydown", "pointerdown", "pointerup", "touchend"], BOTH = 2;
let c: AudioContext | null = null, players: Player[] = [], air: HTMLAudioElement | null = null, band: (Player & { side: StereoPannerNode }) | null = null;
/** With `?still` in the address nothing sounds. */
export const silent = (): boolean => new URLSearchParams(location.search).has("still");
/** The one context of the page (each one costs a thread of its own), or `null` while the browser keeps it silent. What is asked for until then is dropped, or all of it would sound at once later. */
export const ear = (): AudioContext | null => (c?.state === "running" ? c : null);
/** A player that no song needs. */
export const player = (): Player | null => (ear() && players.find(({ free }) => free)) || null;
/** The element for the live radio, which cannot go through the context; see aerial.ts. */
export const aerial = (): HTMLAudioElement | null => (ear() ? air : null);
/** What plays the music of a stage in the city: a sound of the street, not of his radio. */
export const stand = () => (ear() ? band : null);
/** The page is hidden: nothing new begins. */
export const away = (): boolean => document.hidden;
/** A second of nothing. As a `data:` address of a few samples it stops the whole page in Safari 27, so it is a file of its own. */
const nothing = (): string => {
  const rate = 8000, b = new ArrayBuffer(44 + rate), v = new DataView(b), text = (at: number, s: string): void => { [...s].forEach((l, k) => { v.setUint8(at + k, l.charCodeAt(0)); }); };
  text(0, "RIFF"); v.setUint32(4, 36 + rate, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, "data"); v.setUint32(40, rate, true);
  new Uint8Array(b, 44).fill(128);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
};
const make = (into: AudioContext): void => {
  if (players.length) return;
  const silence = nothing();
  air = new Audio(silence);
  air.play().catch(() => {});
  players = Array.from({ length: BOTH }, () => {
    const own = new Audio(silence), gain = into.createGain();
    gain.gain.value = 0;
    into.createMediaElementSource(own).connect(gain).connect(tunes(into));
    own.play().catch(() => {});
    return { own, gain, free: true };
  });
  const own = new Audio(silence), gain = into.createGain(), side = into.createStereoPanner();
  gain.gain.value = 0;
  into.createMediaElementSource(own).connect(gain).connect(side).connect(out(into));
  own.play().catch(() => {});
  band = { own, gain, side, free: false };
};
/** A browser lets a page sound only from inside a key press, a click or a tap. The loop of the game is too late for it, and a button of a controller does not count. Called when the city is open: while it loads, the part of the browser that sounds is busy with the shaders. */
export const wakes = (heard: (yes: boolean) => void): void => {
  if (silent()) return;
  const wake = (): void => { const own = (c ??= new AudioContext()); own.onstatechange = () => { heard(own.state === "running"); }; if (own.state !== "running") own.resume().catch(() => {}); make(own); };
  for (const kind of WAKES) addEventListener(kind, wake, { capture: true, passive: true });
};
/** Whether the browser still keeps the page silent. */
export const deaf = (): boolean => !silent() && !ear();
