// @ts-nocheck
import { execFileSync, spawnSync } from "node:child_process";

export const RATE = 44100;
/** A sound file, or raw samples, as one channel. */
export const floats = (args, input) => {
  const b = execFileSync("ffmpeg", ["-v", "error", ...args, "-ar", `${RATE}`, "-ac", "1", "-f", "f32le", "-"], {
    input,
    maxBuffer: 1 << 28,
  });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
export const RAW = ["-f", "f32le", "-ar", `${RATE}`, "-ac", "1", "-i", "-"],
  bytes = (w) => Buffer.from(w.buffer, w.byteOffset, w.byteLength);
/** The loudness of a clip after EBU R128. A short one is measured several times over, because the measure needs three seconds. */
export const told = (wave) => {
  const n = Math.max(1, Math.ceil((3.2 * RATE) / wave.length)),
    many = new Float32Array(n * wave.length);
  for (let k = 0; k < n; k += 1) many.set(wave, k * wave.length);
  const { stderr } = spawnSync(
      "ffmpeg",
      ["-hide_banner", "-nostats", ...RAW, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
      { input: bytes(many), maxBuffer: 1 << 26 },
    ),
    d = JSON.parse(/\{\s*"input_i"[^{}]+\}/.exec(`${stderr}`)[0]);
  return { loud: +d.input_i, peak: +d.input_tp };
};
