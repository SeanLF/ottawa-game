import type { Body } from "../zombies/gun.ts";
import type { Person } from "../../../life/people/folk.ts";
import type { Ride } from "../../../life/traffic/traffic.ts";
import type { Loose } from "../../../life/people/bolt.ts";
import { mayFall, onSaddle } from "../../../place/street/unseated.ts";
import { rowOf } from "../../../life/people/clothes.ts";
import { type Sitter, sitterBody, sitters } from "./seated.ts";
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
