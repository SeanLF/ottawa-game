import * as THREE from "three";
import type { Box } from "../../base/core/body-collision.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { offWall } from "./building-footprint.ts";

export interface Body extends Box {
  says: string;
  z: number;
  tall: number;
}
interface Rider extends Box {
  fleet: string;
  tall?: number;
  model?: string;
}
interface Walker {
  x: number;
  y: number;
  face: number;
  size: number;
}
interface Spot {
  x: number;
  y: number;
  z: number;
  on: "ground" | "wall" | "roof" | "nothing";
  building?: number | null;
}
interface Around {
  signs: Iterable<readonly Sign[]>;
  called: (own: number) => string;
  street: (x: number, y: number) => string;
}
const RIDES: Record<string, [says: string, tall: number]> = {
    cars: ["Car", 1.6],
    bikes: ["Bicycle", 1.8],
    carts: ["Cart", 2.3],
    buses: ["Bus", 3.2],
    trams: ["Tram", 3.5],
    ploughs: ["Snow plough", 3.1],
    tractor: ["Pavement plough", 2.4],
    sweeper: ["Electric sweeper", 2.2],
    blower: ["Snow blower", 2.4],
  },
  LARGE: Record<string, string> = {
    horsecar: "Horse tram",
    truck: "Truck",
    van: "Van",
    taxi: "Taxi",
    decorated: "Decorated car",
    schoolbus: "School bus",
    cart: "Cart",
    "cart-snow": "Sleigh",
    dray: "Lumber wagon",
    "dray-snow": "Lumber sleigh",
    delivery: "Delivery wagon",
    "delivery-snow": "Delivery sleigh",
    buggy: "Buggy",
    "buggy-snow": "Cutter",
    cab: "Cab",
    "cab-snow": "Cab on runners",
    pickup: "Pickup truck",
    "police-suv": "Police car",
    "guard-suv": "Patrol car",
  },
  PERSON = 1.75,
  HALF = 0.35,
  BESIDE = 1.2,
  SHOP = 5.5;
export const bodiesOf = (
  rides: Iterable<Rider>,
  buses: Iterable<Box & { id?: string }>,
  people: Iterable<Walker>,
  floor: (x: number, y: number) => number,
): Body[] => [
  ...[
    ...rides,
    ...[...buses].map(
      (b): Rider => ({ ...b, fleet: b.id === "tram" || b.id === "horsecar" ? "trams" : "buses", model: b.id }),
    ),
  ].map(({ x, y, dx, dy, front, rear, wide, fleet, tall, model = "" }) => {
    const [says, usual] = RIDES[fleet] ?? RIDES.cars;
    return { x, y, dx, dy, front, rear, wide, says: LARGE[model] ?? says, tall: tall ?? usual, z: floor(x, y) };
  }),
  ...[...people].map(({ x, y, face, size }) => ({
    x,
    y,
    dx: Math.cos(face),
    dy: Math.sin(face),
    front: HALF,
    rear: -HALF,
    wide: HALF * 2,
    says: "Person",
    tall: PERSON * size,
    z: floor(x, y),
  })),
];
export const bodyAt = (
  ray: THREE.Ray,
  bodies: Iterable<Body>,
  within: number,
): { says: string; at: THREE.Vector3; far: number } | null => {
  const place = new THREE.Matrix4(),
    box = new THREE.Box3(),
    local = new THREE.Ray();
  let best: { says: string; at: THREE.Vector3; far: number } | null = null;
  for (const b of bodies) {
    if (Math.hypot(b.x - ray.origin.x, b.y + ray.origin.z) > within + b.front - b.rear) continue;
    place.makeRotationY(Math.atan2(b.dy, b.dx)).setPosition(b.x, b.z, -b.y);
    box.min.set(b.rear, 0, -b.wide / 2);
    box.max.set(b.front, b.tall, b.wide / 2);
    const at = local
        .copy(ray)
        .applyMatrix4(place.clone().invert())
        .intersectBox(box, new THREE.Vector3())
        ?.applyMatrix4(place),
      far = at?.distanceTo(ray.origin) ?? Infinity;
    if (at && far < Math.min(within, best?.far ?? Infinity)) best = { says: b.says, at, far };
  }
  return best;
};
export const nameOf = ({ x, y, z, on, building = null }: Spot, { signs, called, street }: Around): string => {
  if (on === "nothing") return "";
  if (on === "ground") return street(x, y);
  let best = BESIDE,
    shop = "";
  if (on === "wall")
    for (const list of signs)
      for (const [ax, ay, bx, by, foot, , name] of list) {
        const far = offWall([ax, ay, bx, by], x, y);
        if (far < best && z < foot + SHOP) {
          best = far;
          shop = name;
        }
      }
  const near = street(x, y);
  return shop || (building !== null && called(building)) || (near ? `Building on ${near}` : "Building");
};
