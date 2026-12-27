import type { sounds, Way } from "../games/sounds.ts";
import { bring, clipOf, even, want, waveOf } from "./clips.ts";
import events from "./events.json" with { type: "json" };
import { carried } from "./mix.ts";
import { enter, leave, type Voice } from "./voices.ts";

export type Heard = keyof typeof events;
export type From = Pick<Way, "left" | "far">;
/** `after`: seconds from now. `much`: a share of its loudness. `rate`: how much faster and higher than recorded. `made` stands in until a recording is there. */
export interface Manner {
  after?: number;
  much?: number;
  rate?: number;
  made?: (c: AudioContext) => void;
}

const CLEAR = 20000,
  AIR = 90,
  SIDE = 0.9,
  SLIDES = 0.25,
  FORGETS = 1.2,
  FAINT = 0.0015,
  CUT = 0.02;
/** How loud a clip is from there: every clip is brought to one loudness, then the event and the distance count. */
export const level = (
  { loud, reach }: { loud: number; reach: number },
  loudness: number,
  much: number,
  far: number,
): number => Math.min(1, loud * much * even(loudness)) / (1 + (far / reach) ** 2);
/** Plays the recordings of bank.json by the events of events.json, through the `sounds()` of whoever asks, so with his switch, his distances and his dullness. */
export const recorded = ({ play, into }: Pick<ReturnType<typeof sounds>, "play" | "into">) => {
  const said = new Map<Heard, string>();
  /** What far sounds lose first is their high part. */
  const from = (
    c: AudioContext,
    { left, far }: From,
  ): { air: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode } => {
    const air = c.createBiquadFilter(),
      gain = c.createGain(),
      pan = c.createStereoPanner();
    air.type = "lowpass";
    air.frequency.value = (CLEAR / (1 + far / AIR)) * carried(far).high;
    pan.pan.value = Math.max(-SIDE, Math.min(SIDE, -left));
    air.connect(gain).connect(pan).connect(into(c));
    return { air, gain, pan };
  };
  return {
    /** Loads what will be needed soon, as soon as he has pressed something. */
    wants: (...all: Heard[]): void => {
      want(all.flatMap((e) => events[e].clips));
    },
    /** One of the clips of an event, never the same twice in a row. */
    say: (event: Heard, way: From = { left: 0, far: 0 }, { after = 0, much = 1, rate = 1, made }: Manner = {}): void =>
      play((c) => {
        const row = events[event],
          here = row.clips.filter((id) => waveOf(id)),
          fresh = here.filter((id) => id !== said.get(event)),
          id = (fresh.length ? fresh : here)[Math.floor(Math.random() * (fresh.length || here.length))],
          clip = clipOf(id),
          file = waveOf(id);
        if (!clip || !file) {
          bring(row.clips);
          made?.(c);
          return;
        }
        const loud = level(row, clip.loudness, much, way.far) * carried(way.far).loud,
          at = c.currentTime + after,
          speed = rate * (1 + (Math.random() * 2 - 1) * row.vary);
        if (loud < FAINT) return;
        const s = c.createBufferSource(),
          voice: Voice = {
            loud,
            until: at + (file.wave.duration - file.from) / speed,
            end: () => {
              gain.gain.setTargetAtTime(0, c.currentTime, CUT);
              s.stop(c.currentTime + CUT * 6);
            },
          };
        if (!enter(c.currentTime, voice)) return;
        said.set(event, id);
        const { air, gain } = from(c, way);
        s.buffer = file.wave;
        s.playbackRate.value = speed;
        gain.gain.value = loud;
        s.connect(air);
        s.onended = () => {
          leave(voice);
        };
        s.start(at, file.from);
      }),
    /** A clip that goes round. It is told again and again how loud it is and how fast it turns; when nobody tells it any more, it fades by itself. */
    runs: (event: Heard) => {
      const row = events[event],
        id = row.clips[0],
        clip = clipOf(id);
      want([id]);
      let on: { door: AudioNode; s: AudioBufferSourceNode; way: ReturnType<typeof from>; voice: Voice } | null = null;
      const end = (c: AudioContext): void => {
        if (!on) return;
        const { s, way, voice } = on,
          t = c.currentTime;
        on = null;
        leave(voice);
        way.gain.gain.cancelScheduledValues(t);
        way.gain.gain.setTargetAtTime(0, t, SLIDES);
        s.stop(t + SLIDES * 7);
      };
      return (much: number, way: From = { left: 0, far: 0 }, rate = 1): void => {
        const file = waveOf(id),
          loud = clip && much > 0 ? level(row, clip.loudness, much, way.far) * carried(way.far).loud : 0;
        if (!clip || !file || (loud < FAINT && !on)) return;
        play((c) => {
          const t = c.currentTime,
            door = into(c);
          if (loud < FAINT) {
            end(c);
            return;
          }
          if (on && (on.door !== door || on.voice.until < t)) end(c);
          if (!on) {
            const s = c.createBufferSource(),
              [a, b] = Array.isArray(clip.loop) ? clip.loop : [0, file.wave.duration],
              voice: Voice = {
                loud,
                until: t + FORGETS,
                end: () => {
                  end(c);
                },
              };
            if (!enter(t, voice)) return;
            Object.assign(s, { buffer: file.wave, loop: true, loopStart: a, loopEnd: b });
            on = { door, s, way: from(c, way), voice };
            on.way.gain.gain.value = 0;
            s.playbackRate.value = rate;
            s.connect(on.way.air);
            s.start(0, a + Math.random() * (b - a));
          }
          const {
            s,
            voice,
            way: { air, gain, pan },
          } = on;
          Object.assign(voice, { loud, until: t + FORGETS });
          gain.gain.cancelScheduledValues(t);
          gain.gain.setTargetAtTime(loud, t, SLIDES);
          gain.gain.setTargetAtTime(0, t + FORGETS, SLIDES);
          s.playbackRate.setTargetAtTime(rate, t, SLIDES / 4);
          air.frequency.setTargetAtTime((CLEAR / (1 + way.far / AIR)) * carried(way.far).high, t, SLIDES);
          pan.pan.setTargetAtTime(Math.max(-SIDE, Math.min(SIDE, -way.left)), t, SLIDES);
        });
      };
    },
  };
};
