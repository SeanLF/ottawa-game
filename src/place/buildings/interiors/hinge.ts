import * as THREE from "three";
import { outlineOf } from "../../../base/contracts/arch.ts";
import type { Blueprint } from "./blueprint.ts";
import { finish, hinged, leafOf, pullOf } from "./door-leaf.ts";
import sizes from "./doors.json" with { type: "json" };
import { frontOf, openOf, spotOf } from "./doorway-lanes.ts";
import type { Door, Segment } from "./plan.ts";
import { Shell, type Tint } from "./triangle-buffer.ts";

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
  else {
    const s = new Shell(),
      pane = new Shell(),
      { stile, foot, rail, thick, pull, brass } = sizes.glass,
      [from, to, low, top, deep] = pull;
    for (const [a, b, low, top] of [
      [0, stile, 0, high],
      [long - stile, long, 0, high],
      [stile, long - stile, 0, foot],
      [stile, long - stile, high - rail, high],
    ])
      s.box(line(a, b), low, top, thick, body);
    s.box(line(long - from, long - to), low, top, deep, brass as Tint);
    pane.wall(line(stile, long - stile), foot, high - rail, [1, 1, 1], false);
    const m = s.mesh(wood);
    m.castShadow = true;
    hinge.add(m, pane.mesh(glass, 3));
  }
  for (const child of hinge.children) child.position.z = sizes.leaf.inset;
  hinge.rotation.y = Math.atan2(-door.out[0], door.out[1]);
  hinge.position.set(x, door.street, -y);
  return hinge;
};

export const jambsOf = (door: Door, high: number, frame: NonNullable<Blueprint["door"]["case"]>) => {
  const open = openOf(door),
    c = new THREE.Color(frame.tone),
    tint: Tint = [c.r, c.g, c.b],
    s = new Shell(),
    mid = frontOf(door) + sizes.frameOut - frame.deep / 2,
    line = (a: number, b: number): Segment => [...spotOf(door, a, mid), ...spotOf(door, b, mid)],
    z = door.street - 0.3,
    top = door.street + high;
  for (const e of [-1, 1]) s.box(line(e * open, e * (open + frame.wide)), z, top + frame.high, frame.deep, tint);
  s.box(line(-open, open), top, top + frame.high, frame.deep, tint);
  s.box(
    line(-open - frame.wide - 0.1, open + frame.wide + 0.1),
    top + frame.high,
    top + frame.high + 0.14,
    frame.deep + 0.2,
    tint,
  );
  return s;
};
