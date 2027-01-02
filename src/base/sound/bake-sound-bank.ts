import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import moments from "./cue-priority.json" with { type: "json" };
import cuts from "./cuts.json" with { type: "json" };
import events from "./events.json" with { type: "json" };
import { bytes, floats, RATE, RAW, told } from "./ffmpeg.ts";

interface FsdInfo {
  license: string;
  uploader: string;
  title: string;
}
interface Source {
  file: string;
  from: string;
  licence: string;
  author: string;
  title: string;
}
interface Sounded {
  wave: Float32Array;
  loop: false | number[];
  like?: number;
}
interface BankRow {
  id: string;
  file: string;
  loudness: number;
  loop: false | number[];
  from: string;
  licence: string;
  author: string;
  title: string;
}

const [, , raw, out] = process.argv,
  here = new URL(".", import.meta.url),
  LEVEL = -18,
  PEAK = -1.5,
  SQUEEZE = 8,
  PAD = 0.12,
  OPENS = 0.05,
  SEEK = 0.15,
  WEB = "https://freesound.org/s/";
const info: Record<string, FsdInfo> = Object.assign(
  {},
  ...["dev", "eval"].map((s: string) =>
    JSON.parse(readFileSync(`${raw}/fsd/FSD50K.metadata/${s}_clips_info_FSD50K.json`, "utf8")),
  ),
);
const CALLED: Record<string, string> = { saeho90: "SAE HO OH" },
  HEAD = "Recorded sounds";
const kind = (url: string): string => {
  const [, by, v] = /licenses\/(by(?:-nc)?)\/([\d.]+)/.exec(url) ?? [];
  if (by) return `CC ${by.toUpperCase()} ${v}`;
  if (url.includes("publicdomain/zero")) return "CC0 1.0";
  throw new Error(`a licence nobody has looked at: ${url}`);
};
const FIREARM = {
  file: (t: string): string => `${raw}/firearm/${t}.wav`,
  from: "https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media",
  licence: "CC0 1.0",
  author: "Still North Media",
  title: "The Free Firearm Sound Library",
};
const VSCO = {
  from: "https://github.com/sgossner/VSCO-2-CE",
  licence: "CC0 1.0",
  author: "Versilian Studios",
  title: "VSCO 2 Community Edition",
};
const source = (take: string): Source => {
  if (/^\d+$/.test(take)) {
    const { license, uploader, title } = info[take];
    return {
      file: `${raw}/raw/${take}.wav`,
      from: `${WEB}${take}/`,
      licence: kind(license),
      author: CALLED[uploader] ?? uploader,
      title,
    };
  }
  if (take.startsWith("made/"))
    return {
      file: `${raw}/../effects/${take.slice(5)}.wav`,
      from: "https://openai.com",
      licence: "made for this game",
      author: "OpenAI Sound",
      title: take.slice(5).replace(/-\d+$/, "").replaceAll("-", " "),
    };
  if (take.startsWith("nps/")) return park(take.slice(4));
  return take.includes("/") ? { ...VSCO, file: `${raw}/${take}.wav` } : { ...FIREARM, file: FIREARM.file(take) };
};
const PARK: Record<string, string> = {
  americanrobins: "American robins",
  redwingedblackbird: "Red-winged blackbird",
  chorusfrogs: "Boreal chorus frogs",
};
const park = (name: string): Source => {
  if (!PARK[name]) throw new Error(`${name} has no title`);
  return {
    file: `${raw}/nps/${name}.wav`,
    from: `https://www.nps.gov/yell/learn/photosmultimedia/sounds-${name}.htm`,
    licence: "public domain",
    author: "National Park Service and MSU Acoustic Atlas, Jennifer Jerrett",
    title: PARK[name],
  };
};
const fits = (w: Float32Array, a: number, long: number): { lag: number; like: number } => {
  const n = Math.round(0.08 * RATE),
    mid = Math.round(long * RATE),
    reach = Math.round(SEEK * RATE);
  let best = mid,
    top = -2;
  for (let lag = mid - reach; lag <= mid + reach; lag += 1) {
    if (a + lag + n > w.length) break;
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let k = 0; k < n; k += 2) {
      const p = w[a + k],
        q = w[a + lag + k];
      ab += p * q;
      aa += p * p;
      bb += q * q;
    }
    const like = ab / Math.sqrt(aa * bb || 1);
    if (like > top) {
      top = like;
      best = lag;
    }
  }
  return { lag: best, like: top };
};
const level = (w: Float32Array): Float32Array => {
  const n = Math.round(RATE / 4),
    sum = new Float64Array(w.length + 1);
  for (let k = 0; k < w.length; k += 1) sum[k + 1] = sum[k] + w[k] * w[k];
  const all = Math.sqrt(sum[w.length] / w.length);
  return w.map((v, k) => {
    const a = Math.max(0, k - n),
      b = Math.min(w.length, k + n);
    return v * Math.min(3, all / Math.sqrt((sum[b] - sum[a]) / (b - a) || 1));
  });
};
const ring = (w: Float32Array, { at, long, loop }: { at: number; long: number; loop: number }): Sounded => {
  const a = Math.round(at * RATE),
    { lag, like } = fits(w, a, long),
    n = Math.min(Math.round(loop * RATE), w.length - a - lag),
    one = w.slice(a, a + lag),
    pad = Math.round(PAD * RATE),
    even = loop > 0.1;
  for (let k = 0; k < n; k += 1) {
    const t = k / n;
    one[k] = one[k] * (even ? Math.sqrt(t) : t) + w[a + lag + k] * (even ? Math.sqrt(1 - t) : 1 - t);
  }
  const all = new Float32Array(lag + 2 * pad);
  all.set(one.subarray(lag - pad));
  all.set(one, pad);
  all.set(one.subarray(0, pad), pad + lag);
  return { wave: all, loop: [PAD, +(PAD + lag / RATE).toFixed(5)], like };
};
const shot = (
  w: Float32Array,
  { at, long, ends, starts }: { at: number; long: number; ends?: number; starts?: number },
): Sounded => {
  const a = Math.round(at * RATE),
    piece = w.slice(a, a + Math.round((long + 0.1) * RATE)),
    top = piece.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    first = Math.max(0, piece.findIndex((v) => Math.abs(v) > top * OPENS) - Math.round(0.004 * RATE)),
    one = piece.slice(first, first + Math.round(long * RATE)),
    fade = Math.round((ends ?? Math.min(0.3, long * 0.3)) * RATE),
    up = Math.round((starts ?? 0.003) * RATE);
  if (top < 0.005) throw new Error("silent");
  for (let k = 0; k < one.length; k += 1) one[k] *= Math.min(1, k / up) * Math.min(1, (one.length - k) / fade) ** 1.5;
  return { wave: one, loop: false };
};
const names = new Set(cuts.map((c) => c.id));
if (names.size !== cuts.length) throw new Error("two cuts share a name");
for (const [name, { clips }] of Object.entries(events))
  for (const id of clips) if (!names.has(id)) throw new Error(`${name} asks for ${id}`);
