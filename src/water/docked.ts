import * as THREE from "three";
import { me } from "../core/core";
import { lay } from "../bridge/decks";
import { past } from "../core/past";
import { box, coat, type Shape, solid, type Tone } from "./boats";
import { type Berth, type Dock, docks, RETURNS } from "./dock.ts";

const PLANK = 0.24,
  THICK = 0.06,
  POST = 5.2,
  SEEN = 900;
const BOARDS: Tone[] = [
    [0.46, 0.33, 0.2],
    [0.42, 0.29, 0.17],
    [0.5, 0.37, 0.23],
    [0.44, 0.32, 0.2],
  ],
  BEAM: Tone = [0.24, 0.16, 0.1],
  FLOAT: Tone = [0.09, 0.13, 0.16],
  CAP: Tone = [0.7, 0.2, 0.08];
/** Planks across two beams on floats, and round posts it is held by. */
const built =
  ({ long, wide, z, berths: [first] }: Dock) =>
  (h: Shape): void => {
    const w = wide / 2,
      water = first.at.z - z;
    for (let k = 0, x = 0; x < long - 0.01; k += 1, x += PLANK)
      box(
        h,
        [x + 0.008, -w, -THICK],
        [Math.min(long, x + PLANK - 0.008), w, 0],
        BOARDS[(k * 7 + (k >> 2)) % BOARDS.length],
      );
    for (const s of [-1, 1])
      box(h, [0.05, s * (w - 0.06) - 0.05, -0.24], [long - 0.05, s * (w - 0.06) + 0.05, -THICK], BEAM);
    for (let x = 1.2; x < long - 1; x += 2.6) box(h, [x, -w + 0.2, water - 0.25], [x + 1.4, w - 0.2, -0.16], FLOAT);
    for (let x = 2.4; x < long; x += POST)
      for (const s of [-1, 1]) {
        box(h, [x - 0.09, s * (w - 0.1) - 0.09, water - 1.4], [x + 0.09, s * (w - 0.1) + 0.09, 0.62], BEAM);
        box(h, [x - 0.11, s * (w - 0.1) - 0.11, 0.62], [x + 0.11, s * (w - 0.1) + 0.11, 0.7], CAP);
      }
  };
/** Lays the docks out and says which boats lie at them now. `open`: it is the season of the boats. */
export const docked = (scene: THREE.Scene, open: () => boolean) => {
  const stands = (x?: number, y?: number): boolean => open() && !past(x, y),
    gone = new Set<Berth>();
  const parts = docks.map((dock) => {
    const { x, y, z, dx, dy, face, long, wide } = dock,
      w = wide / 2,
      mesh = new THREE.Mesh(solid(built(dock)), coat),
      at = (u: number, v: number): [number, number, number, number] => [x + dx * u - dy * v, y + dy * u + dx * v, z, 0];
    mesh.position.set(x, z, -y);
    mesh.rotation.y = face;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.name = `dock ${dock.name}`;
    scene.add(mesh);
    lay({
      name: "",
      dry: 1,
      rings: [[at(0, -w), at(long, -w), at(long, w), at(0, w)]],
      grid: { x: 0, y: 0, n: 2, z: [0, 0, 0, 0] },
      v: [],
      t: [],
      roads: [],
      truss: [],
      when: () => stands(x, y),
      top: () => z,
    });
    return { dock, mesh };
  });
  return {
    stands,
    /** Once a frame: far docks are not drawn, and what he took is back when he has been away. */
    step: (): void => {
      for (const { dock, mesh } of parts) {
        const far = Math.hypot(dock.x - me.x, dock.y - me.y);
        mesh.visible = stands(dock.x, dock.y) && far < SEEN;
        if (far > RETURNS + dock.long) for (const b of dock.berths) gone.delete(b);
      }
    },
    boats: function* (far: number): Generator<Berth> {
      for (const { dock } of parts)
        if (stands(dock.x, dock.y) && Math.hypot(dock.x - me.x, dock.y - me.y) < far + dock.long)
          for (const b of dock.berths) if (!gone.has(b)) yield b;
    },
    leaves: (b: Berth): void => {
      gone.add(b);
    },
  };
};
