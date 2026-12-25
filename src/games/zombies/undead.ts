import { ACTS as DRAWN } from "./poses.ts";
import table from "./undead.json" with { type: "json" };

interface Take { take: string; first?: number; last: number; every: number; /** Pictures a second as it is played; without it, as it was recorded. */ fps?: number; speed?: number; once?: boolean; /** The body stays as it is in the last picture, under `<name>-lies`. */ lies?: boolean; /** What the recording has otherwise: arms that trail behind, legs that drag. */ edit?: string; /** The share of the recorded way that is kept. */ slides?: number; /** Metres it is raised by its end, so that nobody lies in the ground. */ lift?: number; /** Where the middle of the head is on the way, in metres ahead of the feet and above them. */ head?: readonly [ahead: number, high: number] }
export type Recorded = keyof typeof table;
export type Act = keyof typeof DRAWN | Recorded | `${"kneels" | "spins" | "backs" | "whirls" | "flung"}-lies`;
interface Played { frames: number; fps: number; speed: number; once: boolean }
export const TAKES = table as Record<Recorded, Take>;
/** The recorded movements as the page plays them. A loop leaves its last picture out, for it is its first. */
export const RECORDED = Object.fromEntries(Object.entries(TAKES).flatMap(([name, { first = 0, last, every, fps = 30 / every, speed = 0, once = false, lies }]): [string, Played][] => [[name, { frames: Math.round((last - first) / every) + (once ? 1 : 0), fps, speed, once }], ...(lies ? [[`${name}-lies`, { frames: 2, fps: 1, speed: 0, once: false }] as [string, Played]] : [])]));
export const ACTS = { ...DRAWN, ...RECORDED } as Record<Act, Played>;
export const long = (act: Act): number => (ACTS[act].frames - 1) / ACTS[act].fps;
