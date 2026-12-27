import type { BladeId } from "../../melee/blades.ts";
import { recorded } from "../../sound/recorded.ts";
import { sounds, type Way } from "../sounds.ts";
import { bank, type echoes } from "./bank.ts";
import type { Spoken } from "./clips.ts";
import type { Part } from "./gun.ts";
import type { Stuff } from "./strikes.ts";

/** How fast the air of a swing goes: a sword cuts high, an axe and a pole push slowly. */
const MEN = 0.4,
  PEAKS = 0.1,
  AIR: Record<BladeId, number> = { bat: 0.86, sword: 1.22, axe: 0.95, pike: 0.84, spade: 0.98, glow: 1.3, lance: 0.9 };
/** What no recording was made of. */
const quiet: Record<string, (c: AudioContext, own: Pick<ReturnType<typeof sounds>, "tone" | "rush">) => void> = {
  snap: (c, { tone, rush }) => {
    tone(c, 0.5, 0.05, 900, 240, "triangle");
    tone(c, 0.35, 0.16, 210, 150, "triangle", undefined, 0.01);
    rush(c, 0.4, 0.05, 5200, 1800, undefined, 0, "bandpass");
  },
  /** What a mouth says for it. */
  pew: (c, { tone, rush }) => {
    rush(c, 0.16, 0.03, 3200, 1800, undefined, 0, "bandpass");
    tone(c, 0.3, 0.2, 1150 + Math.random() * 120, 330, "triangle");
    tone(c, 0.1, 0.17, 2300, 660, "sine");
  },
  puff: (c, { tone, rush }) => {
    tone(c, 0.6, 0.12, 150, 60, "sine");
    rush(c, 0.8, 0.16, 1500, 300);
    rush(c, 0.25, 0.35, 7000, 4200, undefined, 0.04, "bandpass");
  },
};
/** Whose recordings a blade has: a spade goes through the air and meets somebody as an axe does, and rings on a wall. */
const voiceOf = (blade: BladeId, on = "") =>
  blade === "glow" ? "sword" : blade === "spade" ? (on === "wall" ? "sword" : "axe") : blade;
