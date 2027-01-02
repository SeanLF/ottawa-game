import type { Hand } from "../../../base/contracts/hand.ts";
import { input } from "../../../base/core/controls.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { show } from "../../../base/core/ui-store.ts";
import type { Stage } from "./replay-stage.ts";
import type { Target } from "./replay-stand-ins.ts";

export interface Aim {
  part?: "head" | "chest" | "belly" | "leg";
  push?: number;
  side?: "left" | "middle" | "right";
  soft?: "air" | "paint";
  living?: boolean;
  which?: (target: Target) => boolean;
}
const far = (t: Target): number => Math.hypot(t.x - me.x, t.y - me.y);

export const shoot =
  ({ part = "chest", push = 1, side = "middle", soft, living = false, which = () => true }: Aim = {}) =>
  ({ arms }: Stage): void => {
    arms.shots.push((range, targets) => {
      const all = (living ? range.others() : [...targets]).filter(which).sort((a, b) => far(a) - far(b)),
        [one] = all;
      if (!one) return;
      const dx = one.x - me.x,
        dy = one.y - me.y,
        long = Math.hypot(dx, dy) || 1,
        way = [dx / long, dy / long, 0];
      range.past([me.x, me.y, 1.5], way, long + 1);
      range.hit(one, part, { way: { x: way[0], y: way[1], z: 0 }, high: 1.2, side, push, soft });
    });
  };
export const every =
  (frames: number, aim: (frame: number) => Aim = () => ({})) =>
  (stage: Stage, frame: number): void => {
    if (frame % frames === 0) shoot(aim(frame / frames))(stage);
  };
export const holds =
  (held: Stage["arms"]["held"], takes = true) =>
  ({ arms }: Stage): void => {
    arms.held = held;
    arms.takes = takes;
  };
export const moves =
  (x: number, y: number, look?: number) =>
  ({ home }: Stage): void => {
    Object.assign(me, { x: home.x + x, y: home.y + y }, look !== undefined && { look });
  };
export const fetchesGift =
  (kind: string) =>
  ({ arms }: Stage): void => {
    const one = arms.gifts.find(({ gift }) => gift === kind);
    if (one) Object.assign(me, { x: one.x, y: one.y });
  };
export const faces = ({ company }: Stage): void => {
  const [one] = company.people
    .filter((p) => company.parts.get(p)?.habit === "undead")
    .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  if (one) me.look = Math.atan2(one.y - me.y, one.x - me.x);
};
export const throws = ({ note }: Stage): void => {
  note("throws", input.run("throw"));
};
export const takes = (hand: Hand) => (): void => {
  show("hand", hand);
};
export const pauses =
  (on: boolean) =>
  (stage: Stage): void => {
    stage.ready = !on;
  };
export const vanishes =
  (gone: boolean) =>
  (stage: Stage): void => {
    stage.told.player = !gone;
  };
export const leaves = ({ round }: Stage): void => {
  round.stop();
};
export const all =
  (...acts: ((stage: Stage) => unknown)[]) =>
  (stage: Stage): void => {
    for (const act of acts) act(stage);
  };
