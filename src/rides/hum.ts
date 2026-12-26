import { sounds } from "../games/sounds.ts";
import { recorded } from "../sound/recorded.ts";

/** How the engine of a make sounds: turns a second when it idles and at the red line, where its gears end in m/s, and at how many turns the running engine was recorded. */
export interface Voice { is: "motor" | "heavy" | "bike"; idle: number; red: number; gears: readonly number[]; taken: number; /** How loud against the others. */ much?: number }
export const VOICES = {
  motor: { is: "motor", idle: 26, red: 118, gears: [8, 15, 23, 32, 48], taken: 100 },
  /** One gear, no idling, and hardly to be heard. */
  electric: { is: "motor", idle: 60, red: 230, gears: [80], taken: 100, much: 0.22 },
  heavy: { is: "heavy", idle: 15, red: 52, gears: [4, 8, 13, 19, 34], taken: 22 },
  bike: { is: "bike", idle: 30, red: 165, gears: [13, 21, 30, 39, 52], taken: 95 },
} as const satisfies Record<string, Voice>;
/** Its pitch at a speed: it climbs through each gear and falls back at the next one. With the gas shut it hangs lower. */
export const pitched = ({ idle, red, gears }: Voice, speed: number, gas: number): number => {
  const v = Math.abs(speed), k = Math.max(0, gears.findIndex((g) => v < g)), top = gears[k], low = k ? gears[k - 1] * 0.55 : 0, share = Math.min(1, Math.max(0, (v - low) / (top - low)));
  return Math.max(idle, idle + (red - idle) * share * (0.78 + 0.22 * gas));
};
const PULLS = 9, OVER = 0.8, SLIPS = 0.28;
/** One engine that runs while he drives, and the tyres when they slide. Two recordings go round, one of it standing and one of it running; how fast it turns says how much of each he hears. */
export const hum = () => {
  const own = sounds(), real = recorded(own), of = ({ is }: Voice) => ({ is, idle: real.runs(`${is} idle`), run: real.runs(`${is} run`) });
  let engine: ReturnType<typeof of> | null = null, skids: ReturnType<typeof real.runs> | null = null, at = 0;
  return {
    step: (dt: number, voice: Voice | null, speed: number, gas: number, slide: number): void => {
      if (!voice) { if (engine) { engine.idle(0); engine.run(0); skids?.(0); engine = null; } at = 0; return; }
      if (engine?.is !== voice.is) { engine?.idle(0); engine?.run(0); engine = of(voice); skids ??= real.runs("skid"); }
      const to = pitched(voice, speed, gas), { idle, taken, much = 1 } = voice;
      at = at ? at + (to - at) * (1 - Math.exp(-PULLS * dt)) : to;
      const runs = Math.min(1, Math.max(0, (at / idle - 1) / OVER));
      engine.idle(much * Math.sqrt(1 - runs) * (much < 1 ? gas : 0.75 + 0.25 * gas), undefined, at / idle);
      engine.run(much * Math.sqrt(runs) * (0.5 + 0.5 * gas), undefined, at / taken);
      skids?.(slide > SLIPS ? Math.min(1, slide) : 0, undefined, 0.92 + 0.16 * Math.min(1, slide));
    },
    stop: own.stop,
  };
};
