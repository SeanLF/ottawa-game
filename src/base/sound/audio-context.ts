import { CHECKS, pulse } from "./audio-watchdog.ts";
import { heard, out, tunes } from "./mixer-buses.ts";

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
export const silent = (search = location.search, driven = navigator.webdriver): boolean =>
  driven || new URLSearchParams(search).has("still");
export const ear = (): AudioContext | null => (c?.state === "running" ? c : null);
export const player = (): Player | null => (ear() && players.find(({ free }) => free)) || null;
export const aerial = (): HTMLAudioElement | null => (ear() ? air : null);
export const stand = () => (ear() ? band : null);
export const away = (): boolean => document.hidden;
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
const nav: Navigator & { audioSession?: { type: string } } = navigator;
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
export const deaf = (): boolean => !silent() && !ear();
export const state = (): string => (!c ? "waits for a tap" : c.state === "running" ? heard(c) : c.state);
