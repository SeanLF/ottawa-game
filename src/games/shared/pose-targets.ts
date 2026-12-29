import type { Body } from "../zombies/gun.ts";
import type { Person } from "../../people/folk.ts";
import type { Ride } from "../../traffic/traffic.ts";
import type { Loose } from "../../people/bolt.ts";
import { mayFall, onSaddle } from "../../street/unseated.ts";
import { rowOf } from "../../people/clothes.ts";
import { type Sitter, sitterBody, sitters } from "../../people/seated-rule.ts";
import { shielded, solemn } from "../places.ts";

export type Target = PoseTarget;

export interface PoseTarget extends Body {
  p: Person;
  horse?: Person | Loose;
  flyer?: number;
  seat?: Sitter;
  ride?: Ride;
}
export const poseTargets = (
  street: { rides: readonly Ride[]; who: (ride: Ride) => string } | null,
  t: number,
): PoseTarget[] => [
  ...sitters(t).map((seat) => ({ ...sitterBody(seat), p: seat as unknown as Person, seat })),
  ...(street?.rides ?? [])
    .filter(
      (r) =>
        r.fleet === "bikes" &&
        r.rider !== null &&
        mayFall(r, !!rowOf(street?.who(r) ?? "").spared) &&
        !solemn(r) &&
        !shielded(r),
    )
    .map((ride) => ({ ...onSaddle(ride), p: ride as unknown as Person, ride })),
];
