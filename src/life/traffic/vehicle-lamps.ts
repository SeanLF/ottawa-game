import type * as THREE from "three/webgpu";
import type { Box } from "../public-transport/bus-sightlines.ts";
import transitKinds from "../public-transport/kinds.json" with { type: "json" };
import { type FlightPose, flightLamp } from "./flight-lamp.ts";
import { headlights, type Lamped, lampFault, lampOf, lampOfModel, lampTaken } from "./headlights.ts";
import type { Ride } from "./traffic.ts";

const SHIFTED: Record<string, number | undefined> = {
  bus: transitKinds.bus.front,
  citybus: transitKinds.bus.front,
  bendy: transitKinds.bendy.front,
};
export const shiftOf = (model: string, front: number): number => {
  const drawn = SHIFTED[model];
  return drawn === undefined ? 0 : front - drawn;
};
const AS_MODEL: Record<string, string | undefined> = { bus: "bus", articulated: "bendy" };
export const ownLamp = <R extends string>(
  ride: R | null,
  taken: string | undefined,
  engined: (ride: R) => boolean,
  long: (ride: R) => number,
): { lamp: string; model: string | undefined; lensShift: number; front: number } | null => {
  if (!ride) return null;
  const lamp = lampTaken(taken, lampOf(ride, engined(ride)));
  return lamp
    ? {
        lamp,
        model: taken ?? (ride === "car" ? "sedan" : ride),
        lensShift: shiftOf(AS_MODEL[ride] ?? "", long(ride)),
        front: long(ride),
      }
    : null;
};

export const vehicleLamps = <R extends string>(
  scene: THREE.Object3D,
  {
    engined,
    long,
    street,
    buses,
    boats,
    flights,
  }: {
    engined: (ride: R) => boolean;
    long: (ride: R) => number;
    street: () => readonly Ride[];
    buses: () => readonly Box[];
    boats: () => readonly Omit<Lamped, "lamp" | "above">[];
    flights: () => readonly Lamped[];
  },
) => {
  const heads = headlights(scene);
  const others = (): Lamped[] => [
    ...street()
      .filter((r) => r.fleet !== "carts")
      .map((r) => ({
        ...r,
        lamp: lampOfModel(r.model) ?? r.fleet,
        model: r.model,
        lensShift: shiftOf(r.model, r.front),
        fault: lampFault(r.fleet, r.own),
        brake: r.braking ?? r.v < 0.2,
        above: 0,
      })),
    ...buses().map((r) => ({
      ...r,
      lamp: lampOfModel(r.id ?? "citybus") ?? "cars",
      section: r.id ?? "citybus",
      fault: 0,
      brake: (r.v ?? 0) < 0.2,
      above: 0,
    })),
    ...boats().map((b) => ({ ...b, lamp: "boats", above: 0 })),
    ...flights(),
  ];
  return (
    night: number,
    eye: { x: number; y: number },
    him: {
      pose: FlightPose & { ride: R | null };
      taken: string | undefined;
      flight: number | null;
      heat: number;
    },
  ): void => {
    const { ride, x, y, z, face } = him.pose,
      own = ownLamp(ride, him.taken, engined, long);
    heads.step(
      night,
      eye,
      flightLamp(him.pose, him.flight, him.heat) ??
        (own ? { x, y, z, dx: Math.cos(face), dy: Math.sin(face), ...own, above: 0 } : null),
      others,
    );
  };
};
