import { world } from "../core/world-settings.ts";
import { after, type Call, called, callsOf, loud } from "./announcer-lines.ts";
import { struck } from "./cue-priority.ts";
import { dips, voices } from "./mixer-buses.ts";
import { clipOf, even, want, waveOf } from "./recorded-clips.ts";
import { sounds } from "./synth.ts";

const { play } = sounds(),
  CALLS: Partial<Record<string, Call>> = { large: "large", rare: "rare", fifth: "level" };
let shouted: { id: string; at: number } | null = null,
  quiet = 0;
export const leaves = (seconds: number): void => {
  quiet = performance.now() / 1000 + seconds;
};
const shout = (what: Call): void => {
  const { style } = world.get(),
    now = performance.now() / 1000,
    id = called({ style, what, now, last: shouted }, Math.random());
  if (!id || now < quiet) return;
  want(callsOf(style, what));
  play((c) => {
    const clip = clipOf(id),
      file = waveOf(id);
    if (!clip || !file) return;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = file.wave;
    g.gain.value = loud * even(clip.loudness);
    s.connect(g).connect(voices(c));
    s.start(c.currentTime + after, file.from);
    dips(after + file.wave.duration - file.from);
    shouted = { id, at: now };
  });
};
export const cries = (): void => {
  const load = (): void => {
    const { style } = world.get();
    want([...callsOf(style, "large"), ...callsOf(style, "rare"), ...callsOf(style, "level")]);
  };
  load();
  world.on((now, old) => {
    if (now.style !== old.style) load();
  });
  struck.add((name) => {
    const what = CALLS[name];
    if (what) shout(what);
  });
};
