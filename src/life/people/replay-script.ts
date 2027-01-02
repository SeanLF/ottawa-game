import { me, uni } from "../../base/core/runtime-globals.ts";
import type { Opening, Stage } from "./replay-stage.ts";

export type Act = (stage: Stage) => unknown;
export interface Scene extends Opening {
  name: string;
  seconds: number;
  acts?: Record<number, Act>;
  each?: Act;
}

export const all =
  (...acts: Act[]): Act =>
  async (stage) => {
    for (const act of acts) await act(stage);
  };
export const walks =
  (dx: number, dy: number): Act =>
  () => {
    me.x += dx;
    me.y += dy;
  };
export const near = ({ crowd }: Stage, many: number) =>
  [...crowd.people]
    .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))
    .slice(0, many);
export const rushes =
  (speed: number): Act =>
  ({ ground }) => {
    const t = uni.uT.value % 6;
    ground.rush = { x: me.x - 25 + t * speed, y: me.y + 3, vx: speed, vy: 0, dread: 0.6 };
  };
