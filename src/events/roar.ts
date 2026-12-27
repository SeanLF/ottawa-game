import { Vector3 } from "three";
import { me, uni } from "../core/core";
import { ear } from "../sound/ear.ts";
import { out } from "../sound/out.ts";
import { heardAt, LATE, loudness } from "./hearing.ts";
import { LASTS, PLANES, whereIs } from "./snowbirds";

const LOUD = 0.2,
  places = Array.from(
    { length: PLANES },
    (_, p) =>
      (t: number): Vector3 =>
        whereIs(p, t),
  );
/** The nine jets as one roar: noise, deep from far and hissing from close, higher while they come and lower when they go. */
export const roar = () => {
  let on: AudioContext | null = null,
    deep: GainNode,
    high: GainNode,
    tone: BiquadFilterNode,
    pan: StereoPannerNode,
    noise: AudioBufferSourceNode,
    before = 0,
    last = 0;
  const here = new Vector3(),
    begin = (c: AudioContext): void => {
      on = c;
      const long = c.sampleRate * 4,
        made = c.createBuffer(1, long, c.sampleRate),
        wave = made.getChannelData(0),
        rumble = new BiquadFilterNode(c, { type: "lowpass", frequency: 210 });
      for (let k = 0, low = 0; k < long; k += 1) {
        low = low * 0.9 + (Math.random() * 2 - 1) * 0.1;
        wave[k] = low * 3;
      }
      noise = c.createBufferSource();
      deep = new GainNode(c, { gain: 0 });
      high = new GainNode(c, { gain: 0 });
      tone = new BiquadFilterNode(c, { type: "bandpass", frequency: 1500, Q: 0.7 });
      pan = c.createStereoPanner();
      Object.assign(noise, { buffer: made, loop: true });
      noise.connect(rumble).connect(deep).connect(pan).connect(out(c));
      noise.connect(tone).connect(high).connect(pan);
      noise.start();
    };
  return (t: number | null): void => {
    const c = ear(),
      quiet = t === null || t > LASTS + LATE || document.hidden;
    if (!on && c && !quiet) begin(c);
    if (!on) return;
    if (quiet) {
      deep.gain.setTargetAtTime(0, on.currentTime, 0.4);
      high.gain.setTargetAtTime(0, on.currentTime, 0.4);
      return;
    }
    here.copy(uni.uMe.value);
    let near = heardAt(places[0], t, here),
      sum = 0;
    for (let p = 0; p < PLANES; p += 1) {
      const h = p ? heardAt(places[p], t, here) : near;
      sum += h.from >= 0 && h.from < LASTS ? loudness(h.far) ** 2 : 0;
      if (h.far < near.far) near = h;
    }
    const much = LOUD * Math.sqrt(sum),
      dt = t - last,
      rate = dt > 0 && dt < 0.5 ? (near.from - before) / dt : 1,
      side = Math.sin(Math.atan2(near.at.y - me.y, near.at.x - me.x) - me.look);
    [before, last] = [near.from, t];
    deep.gain.setTargetAtTime(much, on.currentTime, 0.08);
    high.gain.setTargetAtTime((much * 0.8) / (1 + near.far / 300), on.currentTime, 0.08);
    pan.pan.setTargetAtTime(-0.8 * side * Math.min(1, near.far / 200), on.currentTime, 0.1);
    if (rate > 0.5 && rate < 2) noise.playbackRate.setTargetAtTime(rate, on.currentTime, 0.15);
  };
};
