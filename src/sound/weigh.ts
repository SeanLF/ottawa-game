// @ts-nocheck
// Mixes every moment of moments.json as the page does and prints how loud it is at its loudest, its peak and when it has died away. Nothing is played.
// node src/sound/weigh.ts
// With the beginning of a name it tells the same of the events of events.json that begin so, each clip as he hears it right beside it.
// node src/sound/weigh.ts "step "
import { spawnSync } from "node:child_process";
import bank from "./bank.json" with { type: "json" };
import events from "./events.json" with { type: "json" };
import { bytes, floats, RATE, RAW, told } from "./ff.ts";
import table from "./moments.json" with { type: "json" };

const clips = new Map(bank.map((c) => [c.id, c])),
  waves = new Map(),
  LEVEL = -18,
  FADES = 0.3,
  AFTER = 1;
const wave = (id) => {
  if (!waves.has(id)) {
    const w = floats(["-i", new URL(`../../public/sounds/${clips.get(id).file}`, import.meta.url).pathname]),
      from = Math.max(0, w.findIndex((v) => Math.abs(v) > 0.02) - 88);
    waves.set(id, w.subarray(from));
  }
  return waves.get(id);
};
/** The loudest 400 ms after EBU R128. */
export const loudest = (mix) => {
  const { stderr } = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostats", ...RAW, "-af", "ebur128=framelog=info", "-f", "null", "-"],
    { input: bytes(mix), maxBuffer: 1 << 26 },
  );
  return Math.max(...[...`${stderr}`.matchAll(/M:\s*(-?[\d.]+)/g)].map((m) => +m[1]));
};
const [, , only] = process.argv;
for (const [name, { clips: ids, loud }] of only === undefined
  ? []
  : Object.entries(events).filter(([n]) => n.startsWith(only)))
  for (const id of ids) {
    const { loudness, loop } = clips.get(id),
      w = wave(id),
      gain = Math.min(1, loud * 10 ** ((LEVEL - loudness) / 20)),
      by = 20 * Math.log10(gain);
    console.log(
      name.padEnd(14),
      id.padEnd(16),
      `${(loudness + by).toFixed(1)} LUFS`,
      `peak ${(told(w).peak + by).toFixed(1)}`,
      loop ? "goes round" : `${(w.length / RATE).toFixed(2)} s`,
    );
  }
for (const [name, { loud, lasts, notes }] of only === undefined ? Object.entries(table.moments) : []) {
  const mix = new Float32Array(Math.ceil((Math.max(...notes.map((n) => n[2])) + lasts + AFTER) * RATE));
  for (const [instrument, pitch, at, own] of notes) {
    const [id, base] = Object.entries(table.notes[instrument]).reduce((a, b) =>
        Math.abs(b[1] - pitch) < Math.abs(a[1] - pitch) ? b : a,
      ),
      w = wave(id),
      rate = 2 ** ((pitch - base) / 12),
      gain = loud * own * 10 ** ((LEVEL - clips.get(id).loudness) / 20),
      first = Math.round(at * RATE);
    for (let k = 0; k < lasts * RATE; k += 1) {
      const p = k * rate,
        q = Math.floor(p);
      if (q + 1 >= w.length) break;
      const t = k / RATE - lasts * (1 - FADES),
        v = w[q] + (w[q + 1] - w[q]) * (p - q);
      mix[first + k] += v * gain * (t > 0 ? Math.exp(-t / ((lasts * FADES) / 4)) : 1);
    }
  }
  const top = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    gone = mix.length - [...mix].reverse().findIndex((v) => Math.abs(v) > top / 100);
  console.log(
    name.padEnd(10),
    `${loudest(mix).toFixed(1)} LUFS`,
    `peak ${(20 * Math.log10(top)).toFixed(1)}`,
    `gone after ${(gone / RATE).toFixed(2)} s`,
  );
}
