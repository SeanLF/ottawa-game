import { out } from "./out.ts";

/** What plays the songs: made once, because Safari lets only those play later that began inside a key press. */
export interface Player { own: HTMLAudioElement; gain: GainNode; free: boolean }
const WAKES = ["keydown", "pointerdown", "pointerup", "touchend"], BOTH = 2;
let c: AudioContext | null = null, players: Player[] = [];
/** With `?still` in the address nothing sounds. */
export const silent = (): boolean => new URLSearchParams(location.search).has("still");
/** The one context of the page (each one costs a thread of its own), or `null` while the browser keeps it silent. What is asked for until then is dropped, or all of it would sound at once later. */
export const ear = (): AudioContext | null => (c?.state === "running" ? c : null);
/** A player that no song needs. */
export const player = (): Player | null => (ear() && players.find(({ free }) => free)) || null;
/** A second of nothing. As a `data:` address of a few samples it stops the whole page in Safari 27, so it is a file of its own. */
const nothing = (): string => {
  const rate = 8000, b = new ArrayBuffer(44 + rate), v = new DataView(b), text = (at: number, s: string): void => { [...s].forEach((l, k) => { v.setUint8(at + k, l.charCodeAt(0)); }); };
  text(0, "RIFF"); v.setUint32(4, 36 + rate, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, "data"); v.setUint32(40, rate, true);
  new Uint8Array(b, 44).fill(128);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
};
/** Off until it is known why his tab stopped with it. */
const SONGS = false;
const make = (into: AudioContext): void => {
  if (!SONGS || players.length) return;
  const silence = nothing();
  players = Array.from({ length: BOTH }, () => {
    const own = new Audio(silence), gain = into.createGain();
    gain.gain.value = 0;
    into.createMediaElementSource(own).connect(gain).connect(out(into));
    own.play().catch(() => {});
    return { own, gain, free: true };
  });
};
/** A browser lets a page sound only from inside a key press, a click or a tap. The loop of the game is too late for it, and a button of a controller does not count. Where he allowed the page to sound, it does so at once. */
export const listen = (): void => {
  if (silent()) return;
  const own = (c = new AudioContext()), wake = (): void => { if (own.state !== "running") own.resume().catch(() => {}); make(own); };
  own.addEventListener("statechange", () => { if (own.state === "running") make(own); });
  own.resume().catch(() => {});
  for (const kind of WAKES) addEventListener(kind, wake, { capture: true, passive: true });
};
/** Whether the browser still keeps the page silent. */
export const deaf = (): boolean => !silent() && !ear();
