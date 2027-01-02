import { ear } from "../../base/sound/audio-context.ts";
import { out } from "../../base/sound/mixer-buses.ts";
import { quiet } from "./distance-volume.ts";

export const hum = () => {
  let gain: GainNode | null = null,
    tone: BiquadFilterNode | null = null,
    on: AudioContext | null = null;
  const begin = (c: AudioContext): void => {
    on = c;
    const long = on.sampleRate * 4,
      noise = on.createBuffer(1, long, on.sampleRate),
      wave = noise.getChannelData(0),
      source = on.createBufferSource();
    let low = 0;
    for (let k = 0; k < long; k += 1) {
      low = low * 0.985 + (Math.random() * 2 - 1) * 0.015;
      wave[k] = low * 9;
    }
    for (let k = 0; k < 4000; k += 1) {
      const s = k / 4000;
      wave[long - 4000 + k] = wave[long - 4000 + k] * (1 - s) + wave[k] * s;
    }
    source.buffer = noise;
    source.loop = true;
    source.loopStart = 4000 / on.sampleRate;
    tone = new BiquadFilterNode(on, { type: "lowpass", frequency: 260 });
    gain = new GainNode(on, { gain: 0 });
    source.connect(tone).connect(gain).connect(out(on));
    source.start();
  };
  return (away: number, electric: boolean): void => {
    const much = document.hidden ? 0 : quiet(away) * (electric ? 0.35 : 1);
    const c = ear();
    if (!on && c && much) begin(c);
    if (!on || !gain || !tone) return;
    gain.gain.setTargetAtTime(much, on.currentTime, 0.6);
    tone.frequency.setTargetAtTime((electric ? 420 : 180) + 260 * Math.max(0, 1 - away / 900), on.currentTime, 0.6);
  };
};
