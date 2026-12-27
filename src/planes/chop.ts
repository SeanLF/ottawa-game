import { quiet } from "./quiet";
import { ear } from "../sound/ear.ts";
import { out } from "../sound/out.ts";

/** Two blades at 390 turns a minute, and how loud it is beside the hum of a jet. */
const BEATS = 13,
  MUCH = 1.5,
  SOON = 0.35;
/** The beat of a rotor: deep noise that swells with every blade, and the thin whine of the engine over it. It begins with the first one near him, like the hum of the planes. */
export const chop = () => {
  let gain: GainNode | null = null,
    tone: BiquadFilterNode | null = null;
  const begin = (c: AudioContext): void => {
    const long = c.sampleRate * 2,
      noise = c.createBuffer(1, long, c.sampleRate),
      wave = noise.getChannelData(0),
      source = c.createBufferSource(),
      blade = new OscillatorNode(c, { type: "sawtooth", frequency: BEATS }),
      swells = new GainNode(c, { gain: 0.55 }),
      beat = new GainNode(c, { gain: 0.45 }),
      whine = new OscillatorNode(c, { type: "triangle", frequency: 620 }),
      thin = new GainNode(c, { gain: 0.012 });
    let low = 0;
    for (let k = 0; k < long; k += 1) {
      low = low * 0.97 + (Math.random() * 2 - 1) * 0.03;
      wave[k] = low * 6;
    }
    source.buffer = noise;
    source.loop = true;
    tone = new BiquadFilterNode(c, { type: "lowpass", frequency: 420 });
    gain = new GainNode(c, { gain: 0 });
    blade.connect(beat).connect(swells.gain);
    source.connect(tone).connect(swells).connect(gain).connect(out(c));
    whine.connect(thin).connect(gain);
    for (const one of [source, blade, whine]) one.start();
  };
  /** `away` is the distance to the nearest rotor that turns. */
  return (away: number): void => {
    const much = document.hidden ? 0 : quiet(away) * MUCH,
      c = ear();
    if (!gain && c && much) begin(c);
    if (!c || !gain || !tone) return;
    gain.gain.setTargetAtTime(much, c.currentTime, SOON);
    tone.frequency.setTargetAtTime(220 + 520 * Math.max(0, 1 - away / 500), c.currentTime, SOON);
  };
};
