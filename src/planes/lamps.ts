import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  Fn,
  max,
  mix,
  positionGeometry,
  screenSize,
  smoothstep,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import rules from "./lamps.json" with { type: "json" };

export interface Lamps {
  spots: number[];
  glow: number[];
  aims: number[];
}
const { stake, light } = rules;
const halos = ({ spots, glow, aims }: Lamps): THREE.Mesh => {
  const shape = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(2, 2),
    spot = attribute<"vec3">("spot", "vec3").add(vec3(0, light.centre, 0)),
    aim = attribute<"vec2">("aim", "vec2"),
    seen = cameraViewMatrix.mul(vec4(spot, 1)),
    far = seen.xyz.length(),
    metre = screenSize.y
      .mul(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y)
      .mul(0.5)
      .div(far),
    wide = max(metre.mul(light.halo), float(light.quad)).min(screenSize.y.mul(light.most)),
    share = varying(max(metre.mul(light.core), float(light.least)).div(wide).min(1)),
    faces = aim
      .dot(aim)
      .lessThan(0.5)
      .select(float(1), smoothstep(0, 0.15, aim.dot(cameraPosition.xz.sub(spot.xz).normalize()))),
    tint = varying(attribute<"vec3">("glow", "vec3").mul(now.night).mul(far.div(-9000).exp()).mul(faces)),
    out = varying(positionGeometry.xy).length(),
    made = new THREE.MeshBasicNodeMaterial({
      name: "runway lamps",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  made.vertexNode = Fn(() => {
    const view = seen.toVar();
    view.xyz.mulAssign(float(light.nearer).div(far).oneMinus().max(0.5));
    view.y.addAssign(far.mul(light.lift));
    const at = cameraProjectionMatrix.mul(view).toVar();
    at.xy.addAssign(positionGeometry.xy.mul(wide).div(screenSize).mul(at.w));
    return at;
  })() as unknown as Node<"vec4">;
  const core = smoothstep(share.mul(0.5), share.mul(1.25), out).oneMinus(),
    halo = out.oneMinus().max(0).pow(3).mul(light.faint);
  made.colorNode = tint.mul(core.add(halo)).mul(light.gain);
  shape.index = sheet.index;
  shape.setAttribute("position", sheet.attributes.position);
  shape.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
  shape.setAttribute("glow", new THREE.InstancedBufferAttribute(new Float32Array(glow), 3));
  shape.setAttribute("aim", new THREE.InstancedBufferAttribute(new Float32Array(aims), 2));
  shape.instanceCount = spots.length / 3;
  return Object.assign(new THREE.Mesh(shape, made), { name: "runway lamps", frustumCulled: false, renderOrder: 13 });
};
const painted = (shape: THREE.BufferGeometry, glass: number): THREE.BufferGeometry =>
  shape.setAttribute(
    "glass",
    new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count).fill(glass), 1),
  );
const fixtureShape = (): THREE.BufferGeometry =>
  mergeGeometries([
    painted(
      new THREE.CylinderGeometry(stake.radius, stake.radius, stake.tall, 6, 1, true).translate(0, stake.tall / 2, 0),
      0,
    ),
    painted(new THREE.CylinderGeometry(stake.dome, stake.dome * 1.15, 0.025, 10).translate(0, stake.tall, 0), 0),
    painted(
      new THREE.SphereGeometry(stake.dome * 0.9, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, stake.stretch, 1)
        .translate(0, stake.tall + 0.012, 0),
      1,
    ),
  ]);
const fixtures = ({ spots, glow }: Lamps): THREE.InstancedMesh => {
  const shape = fixtureShape(),
    skin = new THREE.MeshStandardNodeMaterial({ name: "runway lamp stakes" }),
    glass = attribute<"float">("glass", "float"),
    tone = attribute<"vec3">("glow", "vec3"),
    mesh = new THREE.InstancedMesh(shape, skin, spots.length / 3),
    place = new THREE.Matrix4();
  shape.setAttribute("glow", new THREE.InstancedBufferAttribute(new Float32Array(glow), 3));
  skin.colorNode = mix(vec3(0.09, 0.08, 0.05), tone.mul(0.35), glass);
  skin.roughnessNode = mix(float(0.7), float(0.15), glass);
  skin.emissiveNode = tone.mul(glass).mul(now.night).mul(0.9);
  for (let k = 0; k < mesh.count; k += 1)
    mesh.setMatrixAt(k, place.makeTranslation(spots[k * 3], spots[k * 3 + 1], spots[k * 3 + 2]));
  mesh.computeBoundingSphere();
  mesh.name = "runway lamp stakes";
  return mesh;
};
export const lamplight = (scene: THREE.Scene, lamps: Lamps) => {
  const stakes = fixtures(lamps),
    lit = halos(lamps);
  scene.add(stakes, lit);
  return {
    show: (away: number, night: number): void => {
      stakes.visible = away < stake.within;
      lit.visible = night > 0.03 && away < 20000;
    },
  };
};
