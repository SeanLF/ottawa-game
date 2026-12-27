import { sounds } from "../games/sounds.ts";
import { world } from "../core/world";
import { clipOf, even, want, waveOf } from "./clips.ts";
import { struck } from "./moments.ts";
import { dips, voices } from "./out.ts";
import { after, type Call, called, callsOf, loud } from "./shouts.ts";

const { play } = sounds(),
  CALLS: Partial<Record<string, Call>> = { large: "large", rare: "rare", fifth: "level" };
let shouted: { id: string; at: number } | null = null,
  quiet = 0;
/** Somebody else speaks for so many seconds. */
export const leaves = (seconds: number): void => {
  quiet = performance.now() / 1000 + seconds;
};
/** Somebody calls it out, over the last notes. */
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
/** Loads the voice of this city and lets it call out what is rare. */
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