for (const [name, all] of Object.entries(moments.notes))
  for (const id of Object.keys(all)) if (!names.has(id)) throw new Error(`${name} asks for ${id}`);
const waves = new Map<string, Float32Array>(),
  was: BankRow[] = existsSync(new URL("bank.json", here))
    ? JSON.parse(readFileSync(new URL("bank.json", here), "utf8"))
    : [],
  bank: BankRow[] = [];
let size = 0;
for (const cut of cuts) {
  const { file: from, ...credit } = source(cut.take),
    file = `${cut.id}.m4a`,
    path = `${out}/${file}`,
    old = was.find((r) => r.id === cut.id);
  if (existsSync(path)) {
    if (!old) throw new Error(`${path} is there, but not in bank.json`);
    bank.push({ ...old, from: credit.from, licence: credit.licence, author: credit.author, title: credit.title });
    size += statSync(path).size;
    continue;
  }
  const key = `${from} ${cut.low ?? 40}`;
  if (!waves.has(key))
    waves.set(
      key,
      floats(["-i", from, "-af", cut.low ? `highpass=f=${cut.low},highpass=f=${cut.low}` : "highpass=f=40"]),
    );
  const { wave, loop, like } = cut.loop
      ? cut.even
        ? ring(
            level(
              waves
                .get(key)!
                .slice(Math.round(cut.at * RATE), Math.round((cut.at + cut.long + cut.loop + SEEK + 0.2) * RATE)),
            ),
            { ...cut, at: 0, loop: cut.loop },
          )
        : ring(waves.get(key)!, { ...cut, loop: cut.loop })
      : shot(waves.get(key)!, cut),
    { loud, peak } = told(wave),
    gain = Math.min(LEVEL - loud, PEAK - peak + SQUEEZE),
    limit = 10 ** (PEAK / 20);
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      ...RAW,
      "-af",
      `volume=${gain}dB,aresample=176400,alimiter=limit=${limit}:attack=1:release=40:level=0:latency=1,aresample=${RATE}`,
      "-c:a",
      "aac_at",
      "-b:a",
      (cut.loop ?? 0) > 0.1 ? "56k" : "72k",
      "-map_metadata",
      "-1",
      "-movflags",
      "+faststart",
      path,
    ],
    { input: bytes(wave) },
  );
  const done = floats(["-i", path]),
    now = told(done);
  bank.push({
    id: cut.id,
    file,
    loudness: +now.loud.toFixed(1),
    loop,
    from: credit.from,
    licence: credit.licence,
    author: credit.author,
    title: credit.title,
  });
  size += statSync(path).size;
  console.log(
    cut.id.padEnd(18),
    `${(done.length / RATE).toFixed(2)} s`,
    `${loud.toFixed(1)} -> ${now.loud.toFixed(1)} LUFS`,
    `peak ${now.peak.toFixed(1)}`,
    `${(statSync(path).size / 1000).toFixed(0)} kB`,
    loop ? `loop ${loop[1] - loop[0]} like ${(like ?? 0).toFixed(2)}` : "",
    credit.licence,
    credit.author,
  );
}
writeFileSync(new URL("bank.json", here), `[\n${bank.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n]\n`);
const sheet = new URL("../../../public/credits.txt", here),
  text = readFileSync(sheet, "utf8"),
  named = [...new Set(bank.map((r) => `${r.title}: ${r.author}, ${r.from} (${r.licence})`))].sort((a, b) =>
    a.localeCompare(b),
  );
const section = [
  HEAD,
  ...named,
  "The clips with a number come from the dataset FSD50K by E. Fonseca, X. Favory, J. Pons, F. Font and X. Serra, https://zenodo.org/records/4060432 (CC BY 4.0), which took them from Freesound",
  "Changed: cut, one channel, filtered, brought to one loudness, some closed to a ring. Licences: https://creativecommons.org/licenses/by/3.0/, https://creativecommons.org/licenses/by-nc/3.0/, https://creativecommons.org/publicdomain/zero/1.0/",
].join("\n");
const parts = text.trimEnd().split(/\n\n+/),
  at = parts.findIndex((p) => p.startsWith(`${HEAD}\n`));
if (at < 0) parts.push(section);
else parts[at] = section;
writeFileSync(sheet, `${parts.join("\n\n")}\n`);
console.log(`${bank.length} clips, ${(size / 1e6).toFixed(2)} MB`);
