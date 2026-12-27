import { heard, out, tunes } from "./out.ts";
import { CHECKS, pulse } from "./pulse.ts";

/** What plays the songs: made once, because Safari lets only those play later that began inside a key press. */
export interface Player {
  own: HTMLAudioElement;
  gain: GainNode;
  free: boolean;
}
const WAKES = ["keydown", "pointerdown", "pointerup", "touchend", "gamepadconnected"],
  BOTH = 2;
const waiting = new Set<{ own: HTMLAudioElement; ready: () => void }>();
let listens: ((heard: (yes: boolean) => void) => void) | null = null,
  c: AudioContext | null = null,
  players: Player[] = [],
  air: HTMLAudioElement | null = null,
  band: (Player & { side: StereoPannerNode }) | null = null;
/** With `?still` in the address nothing sounds. */
export const silent = (): boolean => new URLSearchParams(location.search).has("still");
/** The one context of the page (each one costs a thread of its own), or `null` while the browser keeps it silent. What is asked for until then is dropped, or all of it would sound at once later. */
export const ear = (): AudioContext | null => (c?.state === "running" ? c : null);
/** A player that no song needs. */
export const player = (): Player | null => (ear() && players.find(({ free }) => free)) || null;
/** The live radio's element fallback; decoded streams use the context directly. */
export const aerial = (): HTMLAudioElement | null => (ear() ? air : null);
/** What plays the music of a stage in the city: a sound of the street, not of his radio. */
export const stand = () => (ear() ? band : null);
/** The page is hidden: nothing new begins. */
export const away = (): boolean => document.hidden;
/** A second of nothing. As a `data:` address of a few samples it stops the whole page in Safari 27, so it is a file of its own. */
const nothing = (): string => {
  const rate = 8000,
    b = new ArrayBuffer(44 + rate),
    v = new DataView(b),
    text = (at: number, s: string): void => {
      [...s].forEach((l, k) => {
        v.setUint8(at + k, l.charCodeAt(0));
      });
    };
  text(0, "RIFF");
  v.setUint32(4, 36 + rate, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  text(36, "data");
  v.setUint32(40, rate, true);
  new Uint8Array(b, 44).fill(128);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
};
/** Without the type "playback" an iPhone keeps the whole page silent while it stands on silent, as it does with a ringtone. */
const nav: Navigator & { audioSession?: { type: string } } = navigator;
/** A finger that comes down allows no sound yet, only one that is lifted. So each element is asked again at every press until it has played once. */
const asked = (): void => {
  for (const one of waiting)
    one.own
      .play()
      .then(() => {
        if (waiting.delete(one)) one.ready();
      })
      .catch(() => {});
};
const make = (into: AudioContext): void => {
  if (players.length) {
    asked();
    return;
  }

  const silence = nothing();
  const live = new Audio(silence);
  waiting.add({
    own: live,
    ready: () => {
      air = live;
    },
  });
  players = Array.from({ length: BOTH }, () => {
    const own = new Audio(silence),
      gain = into.createGain();
    gain.gain.value = 0;
    into.createMediaElementSource(own).connect(gain).connect(tunes(into));
    const one = { own, gain, free: false };
    waiting.add({
      own,
      ready: () => {
        one.free = true;
      },
    });
    return one;
  });
  const own = new Audio(silence),
    gain = into.createGain(),
    side = into.createStereoPanner();
  gain.gain.value = 0;
  into.createMediaElementSource(own).connect(gain).connect(side).connect(out(into));
  waiting.add({
    own,
    ready: () => {
      band = { own, gain, side, free: false };
    },
  });
  asked();
};
/** A browser lets a page sound only from inside a key press, a click or a tap. The loop of the game is too late for it, and a button of a controller does not count (WebKit 217675), but the moment it connects does (WebKit 286259). On a computer it is called when the city is open: while it loads, the part of the browser that sounds is busy with the shaders. On a phone or a tablet the first script calls it: the tap on the welcome card may be the only one before he takes a controller. The game calls it again to be told. */
export const wakes = (tells: (yes: boolean) => void): void => {
  if (silent()) return;
  if (listens) {
    listens(tells);
    return;
  }
  let heard = tells;
  listens = (to) => {
    heard = to;
    if (ear()) heard(true);
  };
  let beat = pulse();
  const own = (): AudioContext | null => c;
  /** An iPhone that comes back from another app may call the context running while its clock stands still and nothing sounds. Only stopping it and starting it again helps. */
  const checks = (pressed: boolean): void => {
    const now = own();
    if (!now || document.hidden) return;
    const { next, does } = beat(now.state, now.currentTime, performance.now(), pressed);
    beat = next;
    if (does === "restarts")
      now
        .suspend()
        .then(() => now.resume())
        .catch(() => {});
    if (does === "resumes") now.resume().catch(() => {});
    if (does !== "none" && !pressed) heard(false);
    if (does === "none" && beat.moves) heard(true);
  };
  const wake = (): void => {
    checks(true);
    if (nav.audioSession && !c) nav.audioSession.type = "playback";
    const own = (c ??= new AudioContext());
    own.onstatechange = () => {
      heard(own.state === "running");
    };
    if (own.state !== "running") own.resume().catch(() => {});
    make(own);
  };
  for (const kind of WAKES) addEventListener(kind, wake, { capture: true, passive: true });
  setInterval(() => {
    checks(false);
  }, CHECKS);
  document.addEventListener("visibilitychange", () => {
    beat = pulse(null, beat.beats);
    if (!document.hidden) checks(false);
  });
};
/** Whether the browser still keeps the page silent. */
export const deaf = (): boolean => !silent() && !ear();
export const state = (): string => (!c ? "waits for a tap" : c.state === "running" ? heard(c) : c.state);
