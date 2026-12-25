import { still } from "../core";
import { quiet } from "./quiet";
import { out } from "../sound/out.ts";

/** A low, soft rumble of engines: brown noise without its highs. The browser allows sound only after a key or a click, so it begins with the first plane near him after that. */
export const hum = () => {
  let gain: GainNode | null = null, tone: BiquadFilterNode | null = null, on: AudioContext | null = null;
  const begin = (): void => {
    on = new AudioContext();
    const long = on.sampleRate * 4, noise = on.createBuffer(1, long, on.sampleRate), wave = noise.getChannelData(0), source = on.createBufferSource();
    let low = 0;
    for (let k = 0; k < long; k += 1) { low = low * 0.985 + (Math.random() * 2 - 1) * 0.015; wave[k] = low * 9; }
    for (let k = 0; k < 4000; k += 1) { const s = k / 4000; wave[long - 4000 + k] = wave[long - 4000 + k] * (1 - s) + wave[k] * s; }
    source.buffer = noise;
    source.loop = true;
    source.loopStart = 4000 / on.sampleRate;
    tone = new BiquadFilterNode(on, { type: "lowpass", frequency: 260 });
    gain = new GainNode(on, { gain: 0 });
    source.connect(tone).connect(gain).connect(out(on));
    source.start();
  };
  /** `away` is the distance to the nearest plane whose engines run; an electric one is quieter and brighter. */
  return (away: number, electric: boolean): void => {
    const much = document.hidden ? 0 : quiet(away) * (electric ? 0.35 : 1);
    if (!on && (still || !much || !navigator.userActivation?.hasBeenActive)) return;
    if (!on) begin();
    if (!on || !gain || !tone) return;
    gain.gain.setTargetAtTime(much, on.currentTime, 0.6);
    tone.frequency.setTargetAtTime((electric ? 420 : 180) + 260 * Math.max(0, 1 - away / 900), on.currentTime, 0.6);
    if (much > 0 && on.state === "suspended") void on.resume();
  };
};
