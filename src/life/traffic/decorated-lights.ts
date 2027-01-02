import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { patchOf } from "../../base/drawing/shader-nodes/ground-decal.ts";
import car from "../people/decorated-car.json" with { type: "json" };
import { mirrored, type Row } from "../people/decorated-rows.ts";

const THICK = 0.012,
  NIGHT = 0.05,
  POOL = [4.4, 7] as const;
const lines = (): THREE.BufferGeometry => {
  const all: THREE.BufferGeometry[] = [],
    Z = new THREE.Vector3(0, 0, 1);
  for (const row of mirrored(car.rows as Row[]).filter((r) => r.kind === "glow")) {
    const path = row.path!.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
      thick = (row.r ?? THICK) * 2.4,
      tone = new THREE.Color(row.colour);
    for (let k = 1; k < path.length; k += 1) {
      const way = path[k].clone().sub(path[k - 1]),
        g = new THREE.BoxGeometry(thick, thick, way.length()),
        mid = path[k - 1].clone().addScaledVector(way, 0.5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, way.normalize())).translate(mid.x, mid.y, mid.z);
      const n = g.getAttribute("position").count;
      g.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [tone.r, tone.g, tone.b]).flat(), 3),
      );
      all.push(g);
    }
  }
  return mergeGeometries(all);
};
export const decoratedGlow = (scene: THREE.Scene) => {
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    pool = patchOf("car-glow", {}),
    bars = new THREE.Mesh(lines(), lit),
    under = new THREE.Mesh(new THREE.PlaneGeometry(...POOL).rotateX(-Math.PI / 2), pool.material);
  under.renderOrder = pool.renderOrder;
  under.position.y = 0.05;
  const own = new THREE.Group().add(bars, under);
  own.matrixAutoUpdate = false;
  own.visible = false;
  scene.add(own);
  return {
    begin: (): void => {
      own.visible = false;
    },
    put: (place: THREE.Matrix4): void => {
      lit.opacity = now.night.value;
      own.visible = now.night.value > NIGHT;
      own.matrix.copy(place);
      own.matrixWorldNeedsUpdate = true;
    },
  };
};
