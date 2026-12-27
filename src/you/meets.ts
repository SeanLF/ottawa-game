import { meeting, meetings, notices } from "./costumes.ts";

/** Before meetings, all six costumes were free. An empty list marks a new wardrobe. */
export const metBefore = (met: string[] | undefined, played: boolean): string[] =>
  met ?? (played ? meetings.map((m) => m.id) : []);
export const visible = (dx: number, dy: number, dz: number, x: number, y: number, z: number): boolean =>
  dx * dx + dy * dy + dz * dz <= meeting.far ** 2 && Math.abs(x) <= 1 && Math.abs(y) <= 1 && Math.abs(z) <= 1;
export const looking = (open: boolean, speed: number): boolean => open && speed <= notices.slow;
export const longEnough = (start: number, now: number): boolean => now - start >= meeting.lasts;
export const since = (last: object | null, person: object, start: number, previous: number, now: number): number =>
  person === last && now - previous <= meeting.gap ? start : now;
