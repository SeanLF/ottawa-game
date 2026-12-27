import * as THREE from "three";
import { see } from "../chrome/view";
import { me } from "../core/core";
import { happen } from "../core/happens.ts";
import { offered } from "../seats/places.ts";
import { world } from "../core/world";
import { asking } from "./asks";
import { gateOf, heightOf, placed, type Stage } from "./blueprint";
import { Mason } from "./mason";
import type { Segment } from "./plan";
import { barred, height, rests, step as next } from "./ride";
import { faceOf, LEAF, leafUp, PROUD } from "./shaft";

/** Metres from its doors at which they open for him, and how far he must be from them in the car. */
const NEAR = 3.2,
  CLEAR = 0.34,
  BEHIND = 0.012 + LEAF / 2,
  OVERLAP = 0.03,
  SCREEN = [256, 96] as const,
  SHOWN = 0.46,
  OVER = 0.26,
  /** The part of an edge that says how high it is. */ TALL = 5,
  EACH = 8;
/** The elevator of a hall. He goes in, presses the usual button, and its doors open again on the other floor. `edges` are the walls of the hall as they stop him: the doors are two of them. */
export const elevator = (h: Stage, edges: Float32Array, wood: THREE.Material, stand: (floor: number) => void) => {
  const { lift } = h;
  if (!lift) return null;
  const { page, own, turn } = placed(h),
    stops = lift.stops,
    floors = stops.map((s) => h.street + heightOf(h, s.level)),
    heights = stops.map((s) => s.shows) as [number, number],
    group = new THREE.Group(),
    [ox, oy] = page([0, 0]);
  const { half: gap, high } = lift.door,
    long = gap + OVERLAP,
    one = new Mason(),
    faces = stops.map((s) => {
      const f = faceOf(h, s.level);
      if (!f) throw new Error("no doorway for the elevator");
      return f;
    });
  leafUp(one, long, high + OVERLAP);
  const leaves = new THREE.InstancedMesh(one.mesh(wood).geometry, wood, 8),
    at = new THREE.Matrix4();
  const paper = document.createElement("canvas"),
    pen = paper.getContext("2d"),
    map = new THREE.CanvasTexture(paper),
    screens = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(SHOWN, (SHOWN * SCREEN[1]) / SCREEN[0]),
      new THREE.MeshBasicMaterial({ map }),
      4,
    );
  Object.assign(paper, { width: SCREEN[0], height: SCREEN[1] });
  map.colorSpace = THREE.SRGBColorSpace;
  for (const m of [leaves, screens]) m.frustumCulled = false;
  group.add(leaves, screens);
  group.position.set(ox, h.street, -oy);
  group.rotation.y = turn(0);
  const planes = stops.flatMap((s, k) => [
    { x: s.at[0] + lift.half + BEHIND, k },
    { x: faces[k].x - BEHIND, k },
  ]);
  planes.forEach(({ x, k }, n) => {
    const inn = n % 2 === 0;
    screens.setMatrixAt(
      n,
      at
        .makeRotationY(inn ? -Math.PI / 2 : Math.PI / 2)
        .setPosition(
          inn ? x - BEHIND - 0.012 : faces[k].x + PROUD,
          floors[k] - h.street + high + (inn ? 0.2 : OVER),
          -stops[k].at[1],
        ),
    );
  });
  /** The wall of a door in the list of edges, and how high it is while it is shut. */
  const gates = stops.map((s, k) => {
    const [ax, ay, bx, by] = gateOf(lift, k as 0 | 1),
      line: Segment = [...page([ax, ay]), ...page([bx, by])];
    for (let e = 0; e < edges.length; e += EACH)
      if (line.every((v, n) => Math.abs(edges[e + n] - v) < 0.01) && Math.abs(edges[e + 6] - floors[k]) < 0.01)
        return { at: e + TALL, tall: edges[e + TALL] };
    throw new Error(`the elevator has no door on ${s.level}`);
  });
  let ride = rests(0),
    wide = -1,
    written = "",
    wants = false;
  const offer = asking(() => {
    wants = true;
  });
  const show = (): void => {
    if (ride.open !== wide) {
      wide = ride.open;
      const slide = ride.open * ride.open * (3 - 2 * ride.open) * (gap - 0.02);
      planes.forEach(({ x, k }, n) => {
        for (const e of [-1, 1])
          leaves.setMatrixAt(
            n * 2 + (e > 0 ? 1 : 0),
            at.makeTranslation(
              x,
              floors[k] - h.street,
              -(stops[k].at[1] + e * (long / 2 + 0.002 + (k === ride.stop ? slide : 0))),
            ),
          );
      });
      leaves.instanceMatrix.needsUpdate = true;
    }
    const goes = ride.act === "goes" ? (ride.stop > ride.from ? " \u25b2" : " \u25bc") : "",
      text = `${Math.round(height(ride, heights))} m${goes}`;
    if (text === written || !pen) return;
    written = text;
    pen.fillStyle = "#17130f";
    pen.fillRect(0, 0, ...SCREEN);
    pen.fillStyle = "#ffd9a0";
    pen.font = "600 58px system-ui, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(text, SCREEN[0] / 2, SCREEN[1] / 2 + 3);
    map.needsUpdate = true;
  };
  const may = (): boolean => {
    const { game, camera, ride: on } = world.get();
    return see("ready") && game === "none" && camera !== "photo" && on === "walk" && !offered.seated;
  };
  const place = (z: number): { k: 0 | 1; near: boolean; within: boolean } => {
    const k = Math.abs(z - floors[0]) < Math.abs(z - floors[1]) ? 0 : 1,
      [x, y] = own(me.x, me.y),
      [cx, cy] = stops[k].at,
      ahead = x - cx,
      side = Math.abs(y - cy);
    const before = x - faces[k].x,
      car = Math.abs(ahead) <= lift.half && side <= lift.half;
    return {
      k,
      near: car || (ahead > 0 && before <= 0 && side < gap) || (before > 0 && Math.hypot(before, side) < NEAR),
      within: Math.abs(ahead) < lift.half && ahead < lift.half - CLEAR && side < lift.half,
    };
  };
  show();
  return {
    group,
    step: (dt: number, z: number, inn: boolean): void => {
      const { k, near, within } = place(z),
        here = inn && k === ride.stop;
      if (inn && ride.act === "waits" && k !== ride.stop) ride = rests(k);
      const { ride: now, moves } = next(ride, dt, { near: here && near, within: here && within, asked: wants });
      wants = false;
      if (moves) {
        const [x, y] = own(me.x, me.y),
          [ax, ay] = stops[ride.stop].at,
          [bx, by] = stops[now.stop].at;
        [me.x, me.y] = page([x - ax + bx, y - ay + by]);
        me.indoors = stops[now.stop].level;
        stand(floors[now.stop]);
      }
      if (ride.act === "goes" && now.act === "waits" && now.stop === 1) happen("high", "tower", heights[1]);
      ride = now;
      for (const [n, g] of gates.entries()) edges[g.at] = n === ride.stop && !barred(ride) ? 0 : g.tall;
      show();
      const ready = here && within && ride.act === "waits" && ride.open === 1 && may();
      offer.step(dt, ready ? stops[ride.stop].says : null);
    },
    drop: (): void => {
      offer.drop();
      for (const m of [leaves, screens]) {
        m.geometry.dispose();
        m.dispose();
      }
      map.dispose();
      (screens.material as THREE.Material).dispose();
    },
  };
};
