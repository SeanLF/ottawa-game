import { me } from "../../base/core/runtime-globals.ts";
import { rows } from "./move.ts";
import type { player } from "./player.ts";

export const rushing = (walker: () => Pick<ReturnType<typeof player>, "pose" | "drift">) => () => {
  const { x, y, ride, down } = walker().pose(),
    [vx, vy] = walker().drift();
  return ride
    ? {
        x,
        y,
        vx,
        vy,
        berth: rows[ride].berth,
        dread: (me.dream ? rows[ride].quiet : null) ?? rows[ride].dread,
        down: down > 0,
      }
    : null;
};
