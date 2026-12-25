import * as THREE from "three";
import { lifts, me } from "../core";
import type { Riding } from "../player/cycle";
import { rows, type Vehicle } from "../player/move.ts";
import { drawers } from "../rides";

/** One solid piece of a ride as its drawer builds it, without the rider, for the garage of the street. */
interface Piece { glows: boolean; clear: boolean; matrix: number[]; at: number[]; up: number[]; tone: number[]; index: number[] }
const round = (all: ArrayLike<number>, digits: number): number[] => Array.from(all, (v) => +v.toFixed(digits));
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
const pose: Riding = { x: 0, y: 0, z: 0, face: 0, lean: 0, ahead: 0, down: 0, jolt: 0, nod: 0, beat: 0, stop: 1, on: null, bend: 0, line: 0, under: () => 0 };
const pieces = (all: THREE.Object3D): Piece[] => {
  const out: Piece[] = [], at = new THREE.Matrix4();
  all.updateMatrixWorld(true);
  all.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !shown(o) || o.material instanceof THREE.ShadowMaterial || o.geometry.getAttribute("joints")) return;
    const g: THREE.BufferGeometry = o.geometry, own = g.getAttribute("color"), spots = g.getAttribute("position"), { color, vertexColors, transparent } = o.material as THREE.MeshStandardMaterial, base = [color.r, color.g, color.b];
    const tone = Array.from({ length: spots.count * 3 }, (_, k) => (vertexColors && own ? own.getComponent(Math.floor(k / 3), k % 3) : 1) * base[k % 3]), index = g.index ? Array.from(g.index.array) : Array.from({ length: spots.count }, (_, k) => k);
    for (let k = 0; k < (o instanceof THREE.InstancedMesh ? o.count : 1); k += 1) {
      const world = o.matrixWorld.clone();
      if (o instanceof THREE.InstancedMesh) { o.getMatrixAt(k, at); world.multiply(at); }
      out.push({ glows: o.material instanceof THREE.MeshBasicMaterial, clear: transparent, matrix: world.toArray(), at: round(spots.array, 5), up: round(g.getAttribute("normal").array, 4), tone: round(tone, 4), index });
    }
  });
  return out;
};
const capture = async (ride: Vehicle, dream: boolean): Promise<Piece[]> => {
  const row = rows[ride], stage = new THREE.Scene();
  if (row.kind !== "wheels") throw new Error(`${ride} is nothing to ride on`);
  me.dream = dream ? 1 : 0;
  const draw = await drawers[row.draw](stage, row);
  for (let k = 0; k < 60; k += 1) draw(0.05, pose);
  return pieces(stage);
};
lifts(new THREE.WebGLRenderer());
Object.assign(window, { capture });
