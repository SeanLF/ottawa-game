import type { Plan, Ramp, Segment } from "./plan.ts";
import { RAILS, railing, rampRail } from "./railings.ts";
import { riseOn } from "./solids.ts";
import type { Hall } from "./style.ts";
import type { Shell, Spot, Tint } from "./triangle-buffer.ts";

const SIDE = 1.02;
export const escalator = (
  { steps, frame, glass }: Record<"steps" | "frame" | "glass", Shell>,
  plan: Plan,
  r: Ramp,
  hall: Pick<Hall, "garden" | "wood" | "rail">,
): void => {
  const a = riseOn(plan, r, 0),
    b = riseOn(plan, r, 1),
    tones: Record<"step" | "under" | "truss" | "rail", Tint> = hall.garden
      ? { step: [1, 0.72, 0.48], under: hall.wood, truss: hall.wood, rail: hall.rail }
      : { step: [1, 1, 1], under: [0.8, 0.8, 0.8], truss: [0.5, 0.51, 0.52], rail: [0.035, 0.036, 0.038] },
    dx = r.high[0] - r.low[0],
    dy = r.high[1] - r.low[1],
    long = Math.hypot(dx, dy),
    nx = dy / long,
    ny = -dx / long,
    run = Math.hypot(long, b - a);
  for (const [from, to, way] of [
    [-0.92, -0.12, -1],
    [0.12, 0.92, 1],
  ]) {
    const p = (u: number, side: number, z: number): Spot => [
      r.low[0] + dx * u + nx * side,
      r.low[1] + dy * u + ny * side,
      z,
    ];
    steps.quad(
      [p(0, from, a + 0.012), p(0, to, a + 0.012), p(1, to, b + 0.012), p(1, from, b + 0.012)],
      [
        [0, 0],
        [0.8, 0],
        [0.8, run * way],
        [0, run * way],
      ],
      tones.step,
    );
    steps.quad(
      [p(1, from, b - 0.7), p(1, to, b - 0.7), p(0, to, a - 0.7), p(0, from, a - 0.7)],
      [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      tones.under,
    );
  }
  for (const side of [-SIDE, 0, SIDE]) {
    const line: Segment = [r.low[0] + nx * side, r.low[1] + ny * side, r.high[0] + nx * side, r.high[1] + ny * side];
    frame.box(line, a - RAILS.escalator.under, a + 0.12, side ? 0.18 : 0.22, tones.truss, 0, 1, b - a);
    const rail = rampRail(plan, r, side);
    if (rail) railing({ glass, frame }, rail, tones.rail, side ? undefined : 0.16);
  }
};
