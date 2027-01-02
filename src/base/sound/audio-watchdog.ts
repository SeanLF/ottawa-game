export const CHECKS = 1000;
const LEAST = 600,
  STILL = 0.001;
export type Does = "none" | "resumes" | "restarts";
export interface Pulse {
  (state: string, clock: number, t: number, pressed: boolean): { next: Pulse; does: Does };
  beats: boolean;
  moves: boolean;
}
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
