import { me, still } from "../core";
import { out } from "../sound/out.ts";

const LOUD = 0.22, REACH = 60;
/** The sound of a ball on strings, on a paddle or on the ground. The browser allows sound only after a key or a click. */
export const pock = () => {
  let on: AudioContext | null = null;
  return (x: number, y: number, what: "strings" | "paddle" | "ground"): void => {
    const far = Math.hypot(x - me.x, y - me.y);
    if (still || document.hidden || me.indoors || far > REACH || !navigator.userActivation?.hasBeenActive) return;
    on ??= new AudioContext();
    if (on.state === "suspended") void on.resume();
    const [from, to, long, loud] = { strings: [520, 210, 0.09, 1], paddle: [1250, 820, 0.05, 0.9], ground: [210, 90, 0.06, 0.35] }[what], t = on.currentTime + far / 343, side = Math.sin(me.look - Math.atan2(y - me.y, x - me.x));
    const tone = new OscillatorNode(on, { type: "triangle", frequency: from }), gain = new GainNode(on, { gain: 0 }), pan = new StereoPannerNode(on, { pan: Math.max(-0.8, Math.min(0.8, side)) });
    tone.frequency.setValueAtTime(from, t);
    tone.frequency.exponentialRampToValueAtTime(to, t + long);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loud * LOUD / (1 + (far / 9) ** 1.6), t + 0.002);
    gain.gain.exponentialRampToValueAtTime(1e-4, t + long);
    tone.connect(gain).connect(pan).connect(out(on));
    tone.start(t);
    tone.stop(t + long + 0.02);
  };
};
