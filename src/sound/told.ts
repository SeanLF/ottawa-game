import { sounds } from "../games/sounds.ts";
import { bring, clipOf, even, waveOf } from "./clips.ts";
import { above, hush } from "./out.ts";
import table from "./told.json" with { type: "json" };
import { EMPTY, joins, type Line, next, speaks } from "./turn.ts";

const { play } = sounds(), { loud, after, most, gap } = table, LOOKS = 100, GIVES_UP = 6, known: Record<string, number> = table.clips;
const clip = (id: string): string => `said-${id}`, seconds = (): number => performance.now() / 1000;
let line: Line = EMPTY, timer = 0, since = 0, source: { s: AudioBufferSourceNode; g: GainNode; c: AudioContext } | null = null;
const stop = (): void => { if (source) { source.g.gain.setTargetAtTime(0, source.c.currentTime, 0.03); source.s.stop(source.c.currentTime + 0.2); source = null; } };
const say = (id: string, later: number): void => {
  play((c) => {
    const file = waveOf(clip(id)), own = clipOf(clip(id));
    if (!file || !own) return;
    stop();
    const s = c.createBufferSource(), g = c.createGain(), long = file.wave.duration - file.from;
    s.buffer = file.wave;
    g.gain.value = loud * even(own.loudness);
    s.connect(g).connect(above(c));
    s.start(c.currentTime + later, file.from);
    hush(later + long);
    source = { s, g, c };
    line = speaks(line, id, seconds() + later + long + gap);
  });
};
/** Asks until the recording is there and nobody else speaks; what never comes is let go. */
const looks = (): void => {
  const now = seconds(), id = next(line, now);
  if (id && waveOf(clip(id))) { say(id, after); since = now; } else if (id && now - since > GIVES_UP) line = speaks(line, id, now);
  if (!line.waits.length) { clearInterval(timer); timer = 0; }
};
/** Whether there is a recording of it. */
export const recorded = (id: string): boolean => id in known;
/** How long it takes to read it out, in seconds; 0 without a recording. */
export const lasts = (id: string): number => (table.lasts as Record<string, number>)[id] ?? 0;
/** Reads an achievement out as soon as it is its turn. */
export const tells = (id: string): void => {
  if (!recorded(id)) return;
  bring([clip(id)]);
  line = joins(line, id, most);
  if (!timer) { since = seconds(); timer = window.setInterval(looks, LOOKS); }
};
/** Reads it at once, because he asked for it. */
export const again = (id: string): void => { line = { ...EMPTY }; stop(); tells(id); };
