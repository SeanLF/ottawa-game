import { z } from "zod";
import { guns } from "../games/zombies/guns.ts";
import { type ArmId, blades, isBlade } from "../melee/blades.ts";
import raw from "./arms.json" with { type: "json" };
import { type Ride, rows, wrap } from "./move.ts";

/** What a ride leaves him: one hand, or the window on his side. */
export type Arms = "hand" | "window";
/** What is missing, as in "Needs both hands". */
export type Bar = "Both hands" | "Room to swing" | "A free hand";
const RAD = Math.PI / 180;
/** `window`: what his arm reaches out of it, in degrees to the left from straight ahead. `unsteady`: how many degrees more a shot may stray for each m/s. `harder`: how much more a blow pushes for each m/s, until the rule of mass and speed for crashes is there to be asked. */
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
/** Why he cannot use this weapon on this ride, or null when he can. On his feet he can use everything. */
export const barOn = (ride: Ride, weapon: ArmId): Bar | null => {
  if (ride === "walk") return null;
  const arms = armsOn(ride),
    blade = isBlade(weapon);
  if (!arms) return "A free hand";
  if (blade && arms === "window") return "Room to swing";
  return (blade ? blades[weapon] : guns[weapon]).rides ? null : "Both hands";
};
/** How far he has to turn his eyes, to the left in radians, until his arm reaches where he looks: 0 when it does. */
export const outOfReach = (ride: Ride, look: number, face: number): number => {
  const at = wrap(look - face);
  if (armsOn(ride) !== "window" || (at >= arc.from * RAD && at <= arc.to * RAD)) return 0;
  const [left, right] = [arc.from, arc.to].map((edge) => wrap(edge * RAD - at));
  return Math.abs(left) < Math.abs(right) ? left : right;
};
/** What the pace of a ride adds to the spread of a shot, in radians. */
export const shaken = (speed: number): number => unsteady * RAD * Math.abs(speed);
/** How many times harder a blow meets at this pace. */
export const pushes = (speed: number): number => 1 + harder * Math.abs(speed);
