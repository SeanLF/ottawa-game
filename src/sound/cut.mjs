// Cuts the clips of cuts.json out of the recordings with ffmpeg, brings them to one loudness and writes bank.json with the licence and the author of each, and the section of public/credits.txt. A file that is there already is never written again: a changed cut needs a new number.
// node src/sound/cut.mjs <folder with raw/, firearm/ and fsd/> <out folder>
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import cuts from "./cuts.json" with { type: "json" };
import events from "./events.json" with { type: "json" };

const [, , raw, out] = process.argv, here = new URL(".", import.meta.url), RATE = 44100, LEVEL = -18, PEAK = -1.5, SQUEEZE = 8, PAD = 0.12, OPENS = 0.05, SEEK = 0.15, WEB = "https://freesound.org/s/";
const info = Object.assign({}, ...["dev", "eval"].map((s) => JSON.parse(readFileSync(`${raw}/fsd/FSD50K.metadata/${s}_clips_info_FSD50K.json`))));
/** Who asked to be named in another way. */
const CALLED = { saeho90: "SAE HO OH" }, HEAD = "Recorded sounds";
const kind = (url) => { const [, by, v] = /licenses\/(by(?:-nc)?)\/([\d.]+)/.exec(url) ?? []; if (by) return `CC ${by.toUpperCase()} ${v}`; if (url.includes("publicdomain/zero")) return "CC0 1.0"; throw new Error(`a licence nobody has looked at: ${url}`); };
const FIREARM = { file: (t) => `${raw}/firearm/${t}.wav`, from: "https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media", licence: "CC0 1.0", author: "Still North Media", title: "The Free Firearm Sound Library" };
const source = (take) => { if (/^\d+$/.test(take)) { const { license, uploader, title } = info[take]; return { file: `${raw}/raw/${take}.wav`, from: `${WEB}${take}/`, licence: kind(license), author: CALLED[uploader] ?? uploader, title }; } return { ...FIREARM, file: FIREARM.file(take) }; };
const floats = (args, input) => { const b = execFileSync("ffmpeg", ["-v", "error", ...args, "-ar", `${RATE}`, "-ac", "1", "-f", "f32le", "-"], { input, maxBuffer: 1 << 28 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const RAW = ["-f", "f32le", "-ar", `${RATE}`, "-ac", "1", "-i", "-"], bytes = (w) => Buffer.from(w.buffer, w.byteOffset, w.byteLength);
/** The loudness of a clip after EBU R128. A short one is measured several times over, because the measure needs three seconds. */
const told = (wave) => { const n = Math.max(1, Math.ceil((3.2 * RATE) / wave.length)), many = new Float32Array(n * wave.length); for (let k = 0; k < n; k += 1) many.set(wave, k * wave.length); const { stderr } = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...RAW, "-af", "loudnorm=print_format=json", "-f", "null", "-"], { input: bytes(many), maxBuffer: 1 << 26 }), d = JSON.parse(/\{\s*"input_i"[^{}]+\}/.exec(`${stderr}`)[0]); return { loud: +d.input_i, peak: +d.input_tp }; };
/** How far after `long` seconds the clip is most like its beginning. */
const fits = (w, a, long) => { const n = Math.round(0.08 * RATE), mid = Math.round(long * RATE), reach = Math.round(SEEK * RATE); let best = mid, top = -2; for (let lag = mid - reach; lag <= mid + reach; lag += 1) { if (a + lag + n > w.length) break; let ab = 0, aa = 0, bb = 0; for (let k = 0; k < n; k += 2) { const p = w[a + k], q = w[a + lag + k]; ab += p * q; aa += p * p; bb += q * q; } const like = ab / Math.sqrt(aa * bb || 1); if (like > top) { top = like; best = lag; } } return { lag: best, like: top }; };
const ring = (w, { at, long, loop }) => {
  const a = Math.round(at * RATE), { lag, like } = fits(w, a, long), n = Math.min(Math.round(loop * RATE), w.length - a - lag), one = w.slice(a, a + lag), pad = Math.round(PAD * RATE), even = loop > 0.1;
  for (let k = 0; k < n; k += 1) { const t = k / n; one[k] = one[k] * (even ? Math.sqrt(t) : t) + w[a + lag + k] * (even ? Math.sqrt(1 - t) : 1 - t); }
  const all = new Float32Array(lag + 2 * pad); all.set(one.subarray(lag - pad)); all.set(one, pad); all.set(one.subarray(0, pad), pad + lag);
  return { wave: all, loop: [PAD, +(PAD + lag / RATE).toFixed(5)], like };
};
const shot = (w, { at, long, ends }) => {
  const a = Math.round(at * RATE), piece = w.slice(a, a + Math.round((long + 0.1) * RATE)), top = piece.reduce((m, v) => Math.max(m, Math.abs(v)), 0), first = Math.max(0, piece.findIndex((v) => Math.abs(v) > top * OPENS) - Math.round(0.004 * RATE)), one = piece.slice(first, first + Math.round(long * RATE)), fade = Math.round((ends ?? Math.min(0.3, long * 0.3)) * RATE), up = Math.round(0.003 * RATE);
  if (top < 0.005) throw new Error("silent");
  for (let k = 0; k < one.length; k += 1) one[k] *= Math.min(1, k / up) * Math.min(1, (one.length - k) / fade) ** 1.5;
  return { wave: one, loop: false };
};
const names = new Set(cuts.map((c) => c.id));
if (names.size !== cuts.length) throw new Error("two cuts share a name");
for (const [name, { clips }] of Object.entries(events)) for (const id of clips) if (!names.has(id)) throw new Error(`${name} asks for ${id}`);
const waves = new Map(), was = existsSync(new URL("bank.json", here)) ? JSON.parse(readFileSync(new URL("bank.json", here))) : [], bank = [];
let size = 0;
for (const cut of cuts) {
  const { file: from, ...credit } = source(cut.take), file = `${cut.id}.m4a`, path = `${out}/${file}`, old = was.find((r) => r.id === cut.id);
  if (existsSync(path)) { if (!old) throw new Error(`${path} is there, but not in bank.json`); bank.push({ ...old, from: credit.from, licence: credit.licence, author: credit.author, title: credit.title }); size += statSync(path).size; continue; }
  if (!waves.has(from)) waves.set(from, floats(["-i", from, "-af", "highpass=f=40"]));
  const { wave, loop, like } = cut.loop ? ring(waves.get(from), cut) : shot(waves.get(from), cut), { loud, peak } = told(wave), gain = Math.min(LEVEL - loud, PEAK - peak + SQUEEZE), limit = 10 ** (PEAK / 20);
  execFileSync("ffmpeg", ["-v", "error", ...RAW, "-af", `volume=${gain}dB,aresample=176400,alimiter=limit=${limit}:attack=1:release=40:level=0:latency=1,aresample=${RATE}`, "-c:a", "aac_at", "-b:a", cut.loop > 0.1 ? "56k" : "72k", "-map_metadata", "-1", "-movflags", "+faststart", path], { input: bytes(wave) });
  const done = floats(["-i", path]), now = told(done);
  bank.push({ id: cut.id, file, loudness: +now.loud.toFixed(1), loop, from: credit.from, licence: credit.licence, author: credit.author, title: credit.title });
  size += statSync(path).size;
  console.log(cut.id.padEnd(18), `${(done.length / RATE).toFixed(2)} s`, `${loud.toFixed(1)} -> ${now.loud.toFixed(1)} LUFS`, `peak ${now.peak.toFixed(1)}`, `${(statSync(path).size / 1000).toFixed(0)} kB`, loop ? `loop ${loop[1] - loop[0]} like ${like.toFixed(2)}` : "", credit.licence, credit.author);
}
writeFileSync(new URL("bank.json", here), `[\n${bank.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n]\n`);
const sheet = new URL("../../public/credits.txt", here), text = readFileSync(sheet, "utf8"), named = [...new Set(bank.map((r) => `${r.title}: ${r.author}, ${r.from} (${r.licence})`))].sort((a, b) => a.localeCompare(b));
const section = [HEAD, ...named, "The clips with a number come from the dataset FSD50K by E. Fonseca, X. Favory, J. Pons, F. Font and X. Serra, https://zenodo.org/records/4060432 (CC BY 4.0), which took them from Freesound", "Changed: cut, one channel, filtered, brought to one loudness, some closed to a ring. Licences: https://creativecommons.org/licenses/by/3.0/, https://creativecommons.org/licenses/by-nc/3.0/, https://creativecommons.org/publicdomain/zero/1.0/"].join("\n");
const parts = text.trimEnd().split(/\n\n+/), at = parts.findIndex((p) => p.startsWith(`${HEAD}\n`));
if (at < 0) parts.push(section); else parts[at] = section;
writeFileSync(sheet, `${parts.join("\n\n")}\n`);
console.log(`${bank.length} clips, ${(size / 1e6).toFixed(2)} MB`);
