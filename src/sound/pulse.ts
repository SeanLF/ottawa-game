/** How often the clock of the sound is looked at, in milliseconds. */
export const CHECKS = 1000;
/** Shorter than this between two looks says nothing: the clock goes on in steps. */
const LEAST = 600,
  /** Seconds that count as standing still. */ STILL = 0.001;
export type Does = "none" | "resumes" | "restarts";
export interface Pulse {
  (
    state: string,
    clock: number,
    t: number,
    pressed: boolean,
  ): { next: Pulse; does: Does } /** Whether the clock ever went on. */;
  beats: boolean /** Whether it did at the last look. */;
  moves: boolean;
}
/** Tells by its clock whether a sound context that calls itself running does run, and what would help. */
export const pulse = (
  seen: { clock: number; t: number; stuck: boolean } | null = null,
  beats = false,
  moves = false,
): Pulse =>
  Object.assign(
    (state: string, clock: number, t: number, pressed: boolean): { next: Pulse; does: Does } => {
      if (state !== "running")
        return { next: pulse(null, beats), does: beats || state === "interrupted" ? "resumes" : "none" };
      if (!seen) return { next: pulse({ clock, t, stuck: false }, beats), does: "none" };
      if (Math.abs(clock - seen.clock) > STILL)
        return { next: pulse({ clock, t, stuck: false }, true, true), does: "none" };
      if (pressed && seen.stuck) return { next: pulse({ clock, t, stuck: true }, beats), does: "restarts" };
      if (t - seen.t < LEAST) return { next: pulse(seen, beats, moves), does: "none" };
      return { next: pulse({ clock, t, stuck: true }, beats), does: "restarts" };
    },
    { beats, moves },
  );
