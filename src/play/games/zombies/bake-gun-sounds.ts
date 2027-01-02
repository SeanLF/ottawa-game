import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { type Clip, clips, GAP } from "./clips.ts";

const [, , raw, out] = process.argv,
  RATE = 44100,
  TOP = 0.92,
  OPENS = 0.002,
  CLOSES = 0.3,
  PRESS = 4;
const pressed = (v: number, much: number) => Math.tanh(v * much) / Math.tanh(much);
const cut = ({ is, from, at, long, loud }: Clip) => {
  const bytes = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-ss",
        `${at}`,
        "-t",
        `${long}`,
        "-i",
        `${raw}/${from}.wav`,
        "-af",
        "pan=mono|c0=c0,highpass=f=42",
        "-ar",
        `${RATE}`,
        "-f",
        "f32le",
        "-",
      ],
      { maxBuffer: 1 << 28 },
    ),
    wave = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  let top = 0;
  for (const v of wave) top = Math.max(top, Math.abs(v));
  if (top < 0.02) throw new Error(`${from} is silent at ${at} s`);
  const n = Math.round(long * RATE),
    whole = new Float32Array(n + Math.round(GAP * RATE));
  for (let k = 0; k < Math.min(n, wave.length); k += 1)
    whole[k] =
      pressed(wave[k] / top, is === "shot" ? PRESS : 1.2) *
      TOP *
      loud *
      Math.min(1, k / (OPENS * RATE)) *
      Math.min(1, (n - k) / (CLOSES * long * RATE));
  return whole;
};
for (const [name, list] of Object.entries(clips)) {
  const file = `${out}/${name}.mp3`;
  if (existsSync(file)) {
    console.log(`${file} is there already; a changed one needs a new name`);
    continue;
  }
  const all = [new Float32Array(Math.round(GAP * RATE)), ...list.map(cut)];
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-f",
      "f32le",
      "-ar",
      `${RATE}`,
      "-ac",
      "1",
      "-i",
      "-",
      "-c:a",
      "libmp3lame",
      "-q:a",
      "3",
      "-map_metadata",
      "-1",
      file,
    ],
    { input: Buffer.concat(all.map((a) => Buffer.from(a.buffer))) },
  );
  console.log(
    file,
    `${(statSync(file).size / 1000).toFixed(0)} kB`,
    `${(all.reduce((s, a) => s + a.length, 0) / RATE).toFixed(1)} s`,
  );
}
