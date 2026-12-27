import * as THREE from "three";
import { me } from "../core/core";
import { heightOf, placed, type Stage } from "./blueprint";
import type { Laid } from "./fittings";
import { Mason } from "./mason";
import type { Point } from "./plan";
import rules from "./revolve.json";
import { coasts, pushed, type Turning } from "./revolve";
import type { Tint } from "./shell";

const HIGH = 2.35,
  RIM = 0.1,
  PANES = 5,
  NEAR = 1,
  LEAP = 1.2,
  WOOD: Tint = [0.9, 0.9, 0.9],
  CLEAR: Tint = [1, 1, 1];
/** Four wings on a post, round a middle at 0, 0. */
const wings = (wood: Mason, glass: Mason, r: number): void => {
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + (k * Math.PI) / 2,
      at = (far: number): Point => [far * Math.cos(a), far * Math.sin(a)],
      line = [...at(0.04), ...at(r - RIM)] as [number, number, number, number];
    for (const [low, top, thick] of [
      [0.04, 0.34, 0.05],
      [1.02, 1.08, 0.07],
      [HIGH - 0.12, HIGH, 0.05],
    ])
      wood.box(line, low, top, thick, WOOD);
    wood.block(at(r - RIM), a, [-0.06, 0.03], [-0.03, 0.03], [0.04, HIGH], WOOD);
    glass.wall(line, 0.34, HIGH - 0.12, CLEAR, false);
  }
};
/** The panes of its case, between the two openings. */
const panes = (glass: Mason, r: number): void => {
  const wide = Math.PI - 2 * rules.open;
  for (const side of [1, -1])
    for (let k = 0; k < PANES; k += 1) {
      const [a, b] = [k, k + 1].map((n) => (side * Math.PI) / 2 + (n / PANES - 0.5) * wide);
      glass.wall([r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b)], 0.42, HIGH - 0.1, CLEAR, false);
    }
};
/** The doors of a hall that turn. He pushes them as he walks; nobody else does. */
export const revolving = (h: Stage, things: readonly Laid[], wood: THREE.Material) => {
  const { page, turn } = placed(h),
    all = things
      .filter((t) => t.kind === "revolving")
      .map((t) => {
        const [x, y] = page(t.at as Point),
          way = turn((t.turn * 180) / Math.PI);
        return {
          x,
          y,
          z: h.street + heightOf(h, t.level),
          r: t.wide / 2,
          way,
          c: Math.cos(way),
          s: Math.sin(way),
          door: { angle: 0, pace: 0 } as Turning,
          went: false,
        };
      });
  if (!all.length) return null;
  const group = new THREE.Group(),
    clear = new THREE.MeshStandardMaterial({
      color: 0xdfeaea,
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  const { r } = all[0],
    frame = new Mason(),
    leaf = new Mason(),
    round = new Mason();
  wings(frame, leaf, r);
  panes(round, r);
  const turns = [
      new THREE.InstancedMesh(frame.mesh(wood).geometry, wood, all.length),
      new THREE.InstancedMesh(leaf.mesh(clear).geometry, clear, all.length),
    ],
    still = new THREE.InstancedMesh(round.mesh(clear).geometry, clear, all.length),
    at = new THREE.Matrix4();
  for (const m of [...turns, still]) {
    m.frustumCulled = false;
    group.add(m);
  }
  const sets = (m: THREE.InstancedMesh, k: number, angle: number): void => {
    const { x, y, z, way, r: own } = all[k],
      wide = own / r;
    m.setMatrixAt(
      k,
      at
        .makeRotationY(way + angle)
        .scale(new THREE.Vector3(wide, 1, wide))
        .setPosition(x, z, -y),
    );
    m.instanceMatrix.needsUpdate = true;
  };
  all.forEach((_, k) => {
    for (const m of [...turns, still]) sets(m, k, 0);
  });
  let last: Point | null = null,
    tick = 0;
  /** Where he is after a step to `to`, because the door leads him. */
  const led = (to: Point, dt: number, z: number): Point => {
    if (!last || Math.hypot(to[0] - last[0], to[1] - last[1]) > LEAP) return to;
    const from = last;
    let at = to;
    for (const d of all) {
      if (Math.abs(d.z - z) > NEAR || Math.hypot(at[0] - d.x, at[1] - d.y) > d.r + 2) continue;
      const own = ([x, y]: Point): Point => [(x - d.x) * d.c + (y - d.y) * d.s, (y - d.y) * d.c - (x - d.x) * d.s],
        one = pushed(d.door, d.r, own(from), own(at), dt),
        [a, b] = one.at;
      d.door = one.door;
      d.went = true;
      at = [d.x + a * d.c - b * d.s, d.y + a * d.s + b * d.c];
    }
    return at;
  };
  return {
    group,
    /** Leads him in a room, after he took his step. */
    carry: (dt: number, z: number): void => {
      [me.x, me.y] = led([me.x, me.y], dt, z);
    },
    /** The same on the way through the wall to the street, where the way itself holds him. */
    leads: ([x, y]: Point, z: number): Point => led([x, y], tick, z),
    step: (dt: number): void => {
      tick = dt;
      last = [me.x, me.y];
      all.forEach((d, k) => {
        const was = d.went ? NaN : d.door.angle;
        if (!d.went) d.door = coasts(d.door, dt);
        d.went = false;
        if (d.door.angle !== was) for (const m of turns) sets(m, k, d.door.angle);
      });
    },
    drop: (): void => {
      for (const m of [...turns, still]) {
        m.geometry.dispose();
        m.dispose();
      }
      clear.dispose();
    },
  };
};
