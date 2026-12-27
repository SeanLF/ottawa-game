import { ease } from "../chrome/ease.ts";
import { sounds } from "../games/sounds.ts";
import { bring, clipOf, even, waveOf } from "./clips.ts";
import { dips, voices } from "./out.ts";
import table from "./told.json" with { type: "json" };
import { EMPTY, joins, type Line, next, speaks } from "./turn.ts";
import { voiceOf } from "./voice.ts";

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
/** Asks until the recording is there and nobody else speaks; what never comes is let go. */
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
/** Whether there is a recording of it. */
export const recorded = (id: string): boolean => choice(id) !== null;
/** How long it takes to read it out, in seconds; 0 without a recording. */
export const lasts = (id: string): number => choice(id)?.lasts ?? 0;
/** Reads an achievement out as soon as it is its turn. */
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
/** Fetches it, for an achievement that still waits for a calm moment. */
export const readies = (id: string): void => {
  const picked = choice(id);
  if (picked) bring([picked.clip]);
};
/** Its card has gone, so nobody reads on. */
export const stops = (id: string): void => {
  line = { waits: line.waits.filter((w) => w !== id), until: 0 };
  stop();
};
/** Reads it at once, because he asked for it. */
export const again = (id: string): void => {
  line = { ...EMPTY };
  stop();
  tells(id);
};
