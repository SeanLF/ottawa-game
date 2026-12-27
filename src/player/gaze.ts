import type { Run } from "../planes/run.ts";
import { over } from "../planes/stunts.ts";

const FADES = 6,
  TAKES = 0.35,
  MOST = 1.4,
  /** With less movement asked for, the camera stays level and the plane goes round before it. */ CALM = 0.08,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Where his eyes are from the wheels of the plane: `ahead`, `right` and `up` in metres. The rest is for the camera: how far up it looks, how much of its top is the plane's, and how far it rolls. */
export interface Gaze {
  ahead: number;
  right: number;
  up: number;
  tilt: number;
  turns: { share: number; roll: number } | null;
  rolls: number;
}
/** The camera of a plane that may go over the top: it goes with it and never flips, and comes from his own look and back to it in its own time. */
export const gaze = () => {
  let last = 0,
    gap = 0,
    share = 0,
    on = false;
  return {
    /** The plane on its back is an upright one that goes the other way: what he sees stays the same. */
    flips: (): void => {
      last = Math.PI - last;
      gap = -gap;
    },
    step: (
      dt: number,
      run: Run | null,
      {
        tilt,
        fore,
        high,
        eyes,
        calm,
      }: {
        tilt: number /** His seat, over the wheels and ahead of the middle. */;
        fore: number;
        high: number;
        eyes: boolean;
        calm: boolean;
      },
    ): Gaze => {
      const act = run?.aero?.act ?? null,
        goes = run !== null && over(run),
        nose = eyes && !calm ? (run?.aero?.nose ?? 0) : 0,
        roll = calm || !(act === "rights" || (act === "roll" && eyes)) ? 0 : (run?.aero?.roll ?? 0);
      const wants = goes ? (calm ? CALM : run.pitch) : Math.max(-MOST, Math.min(MOST, tilt + nose)),
        lies = (run?.pitch ?? 0) + nose,
        c = Math.cos(lies),
        s = Math.sin(lies);
      if (goes !== on) gap = wrap(last - wants);
      on = goes;
      gap = Math.abs(gap) < 1e-3 ? 0 : gap * Math.exp(-FADES * dt);
      share = Math.min(1, Math.max(0, share + (goes && !calm ? dt : -dt) / TAKES));
      last = wants + gap;
      return {
        ahead: fore * c - high * s * Math.cos(roll),
        right: high * Math.sin(roll),
        up: fore * s + high * c * Math.cos(roll),
        tilt: last,
        turns: share ? { share, roll: act === "rights" ? roll : 0 } : null,
        rolls: act === "roll" ? -roll : 0,
      };
    },
  };
};
