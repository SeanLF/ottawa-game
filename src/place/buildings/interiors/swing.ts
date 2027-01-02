import * as THREE from "three";
import { uni } from "../../../base/core/runtime-globals.ts";
import { type Blueprint, placed } from "./blueprint.ts";
import type { Leaves } from "./door-view.ts";
import sizes from "./doors.json" with { type: "json" };
import { frontOf, type Lanes, openOf, outOf, spotOf } from "./doorway-lanes.ts";
import { hingeOf, jambsOf, turnOf } from "./hinge.ts";
import type { Door, Segment } from "./plan.ts";
import type { Opening } from "./portal.ts";
import { plates } from "./signs.ts";
import { Shell, type Tint } from "./triangle-buffer.ts";

const WOOD: Tint = [0.2, 0.09, 0.033],
  PEOPLE = 1.8,
  MORE = 3;
interface Doorway extends Pick<Blueprint, "approach" | "at" | "facing" | "street"> {
  gates?: readonly Pick<Blueprint["gates"][number], "leaves">[];
  door: Pick<Blueprint["door"], "case" | "leaves">;
  tall?: number;
  tint?: Tint;
  sheet?: number;
  wake?: number;
  glass?: readonly Opening[];
}
const casing = (
  own: THREE.Group,
  door: Door,
  high: number,
  frame: NonNullable<Blueprint["door"]["case"]>,
  nth: number,
) => {
  const s = jambsOf(door, high, frame),
    top = door.street + high,
    open = openOf(door);
  const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.castShadow = true;
  own.add(m);
  const name =
    !nth &&
    frame.name &&
    plates([
      {
        ...frame.name,
        at: [...spotOf(door, 0, frontOf(door) + 0.1), top + frame.high / 2],
        turn: (Math.atan2(door.out[1], door.out[0]) * 180) / Math.PI,
        tip: 0,
        wide: Math.min(4 * (frame.high - 0.3), 2 * open),
      },
    ]);
  if (name) own.add(name);
};
const surrounds = (site: Doorway, steady: Shell, own: THREE.Group) => {
  const { approach, glass: panes = [] } = site;
  for (const {
    at: [x, y],
    out: [u, v],
    half,
    low,
    high,
  } of panes)
    steady.wall(
      [x + v * half + u * 0.02, y - u * half + v * 0.02, x - v * half + u * 0.02, y + u * half + v * 0.02],
      low,
      high,
      [1, 1, 1],
      false,
    );
  if (approach?.steps.length) {
    const { page } = placed(site),
      s = new Shell(),
      c = new THREE.Color(approach.tone),
      tint: Tint = [c.r, c.g, c.b];
    for (const {
      box: [x0, y0, x1, y1],
      from,
      high,
    } of approach.steps)
      s.box(
        [...page([(x0 + x1) / 2, y0]), ...page([(x0 + x1) / 2, y1])],
        site.street + from,
        site.street + from + high,
        x1 - x0,
        tint,
      );
    const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    m.castShadow = m.receiveShadow = true;
    own.add(m);
  }
};
const hang = (
  site: Doorway,
  gates: Lanes,
  own: THREE.Group,
  street: THREE.Group,
  panels: { bright: Shell; steady: Shell },
) => {
  const {
      door: { case: frame, leaves: first },
      gates: others = [],
      tall,
      tint: body = WOOD,
      sheet,
    } = site,
    { bright, steady } = panels,
    wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
    glass = new THREE.MeshStandardMaterial({
      color: 0xdfeaea,
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  const kinds = [first, ...others.map((g) => g.leaves ?? first)],
    back = new Map<object, THREE.Object3D>();
  const all = gates.all.map((l, nth) => {
    const { door } = l,
      high = tall ?? l.high,
      open = openOf(door),
      made = kinds[nth] ?? first,
      round = made === "revolving",
      solid = made === "bronze" || made === "wood";
    (solid ? bright : steady).wall(
      [
        ...spotOf(door, -(sheet ?? open), frontOf(door) + 0.02),
        ...spotOf(door, sheet ?? open, frontOf(door) + 0.02),
      ] as Segment,
      door.street,
      door.street + l.high,
      [1, 1, 1],
      false,
    );
    const within = new THREE.Group();
    if (solid) {
      back.set(l, within);
      street.add(within);
    }
    const leaves = [-1, 1].map((side) => {
      const hinge = hingeOf(door, high, made, side, { body, wood, glass });
      own.add(hinge);
      if (solid) within.add(hinge.clone());
      return { hinge, side };
    });
    if (frame) casing(own, door, high, frame, nth);
    return { lane: l, leaves, solid, round, shut: leaves[0].hinge.rotation.y, wide: -1 };
  });
  return { all, back };
};
export const swings =
  (outdoors: THREE.Scene, hall: THREE.Object3D, site: Doorway) =>
  (gates: Lanes): Leaves => {
    const { tall, wake = sizes.wake } = site,
      own = new THREE.Group(),
      street = new THREE.Group(),
      day = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      bright = new Shell(),
      steady = new Shell();
    const lamps = gates.all.map(({ door, high }) => {
      const lamp = new THREE.PointLight(sizes.lamp.colour, 0, sizes.lamp.reach, 2),
        [x, y] = spotOf(door, 0, frontOf(door) + sizes.lamp.out);
      lamp.position.set(x, door.street + (tall ?? high) + sizes.lamp.over, -y);
      own.add(lamp);
      return lamp;
    });
    const { all, back } = hang(site, gates, own, street, { bright, steady });
    surrounds(site, steady, own);
    outdoors.add(own);
    const daylight = bright.mesh(day);
    street.add(daylight, steady.mesh(day));
    hall.add(street);
    return {
      day,
      street,
      own,
      offset: -sizes.leaf.behind,
      closed: (l) => {
        const one = all.find((a) => a.lane === l);
        return !one || (one.solid && one.wide <= 0);
      },
      sees: (open) => {
        for (const { lane, leaves, round } of all)
          if (round) for (const { hinge } of leaves) hinge.visible = !open.has(lane);
      },
      step: (dt, who, x, y, pace, may) => {
        const night = uni.uNight.value,
          close = Math.hypot(x - gates.all[0].door.at[0], y - gates.all[0].door.at[1]) < sizes.lamp.far;
        for (const lamp of lamps) {
          lamp.visible = close && night > 0.02;
          lamp.intensity = sizes.lamp.power * night;
        }
        for (const one of all) {
          if (one.round) continue;
          const { door } = one.lane,
            near = (px: number, py: number, room: number): boolean =>
              Math.abs(outOf(door, px, py) - frontOf(door)) < room &&
              Math.hypot(px - door.at[0], py - door.at[1]) < room + 1;
          let goal = near(x, y, Math.max(wake, pace * 1.1)) ? 1 : 0;
          if (!goal && Math.hypot(x - door.at[0], y - door.at[1]) < 60)
            for (const list of who) for (const p of list) if (near(p.x, p.y, PEOPLE)) goal = 1;
          if (!may(one.lane)) goal = 0;
          const was = Math.max(0, one.wide),
            next = Math.max(
              0,
              Math.min(1, was + Math.sign(goal - was) * Math.min(Math.abs(goal - was), dt / sizes.slide)),
            );
          if (next === one.wide) continue;
          one.wide = next;
          const same = back.get(one.lane);
          if (same) {
            same.visible = next === 0;
            daylight.visible = next > 0;
          }
          const ease = 1 - (1 - next) ** MORE;
          for (const { hinge, side } of one.leaves) hinge.rotation.y = one.shut + turnOf(side, ease);
        }
      },
    };
  };
