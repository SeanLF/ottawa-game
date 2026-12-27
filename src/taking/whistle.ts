import { sounds, type Way } from "../games/sounds.ts";
import { recorded } from "../sound/recorded.ts";

const AWAY = 140;
/** What is heard in a chase: the whistle with a pea in it, hooves on stone, and the shout of whoever lost his ride. What is not recorded yet, or not loaded yet, is made. */
export const whistle = () => {
  const own = sounds(),
    { play, out, rush, tone, voice, stop } = own,
    kept = recorded(own);
  kept.wants("pistol far", "dent", "crash", "wreck", "glass", "hoof stone", "whinny", "gasp woman", "gasp man");
  const blow = (way: Way, lasts: number, after = 0): void =>
    play((c) => {
      const t = c.currentTime + after,
        g = out(c, 0.22, lasts, { ...way, reach: 30 }, after),
        pea = c.createOscillator();
      g.gain.cancelScheduledValues(t);
      const loud = 0.11 / (1 + (way.far / 30) ** 2);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.03);
      g.gain.setValueAtTime(loud, t + lasts - 0.06);
      g.gain.linearRampToValueAtTime(0, t + lasts);
      pea.frequency.value = 27;
      for (const [hz, share, deep] of [
        [2380, 1, 110],
        [2870, 0.55, 90],
      ]) {
        const o = c.createOscillator(),
          own = c.createGain(),
          depth = c.createGain();
        o.frequency.value = hz;
        own.gain.value = share;
        depth.gain.value = deep;
        pea.connect(depth).connect(o.frequency);
        o.connect(own).connect(g);
        o.start(t);
        o.stop(t + lasts);
      }
      pea.start(t);
      pea.stop(t + lasts);
    });
  return {
    call: (way: Way): void => {
      blow(way, 0.22);
      blow(way, 0.6, 0.3);
    },
    /** Somebody else's pistol: a crack, a low push, and the street that answers. */
    shot: (way: Way): void =>
      kept.say(way.far > AWAY ? "shot away" : "pistol far", way, {
        made: (c) => {
          const near = { ...way, reach: 38 };
          rush(c, 1, 0.07, 7600, 1500, near);
          tone(c, 0.8, 0.16, 170, 48, "sine", near);
          rush(c, 0.4, 0.5, 1700, 240, near, 0.05);
        },
      }),
    /** Metal on something hard; when it is hard enough, glass too. */
    crash: (much: number): void => {
      kept.say(much > 0.75 ? "wreck" : much > 0.35 ? "crash" : "dent", undefined, {
        much: 0.5 + much * 0.5,
        made: (c) => {
          rush(c, 0.5 + much * 0.7, 0.22, 3200, 300);
          tone(c, 0.7 + much * 0.4, 0.25, 95, 38, "sine");
          if (much > 0.35)
            for (const [k, hz] of [2350, 3170, 4120].entries()) {
              rush(c, 0.35 * much, 0.3, hz, hz * 0.7, undefined, 0.05 + k * 0.045);
            }
        },
      });
      if (much > 0.5) kept.say("glass", undefined, { much, after: 0.07 });
    },
    /** Something heavy meets somebody. */
    thud: (): void =>
      play((c) => {
        tone(c, 0.9, 0.16, 105, 42, "sine");
        rush(c, 0.5, 0.09, 700, 160);
      }),
    /** A driver who has just seen him. */
    horn: (way: Way): void => kept.say("horn", way),
    /** It hits him. */
    hurt: (): void =>
      play((c) => {
        tone(c, 0.9, 0.2, 120, 40, "sine");
        rush(c, 0.6, 0.12, 900, 180);
      }),
    hooves: (way: Way, step: number): void => {
      for (const [k, hz] of [
        [0, 620],
        [0.5, 540],
      ])
        kept.say("hoof stone", way, {
          after: k * step,
          made: (c) => {
            const from = hz * (0.94 + Math.random() * 0.12);
            tone(c, 0.64, 0.075, from, from * 0.35, "triangle", { ...way, reach: 14 }, k * step);
          },
        });
    },
    whinny: (way: Way): void => kept.say("whinny", way),
    /** The breath of whoever lost his ride; made, it is a "Hey!", and once more, longer. */
    shout: (way: Way, high: boolean): void =>
      kept.say(high ? "gasp woman" : "gasp man", way, {
        made: (c) => {
          const base = high ? 250 : 145;
          voice(c, 0.9, 0.3, way, base, base * 1.6, base * 1.25);
          voice(c, 0.9, 0.55, way, base * 1.05, base * 1.75, base * 0.95, 0.5);
        },
      }),
    stop,
  };
};
