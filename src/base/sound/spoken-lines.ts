import { ease } from "../core/accessibility-settings.ts";
import { EMPTY, joins, type Line, next, speaks } from "../core/speech-queue.ts";
import { dips, voices } from "./mixer-buses.ts";
import { bring, clipOf, even, waveOf } from "./recorded-clips.ts";
import table from "./spoken-lines.json" with { type: "json" };
import { sounds } from "./synth.ts";
import { voiceOf } from "./voice-picker.ts";

const { play } = sounds(),
  { loud, after, most, gap } = table,
  LOOKS = 100,
  GIVES_UP = 6;
const choice = (id: string) => voiceOf(table, id, ease.get().tongue),
  seconds = (): number => performance.now() / 1000;
let line: Line = EMPTY,
  timer = 0,
  since = 0,
  source: { s: AudioBufferSourceNode; g: GainNode; c: AudioContext; back: () => void } | null = null;
const stop = (): void => {
  if (source) {
    source.g.gain.setTargetAtTime(0, source.c.currentTime, 0.03);
    source.s.stop(source.c.currentTime + 0.2);
    source.back();
    source = null;
  }
};
const say = (id: string, later: number): void => {
  play((c) => {
    const picked = choice(id);
    if (!picked) return;
    const file = waveOf(picked.clip),
      own = clipOf(picked.clip);
    if (!file || !own) return;
    stop();
    const s = c.createBufferSource(),
      g = c.createGain(),
      long = file.wave.duration - file.from;
    s.buffer = file.wave;
    g.gain.value = loud * even(own.loudness);
    s.connect(g).connect(voices(c));
    s.start(c.currentTime + later, file.from);
    const back = dips(later + long + (line.waits.length > 1 ? gap + LOOKS / 1000 : 0));
    source = { s, g, c, back };
    line = speaks(line, id, seconds() + later + long + gap);
  });
};
const looks = (): void => {
  const now = seconds(),
    id = next(line, now);
  const picked = id ? choice(id) : null;
  if (picked) bring([picked.clip]);
  if (id && picked && waveOf(picked.clip)) {
    say(id, after);
    since = now;
  } else if (id && now - since > GIVES_UP) line = speaks(line, id, now);
  if (!line.waits.length) {
    clearInterval(timer);
    timer = 0;
  }
};
export const recorded = (id: string): boolean => choice(id) !== null;
export const lasts = (id: string): number => choice(id)?.lasts ?? 0;
export const tells = (id: string): void => {
  const picked = choice(id);
  if (!picked) return;
  bring([picked.clip]);
  line = joins(line, id, most);
  if (!timer) {
    since = seconds();
    timer = window.setInterval(looks, LOOKS);
  }
};
export const readies = (id: string): void => {
  const picked = choice(id);
  if (picked) bring([picked.clip]);
};
export const stops = (id: string): void => {
  line = { waits: line.waits.filter((w) => w !== id), until: 0 };
  stop();
};
export const again = (id: string): void => {
  line = { ...EMPTY };
  stop();
  tells(id);
};
