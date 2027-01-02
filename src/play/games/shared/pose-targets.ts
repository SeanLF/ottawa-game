import { rowOf } from "../../../life/people/clothes.ts";
import type { Person } from "../../../life/people/crowd.ts";
import type { Loose } from "../../../life/people/runaway-horses.ts";
import type { Ride } from "../../../life/traffic/traffic.ts";
import { mayFall, onSaddle } from "../../../place/street/street-life/unseated.ts";
import { shielded, solemn } from "../protected-places.ts";
import type { Body } from "../zombies/gun-state.ts";
import { type Sitter, sitterBody, sitters } from "./seated-targets.ts";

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
