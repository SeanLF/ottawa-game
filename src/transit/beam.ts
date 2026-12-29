import * as THREE from "three";
import { lampColour } from "../traffic/headlights.ts";

export interface BeamAt {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  rise: number;
}

const ahead = new THREE.Vector3(),
  left = new THREE.Vector3(),
  up = new THREE.Vector3(),
  place = new THREE.Matrix4();

export const addBeam = (
  beam: THREE.InstancedMesh,
  tint: THREE.Color,
  at: BeamAt,
  seed: number,
  model: string,
): void => {
  if (beam.count >= beam.instanceMatrix.count) return;
  ahead.set(at.dx, at.rise, -at.dy).normalize();
  left.set(-at.dy, 0, -at.dx);
  up.crossVectors(ahead, left).normalize();
  beam.setMatrixAt(
    beam.count,
    place
      .makeBasis(left.multiplyScalar(6.5), up, ahead.multiplyScalar(20))
      .setPosition(at.x + at.dx * 12.4, at.z + at.rise * 12.4 + 0.12, -(at.y + at.dy * 12.4)),
  );
  beam.setColorAt(beam.count, tint.set(lampColour({ model, lamp: "cars", own: Math.floor(seed * 4096) })));
  beam.count += 1;
};
