import { sounds } from "../games/sounds.ts";
import { clipOf, waveOf, want } from "../sound/clips.ts";
import { carried } from "../sound/mix.ts";
import { type From, level } from "../sound/recorded.ts";
import { enter, leave, type Voice } from "../sound/voices.ts";
import { pieces, type Piece } from "./ranks.ts";

/** Plays the recordings of the band from the place where the band is in them, so that a foot comes down with the beat however late he arrives. */
const LOUD = { loud: 0.55, reach: 30 },
  AIR = 90,
  CLEAR = 20000,
  SIDE = 0.9,
  SLIDES = 0.2,
  FORGETS = 1.2,
  APART = 0.35,
  FAINT = 0.0015;
export const tunes = () => {
  const { play, into } = sounds();
  let on: {
      piece: number;
      zero: number;
      s: AudioBufferSourceNode;
      air: BiquadFilterNode;
      gain: GainNode;
      pan: StereoPannerNode;
      voice: Voice;
    } | null = null,
    asked = false,
    heard: number | null = null;
  const end = (c: AudioContext): void => {
    if (!on) return;
    const { s, gain, voice } = on,
      t = c.currentTime;
    on = null;
    leave(voice);
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, 0.03);
    s.stop(t + 0.25);
  };
  const begin = (c: AudioContext, piece: number, at: number, wave: AudioBuffer): void => {
    const s = c.createBufferSource(),
      air = c.createBiquadFilter(),
      gain = c.createGain(),
      pan = c.createStereoPanner(),
      voice: Voice = {
        loud: LOUD.loud,
        until: c.currentTime + FORGETS,
        end: () => {
          end(c);
        },
      };
    if (!enter(c.currentTime, voice)) return;
    air.type = "lowpass";
    gain.gain.value = 0;
    s.buffer = wave;
    s.connect(air).connect(gain).connect(pan).connect(into(c));
    s.start(0, Math.min(at, wave.duration - 0.01));
    on = { piece, zero: c.currentTime - at, s, air, gain, pan, voice };
  };
  /** Says how many seconds the music is ahead of the band, or null when nothing sounds: the band goes by the music. */
  return (
    list: readonly Piece[],
    now: { piece: number; into: number; plays: boolean },
    { left, far }: From,
  ): number | null => {
    if (!asked) {
      asked = true;
      want(pieces.map((p) => p.clip));
    }
    heard = null;
    const { clip: id } = list[now.piece],
      clip = clipOf(id),
      file = waveOf(id),
      loud = clip ? level(LOUD, clip.loudness, 1, far) * carried(far).loud : 0;
    play((c) => {
      if (!now.plays || !clip || !file || loud < FAINT) {
        end(c);
        return;
      }
      const t = c.currentTime;
      if (on && (on.piece !== now.piece || on.voice.until < t || Math.abs(t - on.zero - now.into) > APART)) end(c);
      if (!on) begin(c, now.piece, now.into, file.wave);
      if (!on) return;
      const { air, gain, pan, voice, zero } = on;
      Object.assign(voice, { loud, until: t + FORGETS });
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(loud, t, SLIDES);
      gain.gain.setTargetAtTime(0, t + FORGETS, SLIDES);
      air.frequency.setTargetAtTime((CLEAR / (1 + far / AIR)) * carried(far).high, t, SLIDES);
      pan.pan.setTargetAtTime(Math.max(-SIDE, Math.min(SIDE, -left)), t, SLIDES);
      heard = t - zero - now.into;
    });
    return heard;
  };
};