const steel = (blade: BladeId): boolean => blade === "sword" || blade === "glow";
export const noise = () => {
  const own = sounds(),
    { play, into, dull, rush, tone, voice, stop } = own,
    kept = bank(into),
    real = recorded(own);
  real.wants("blast", "shell stone", "cry woman", "cry man", "scream woman", "scream man");
  const groan = (c: AudioContext, loud: number, way: Way, deep: number): void => {
    const o = c.createOscillator(),
      wobble = c.createOscillator(),
      depth = c.createGain(),
      a = c.createBiquadFilter(),
      b = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime,
      lasts = 1.1 + Math.random() * 0.8,
      base = deep * (0.9 + Math.random() * 0.25);
    o.type = "sawtooth";
    o.frequency.setValueAtTime(base * 1.15, t);
    o.frequency.linearRampToValueAtTime(base * 0.8, t + lasts);
    wobble.frequency.value = 7 + Math.random() * 5;
    depth.gain.value = base * 0.09;
    wobble.connect(depth).connect(o.frequency);
    for (const [f, hz, q] of [
      [a, 480, 5],
      [b, 980, 7],
    ] as const) {
      f.type = "bandpass";
      f.Q.value = q;
      f.frequency.setValueAtTime(hz * 0.8, t);
      f.frequency.linearRampToValueAtTime(hz * 1.15, t + lasts * 0.4);
      f.frequency.linearRampToValueAtTime(hz * 0.7, t + lasts);
      o.connect(f).connect(g);
    }
    const near = 1 / (1 + (way.far / 7) ** 2),
      pan = c.createStereoPanner();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * near, t + lasts * 0.3);
    g.gain.linearRampToValueAtTime(0, t + lasts);
    pan.pan.value = Math.max(-0.9, Math.min(0.9, -way.left));
    g.connect(pan).connect(into(c));
    o.start(t);
    wobble.start(t);
    o.stop(t + lasts);
    wobble.stop(t + lasts);
  };
  return {
    /** Asks for the recordings of a weapon before its first shot. */
    fetch: (name: string) =>
      play((c) => {
        if (name === "pew") return;
        if (name === "snap") {
          real.wants("sling");
          return;
        }
        if (name === "pistol-1") real.wants("round in", "cylinder");
        kept.load(c, name).catch((e: unknown) => {
          console.warn("no recording", String(e));
        });
      }),
    /** The recorded shot, a push in the low notes that a speaker can still show, and the walls that answer. Until the recording is there a made one stands in. */
    shot: (name: string, walls: ReturnType<typeof echoes>) =>
      play((c) => {
        if (name === "snap") {
          real.say("sling", undefined, {
            made: (c) => {
              quiet.snap(c, own);
            },
          });
          return;
        }
        if (quiet[name]) {
          quiet[name](c, own);
          return;
        }
        tone(c, 0.7, 0.18, 150, 44, "sine");
        if (!kept.say(c, name, "shot", 1, { walls })) {
          rush(c, 1, 0.09, 9000, 1800);
          rush(c, 0.7, 0.32, 2600, 260);
        }
      }),
    empty: (name: string) =>
      play((c) => {
        if (!kept.say(c, name, "empty", 0.7)) tone(c, 0.12, 0.03, 2100, 1500, "square");
      }),
    /** One step of loading: the magazine out, the next one in, the slide. */
    load: (name: string, is: Spoken) =>
      play((c) => {
        if (!kept.say(c, name, is, 0.75)) rush(c, 0.3, 0.06, 2600, 1300, undefined, 0, "bandpass");
      }),
    /** A revolver: the drum swings out or shut, and one round goes in. */
    drum: () => real.say("cylinder"),
    round: () =>
      real.say("round in", undefined, {
        made: (c) => {
          rush(c, 0.3, 0.06, 2600, 1300, undefined, 0, "bandpass");
        },
      }),
    /** A shell that hops on the ground. */
    /** He picked something up: two soft notes, the second one higher. */
    gains: () =>
      play((c) => {
        for (const [after, hz] of [
          [0, 660],
          [0.09, 990],
        ])
          tone(c, 0.07, 0.22, hz, hz, "sine", undefined, after);
      }),
    tink: () =>
      real.say("shell stone", undefined, {
        after: 0.4,
        made: (c) => {
          for (const [after, loud, hz] of [
            [0.42, 0.05, 5200],
            [0.56, 0.035, 5700],
            [0.66, 0.02, 6100],
          ]) {
            tone(c, loud, 0.07, hz + Math.random() * 500, hz * 0.96, "sine", undefined, after);
            tone(c, loud * 0.5, 0.04, hz * 1.52, hz * 1.5, "sine", undefined, after);
          }
        },
      }),
    /** What he hears when a shot lands, by what it hit. */
    lands: (stuff: Stuff, way: Way) =>
      play((c) => {
        if (stuff === "metal")
          real.say("shot metal", way, {
            after: 0.02,
            made: (c) => {
              tone(c, 0.4, 0.22, 2300 + Math.random() * 900, 1500, "triangle", way, 0.02);
              tone(c, 0.22, 0.34, 3900 + Math.random() * 800, 3300, "sine", way, 0.02);
              rush(c, 0.5, 0.05, 6000, 2400, way, 0.01, "bandpass");
            },
          });
        else if (stuff === "glass") real.say("glass", way, { after: 0.02 });
        else if (stuff === "wood") real.say("axe wall", way, { after: 0.02, much: 0.5, rate: 1.5 });
        else if (stuff === "snow") rush(c, 0.5, 0.12, 1700, 420, way, 0.02);
        else {
          rush(c, 0.7, 0.06, 5200, 1500, way, 0.02, "bandpass");
          rush(c, 0.3, 0.3, 2600, 700, way, 0.06, "bandpass");
          if (Math.random() < 0.3) tone(c, 0.12, 0.4, 2600, 900, "sine", way, 0.03);
        }
      }),
    /** A grenade: short and hard near him, a dull push from afar. */
    blast: (way: Way) => {
      real.say("blast", way, { rate: 1.25, much: 0.8 });
      play((c) => {
        tone(c, 1.1, 0.7, 92, 26, "sine", way);
        rush(c, 0.9, 0.5, 3200, 120, way);
      });
    },
    /** A hit must be heard as one at once: a dull blow for the body, a hard short crack with a high edge for the head. */
    meets: (part: Part, way: Way) =>
      play((c) => {
        const near = { ...way, reach: 40 };
        if (part === "head") {
          rush(c, 1, 0.035, 7600, 2600, near, 0, "bandpass");
          tone(c, 0.55, 0.07, 1250, 520, "triangle", near);
          tone(c, 0.3, 0.16, 2350, 2200, "sine", near, 0.012);
        } else {
          tone(c, 1, 0.12, 190, 62, "sine", near);
          rush(c, 0.8, 0.07, 1500, 380, near);
        }
      }),
    /** The air round something that is swung, loudest `after` seconds from now, when it meets. */
    swish: (blade: BladeId, after: number, deep = false) =>
      real.say(`swing ${voiceOf(blade)}`, undefined, {
        after: Math.max(0, after - PEAKS),
        rate: AIR[blade] * (deep ? 0.8 : 1),
        made: (c) => {
          if (!steel(blade)) {
            rush(c, 0.42, 0.24, 260, 900, undefined, 0, "bandpass");
            rush(c, 0.18, 0.12, 900, 380, undefined, 0.16, "bandpass");
          } else {
            rush(c, 0.4, 0.17, 1300, 4200, undefined, 0, "bandpass");
            tone(c, 0.05, 0.3, 3100, 2900, "sine", undefined, 0.05);
          }
        },
      }),
    /** A bat on a body is a hollow knock, a blade a short wet one; on a wall the wood cracks and the steel rings. */
    strikes: (blade: BladeId, on: "body" | "wall", way: Way) =>
      real.say(`${voiceOf(blade, on)} ${on}`, way, {
        made: (c) => {
          const near = { ...way, reach: 40 };
          if (!steel(blade)) {
            tone(c, 1, 0.11, 240, 74, "sine", near);
            tone(c, on === "wall" ? 0.7 : 0.4, 0.06, 760, 470, "triangle", near);
            rush(c, 0.7, 0.05, 2400, 700, near);
          } else if (on === "body") {
            rush(c, 0.8, 0.09, 3600, 700, near, 0, "bandpass");
            tone(c, 0.6, 0.1, 170, 66, "sine", near);
          } else {
            for (const [hz, loud] of [
              [2350, 0.3],
              [3720, 0.2],
              [5480, 0.12],
            ])
              tone(c, loud, 0.7, hz, hz * 0.99, "sine", near);
            rush(c, 0.4, 0.04, 6000, 2500, near, 0, "bandpass");
          }
        },
      }),
    /** Asks for the recordings of a blade before the first swing. */
    draws: (blade: BladeId) =>
      real.wants(`swing ${voiceOf(blade)}`, `${voiceOf(blade)} body`, `${voiceOf(blade, "wall")} wall`, "blow metal"),
    /** Whatever he swings meets the side of a car. */
    clanks: (way: Way) => real.say("blow metal", way),
    /** The one that calls the others: high, hoarse, and longer than any scream of a person. */
    screech: (way: Way) =>
      play((c) => {
        const near = { ...way, reach: 60 };
        voice(c, 0.8, 1.25, near, 520, 1240, 330);
        voice(c, 0.5, 1.15, near, 555, 1330, 300, 0.05);
        rush(c, 0.3, 1.1, 3800, 1500, near, 0.05, "bandpass");
      }),
    groan: (way: Way) => play((c) => groan(c, 0.32, way, 82)),
    bark: (way: Way) =>
      play((c) => {
        for (const after of [0, 0.24 + Math.random() * 0.1]) {
          tone(c, 0.3, 0.13, 210 + Math.random() * 40, 92, "sawtooth", way, after);
          rush(c, 0.3, 0.14, 1500, 420, way, after, "bandpass");
        }
      }),
    bitten: () =>
      play((c) => {
        tone(c, 0.7, 0.3, 95, 42, "sine");
        rush(c, 0.35, 0.18, 700, 200);
      }),
    cry: (way: Way, high: boolean) =>
      real.say(high ? "cry woman" : "cry man", way, {
        made: (c) => voice(c, 0.9, 0.55, way, high ? 300 : 170, high ? 420 : 250, high ? 210 : 120),
      }),
    scream: (way: Way, after: number) =>
      real.say(Math.random() < MEN ? "scream man" : "scream woman", way, {
        after,
        made: (c) => voice(c, 0.6, 0.7 + Math.random() * 0.3, way, 480, 760 + Math.random() * 160, 420, after),
      }),
    fall: () => {
      play((c) => {
        tone(c, 0.8, 1.6, 74, 30, "sine");
        rush(c, 0.5, 0.22, 420, 90, undefined, 0.5);
        rush(c, 0.8, 0.3, 340, 60, undefined, 1.05);
      });
      dull(340, 1.2);
    },
    stop,
  };
};
