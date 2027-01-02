import { z } from "zod";
import type { Fall } from "./death-animations.ts";
import { ACTS as DRAWN } from "./poses.ts";
import table from "./zombie-animations.json" with { type: "json" };

const take = z.strictObject({
  take: z.string(),
  first: z.number().int().default(0),
  last: z.number().int(),
  every: z.number().positive(),
  fps: z.number().positive().optional(),
  speed: z.number().default(0),
  once: z.boolean().default(false),
  lies: z.boolean().default(false),
  edit: z.string().optional(),
  slides: z.number().default(1),
  lift: z.number().default(0),
  head: z.tuple([z.number(), z.number()]).optional(),
});
export type Recorded = keyof typeof table;
export type Act = keyof typeof DRAWN | Recorded | `${Fall}-lies`;
interface Played {
  frames: number;
  fps: number;
  speed: number;
  once: boolean;
}
export const TAKES = z.record(z.string(), take).parse(table) as Record<Recorded, z.infer<typeof take>>;
export const RECORDED = Object.fromEntries(
  Object.entries(TAKES).flatMap(
    ([name, { first, last, every, fps = 30 / every, speed, once, lies }]): [string, Played][] => [
      [name, { frames: Math.round((last - first) / every) + (once ? 1 : 0), fps, speed, once }],
      ...(lies ? [[`${name}-lies`, { frames: 2, fps: 1, speed: 0, once: false }] as [string, Played]] : []),
    ],
  ),
);
export const ACTS = { ...DRAWN, ...RECORDED } as Record<Act, Played>;
export const long = (act: Act): number => (ACTS[act].frames - 1) / ACTS[act].fps;
