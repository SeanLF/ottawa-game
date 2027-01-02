import { MathUtils } from "three";
import { z } from "zod";
import { wrap } from "../../base/core/angle-wrap.ts";
import { share } from "../../base/core/easing.ts";
import type { Helm, Run } from "./flying-physics.ts";
import raw from "./helicopter-physics.json" with { type: "json" };

const much = z.number().positive();
export const rotor = z
  .strictObject({
    why: z.string(),
    speed: much,
    hurry: much,
    back: much,
    side: much,
    gain: much,
    drag: much,
    settles: much,
    climb: much,
    sink: much,
    drops: much,
    vertical: much,
    ceiling: much,
    levels: much,
    turns: much,
    yaw: much,
    follows: much,
    nods: much,
    leans: much,
    rolls: much,
    most: much.max(0.8),
    tilts: much,
    flare: much,
    soft: much,
    each: much,
    hard: much,
    skids: much,
    scrapes: much,
  })
  .refine((r) => r.speed < r.hurry && r.soft < r.hard && r.sink < r.drops, "the speeds are out of order")
  .parse(raw);
export const turning = (v: number): number => rotor.turns * Math.min(1, Math.max(0, v) / rotor.speed);
export const hovers = (r: Run, h: Helm, dt: number): Run => {
  const slows = Math.exp(-rotor.settles * dt),
    still = { craft: r.craft, burns: false, fresh: false, holds: false };
  if (r.down && h.up <= 0)
    return {
      ...still,
      v: r.v * slows,
      slip: r.slip * slows,
      face: r.face,
      pitch: r.pitch * slows,
      bank: r.bank * slows,
      lift: 0,
      up: 0,
      down: true,
    };
  const turn =
      MathUtils.clamp(wrap(h.look - r.face) * rotor.follows - h.side * turning(r.v), -rotor.yaw, rotor.yaw) * dt,
    c = Math.cos(turn),
    s = Math.sin(turn),
    v0 = r.v * c + r.slip * s,
    slip0 = r.slip * c - r.v * s;
  const goes = h.ahead > 0 ? h.ahead * (h.hurry ? rotor.hurry : rotor.speed) : h.ahead * rotor.back,
    across = -h.side * rotor.side * (1 - 0.8 * Math.min(1, Math.abs(r.v) / rotor.speed)),
    v = v0 + (goes - v0) * share(h.ahead ? rotor.gain : rotor.drag, dt),
    slip = slip0 + (across - slip0) * share(h.side || h.ahead ? rotor.gain * 2 : rotor.drag, dt);
  const falls = h.up * (h.hurry ? rotor.drops : rotor.sink),
    want =
      h.up > 0
        ? Math.min(h.up * rotor.climb, Math.max(0, rotor.ceiling - r.lift) * rotor.levels)
        : h.up < 0
          ? h.hurry || r.lift > rotor.flare
            ? falls
            : Math.max(falls, -(rotor.soft + r.lift * rotor.each))
          : 0,
    up = r.up + (want - r.up) * share(rotor.vertical, dt),
    lift = Math.max(0, r.lift + up * dt);
  const nose = MathUtils.clamp(
      -(v / rotor.speed) * rotor.nods - ((goes - v) / rotor.speed) * rotor.rolls,
      -rotor.most,
      rotor.most,
    ),
    lean = MathUtils.clamp(
      -slip * rotor.leans + Math.atan(((-turn / Math.max(dt, 1e-4)) * v) / 9.81) * 0.6,
      -rotor.most,
      rotor.most,
    );
  return {
    ...still,
    v,
    slip,
    face: wrap(r.face + turn),
    pitch: r.pitch + (nose - r.pitch) * share(rotor.tilts, dt),
    bank: r.bank + (lean - r.bank) * share(rotor.tilts, dt),
    lift,
    up,
    down: false,
  };
};
export const lands = ({ up, v, slip }: Run): number =>
  Math.max(-up, (Math.hypot(v, slip) - rotor.skids) / rotor.scrapes);
