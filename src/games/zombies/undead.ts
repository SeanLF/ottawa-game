import { ACTS as DRAWN } from "./poses.ts";
import { z } from "zod";
import type { Fall } from "./falls.ts";
import table from "./undead.json" with { type: "json" };

/** One take. `every`: how many pictures of the recording one step takes; `fps`: steps a second as it is played, without it as it was recorded; `lies`: the body stays as the last picture leaves it, under `<name>-lies`; `edit`: what the recording has otherwise; `slides`: the share of the recorded way that is kept; `lift`: metres it is raised by its end, so that nobody lies in the ground; `head`: where the middle of the head is on the way, metres ahead of the feet and above them. */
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
/** The recorded movements as the page plays them. A loop leaves its last picture out, for it is its first. */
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
