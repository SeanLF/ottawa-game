import * as THREE from "three";
import type { Blueprint } from "./blueprint.ts";
import sizes from "./doors.json" with { type: "json" };
import { frontOf, openOf, spotOf } from "./lanes.ts";
import type { Door, Segment } from "./plan.ts";
import { finish, hinged, leafOf, pullOf } from "./leaf.ts";
import { outlineOf } from "../contracts/arch.ts";
import { Shell, type Tint } from "./shell.ts";

const BRASS: Tint = [0.75, 0.52, 0.2];
export const turnOf = (side: number, ease: number) => -side * ease * sizes.leaf.swing;
export const hingeOf = (
  door: Door,
  high: number,
  made: Blueprint["door"]["leaves"],
  side: number,
  { body, wood, glass }: { body: Tint; wood: THREE.Material; glass: THREE.Material },
) => {
  const hinge = new THREE.Group(),
    open = openOf(door),
    solid = made === "wood" || made === "bronze",
    s = new Shell(),
    pane = new Shell(),
    long = Math.min(open - sizes.leaf.seam, Math.sqrt(open ** 2 - (sizes.leaf.inset + sizes.leaf.thick / 2) ** 2)),
    line = (a: number, b: number): Segment => [-side * a, 0, -side * b, 0],
    [x, y] = spotOf(door, side * open, frontOf(door));
  if (made === "wood" || made === "bronze")
    for (const [shape, look] of [
      [leafOf(outlineOf({ open, high, head: door.head, spring: door.spring }), long), made],
      [pullOf(long, high), "brass"],
    ] as const) {
      const m = new THREE.Mesh(hinged(shape, side), finish(look));
      m.castShadow = m.receiveShadow = true;
      hinge.add(m);
    }
  else
    for (const [a, b, low, top] of [
      [0, 0.14, 0, high],
      [long - 0.14, long, 0, high],
      [0.14, long - 0.14, 0, 0.5],
      [0.14, long - 0.14, high - 0.2, high],
    ])
      s.box(line(a, b), low, top, 0.05, body);
  if (!solid) {
    s.box(line(long - 0.09, long - 0.05), 0.85, 1.3, 0.12, BRASS);
    pane.wall(line(0.14, long - 0.14), 0.5, high - 0.2, [1, 1, 1], false);
  }
  if (!solid) {
    const m = s.mesh(wood);
    m.castShadow = true;
    hinge.add(m, pane.mesh(glass, 3));
  }
  for (const child of hinge.children) child.position.z = sizes.leaf.inset;
  hinge.rotation.y = Math.atan2(-door.out[0], door.out[1]);
  hinge.position.set(x, door.street, -y);
  return hinge;
};
