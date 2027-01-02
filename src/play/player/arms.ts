import { z } from "zod";
import type { Hand } from "../../base/contracts/hand.ts";
import { wrap } from "../../base/core/angle-wrap.ts";
import { guns } from "../games/zombies/guns.ts";
import { blades, isBlade } from "../melee/blades.ts";
import raw from "./arms.json" with { type: "json" };
import { type Ride, rows } from "./move.ts";

export type Arms = "hand" | "window";
export type Bar = "Both hands" | "Room to swing" | "A free hand";
const RAD = Math.PI / 180;
const {
  window: arc,
  unsteady,
  harder,
} = z
  .strictObject({
    window: z.strictObject({ from: z.number(), to: z.number() }),
    unsteady: z.number().min(0),
    harder: z.number().min(0),
  })
  .parse(raw);
const armsOn = (ride: Ride): Arms | undefined => (ride === "walk" ? undefined : rows[ride].arms);
export const barOn = (ride: Ride, weapon: Hand): Bar | null => {
  if (ride === "walk" || weapon === "empty") return null;
  const arms = armsOn(ride),
    blade = isBlade(weapon);
  if (!arms) return "A free hand";
  if (blade && arms === "window") return "Room to swing";
  return (blade ? blades[weapon] : guns[weapon]).rides ? null : "Both hands";
};
export const outOfReach = (ride: Ride, look: number, face: number): number => {
  const at = wrap(look - face);
  if (armsOn(ride) !== "window" || (at >= arc.from * RAD && at <= arc.to * RAD)) return 0;
  const [left, right] = [arc.from, arc.to].map((edge) => wrap(edge * RAD - at));
  return Math.abs(left) < Math.abs(right) ? left : right;
};
export const shaken = (speed: number): number => unsteady * RAD * Math.abs(speed);
export const pushes = (speed: number): number => 1 + harder * Math.abs(speed);
