import { wrap } from "../../base/core/angle-wrap.ts";
import { over } from "../../life/aircraft/aerobatics.ts";
import type { Run } from "../../life/aircraft/flying-physics.ts";

const FADES = 6,
  TAKES = 0.35,
  MOST = 1.4,
  CALM = 0.08;
export interface Gaze {
  ahead: number;
  right: number;
  up: number;
  tilt: number;
  turns: { share: number; roll: number } | null;
  rolls: number;
}
export const gaze = () => {
  let last = 0,
    gap = 0,
    share = 0,
    on = false;
  return {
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
        tilt: number;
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
