import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { attribute, positionGeometry, step, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import {
  BODY_SPECS,
  buildCarGeometry,
  buildLightbarGeometry,
  buildSteerableWheelGeo,
  CAR_PARTS,
  createCarWheelMaterial,
  createLoftedCarMaterial,
  withCarSeed,
} from "../../../vendor/slop-newyork/cars.js";
import { cityUniforms } from "../../../vendor/slop-newyork/tsl-materials.js";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { reflecting } from "../../place/rendering/mirror.ts";
import { seatedBody } from "../people/riding.ts";
import { cabin } from "./car-interior.ts";
import { fineBrake, fineLamps, finePaint, fineSlot } from "./detailed-car-rules.ts";
import kinds from "./detailed-cars.json" with { type: "json" };
import finish from "./fine-paint.json" with { type: "json" };
import type { Yard } from "./vehicle-renderer.ts";

type Beacons = readonly [number, number, number][];
const specs = new Map(Object.entries(BODY_SPECS));
const names = new Map<string, { spec: string; scale?: number[]; rails?: boolean; beacons?: number[][] }>(
  Object.entries(kinds),
);
const wheelsPerCar = 4;
type Spec = (typeof BODY_SPECS)[keyof typeof BODY_SPECS];

const buffer = (size: number, width: number) =>
  new THREE.InstancedBufferAttribute(new Float32Array(size * width), width);

const mesh = (
  scene: THREE.Scene,
  geo: THREE.BufferGeometry,
  material: THREE.MeshStandardNodeMaterial,
  size: number,
) => {
  material.setupEnvironment = reflecting;
  const draw = moves(new THREE.InstancedMesh(geo, material, size));
  draw.count = 0;
  draw.visible = false;
  draw.frustumCulled = false;
  draw.receiveShadow = true;
  scene.add(draw);
  return draw;
};

type Coat = NonNullable<Parameters<typeof createLoftedCarMaterial>[2]>;
interface Police {
  beacons: Beacons;
  coat: Coat;
}
export type Wears = (code: Node<"float">, ...coat: Parameters<Coat>) => ReturnType<Coat>;
const coatOf =
  (wears: Wears): Coat =>
  (...coat) => {
    const code = attribute<"vec3">("paintColor", "vec3")
      .sqrt()
      .mul(255)
      .round()
      .dot(vec3(65536, 256, 1));
    return wears(code, ...coat);
  };

const bodyMaterial = (spec: Spec, coat?: Coat) => {
  const material = createLoftedCarMaterial(spec, null, coat, true).clone(),
    emissive = material.emissiveNode as Node<"vec3">,
    lamps = attribute<"vec4">("fineLamps", "vec4"),
    right = step(0, positionGeometry.x),
    front = step(0, positionGeometry.z),
    head = right.mix(lamps.x, lamps.y),
    tail = right.mix(lamps.z, lamps.w),
    sign = step(attribute<"float">("partId", "float").sub(CAR_PARTS.SIGN).abs(), 0.25);
  material.aoNode = (material.aoNode as Node<"float">).pow(finish.occlusionPower);
  material.emissiveNode = emissive.mul(front.mix(tail, head).max(sign));
  return material;
};

const make = (scene: THREE.Scene, spec: Spec, scale: THREE.Vector3, size: number, police?: Police) => {
  const shell = buildCarGeometry(spec, false, cabin(spec)),
    { beacons, coat } = police ?? {},
    body = beacons ? mergeGeometries([shell, buildLightbarGeometry(spec)]) : shell,
    paint = buffer(size, 3),
    state = buffer(size, 4),
    lamps = buffer(size, 4),
    clear = buffer(size, 1),
    wheel = buildSteerableWheelGeo(spec, 1);
  body.setAttribute("paintColor", paint);
  body.setAttribute("carState", state);
  body.setAttribute("fineLamps", lamps);
  body.setAttribute("cabClear", clear);
  wheel.setAttribute("wheelStyle", buffer(size * wheelsPerCar, 1));
  return {
    body: mesh(scene, body, bodyMaterial(spec, coat), size),
    wheels: mesh(
      scene,
      wheel,
      createCarWheelMaterial({ instanced: true, wheelRadius: spec.wheelRadius }),
      size * wheelsPerCar,
    ),
    spec,
    beacons,
    scale,
    paint,
    state,
    lamps,
    clear,
    used: 0,
  };
};

type Fleet = ReturnType<typeof make>;

const wheelPoses = () => {
  const rotation = new THREE.Euler(0, 0, 0, "YXZ"),
    local = new THREE.Matrix4(),
    pose = new THREE.Matrix4();
  return (fleet: Fleet, index: number, body: THREE.Matrix4, roll: number, steer: number) => {
    const { spec, wheels } = fleet,
      phase = (roll / (spec.wheelRadius * fleet.scale.z)) % (Math.PI * 2);
    let slot = index * wheelsPerCar;
    for (let axle = 1; axle >= -1; axle -= 2) {
      for (let side = 1; side >= -1; side -= 2) {
        rotation.set(side * phase, (axle > 0 ? steer : 0) + (side < 0 ? Math.PI : 0), 0);
        local.makeRotationFromEuler(rotation).setPosition(side * spec.wheelX, spec.wheelRadius, axle * spec.wheelZ);
        wheels.setMatrixAt(slot++, pose.multiplyMatrices(body, local));
      }
    }
  };
};

const show = (draw: THREE.InstancedMesh, count: number) => {
  draw.count = count;
  draw.visible = count > 0;
  if (count) draw.instanceMatrix.needsUpdate = true;
};

export const fineCars = (scene: THREE.Scene, yard: Yard, wears: Wears) => {
  const { cars, list, shapeAt } = yard,
    size = cars.maxInstanceCount,
    fleets = new Map<number, Fleet>(),
    hidden = new Uint8Array(size),
    cleared = new Set<number>(),
    matrix = new THREE.Matrix4(),
    colour = new THREE.Vector4(),
    wheels = wheelPoses();
  for (let kind = 0; kind < list.length; kind += 1) {
    const id = list[kind].id,
      row = names.get(id);
    if (!row || shapeAt[kind * 2] === shapeAt[kind * 2 + 1]) continue;
    const spec = specs.get(row.spec);
    if (!spec) throw new Error(`Unknown detailed car spec: ${row.spec}`);
    const body = row.rails === undefined ? spec : { ...spec, name: id, rails: row.rails };
    fleets.set(
      shapeAt[kind * 2],
      make(
        scene,
        seatedBody(id, body),
        new THREE.Vector3().fromArray(row.scale ?? [1, 1, 1]),
        size,
        row.beacons && { beacons: row.beacons as unknown as Beacons, coat: coatOf(wears) },
      ),
    );
  }
  const fleetList = Array.from(fleets.values());
  cityUniforms.uInteriorGlow.onRenderUpdate(() => now.night.value * 1.15);
  const restore = () => {
    for (const slot of yard.slots) hidden[slot] = 0;
    for (let slot = 0; slot < size; slot += 1) if (hidden[slot]) cars.setVisibleAt(slot, true);
    hidden.fill(0);
  };
  const collect = () => {
    for (let slot = 0; slot < size; slot += 1) {
      const fleet = fineSlot(
        cars.getVisibleAt(slot),
        cars.getColorAt(slot, colour).x,
        cars.getGeometryIdAt(slot),
        fleets,
      );
      if (!fleet) continue;
      const index = fleet.used++,
        lamps = fineLamps(colour.w);
      cars.getMatrixAt(slot, matrix).scale(fleet.scale);
      fleet.body.setMatrixAt(index, matrix);
      fleet.clear.setX(index, cleared.has(slot) ? 1 : 0);
      fleet.paint.setXYZ(index, finePaint(colour.x, 16), finePaint(colour.x, 8), finePaint(colour.x, 0));
      fleet.state.setXYZW(index, fineBrake(colour.w), 0, 0, withCarSeed(0, slot));
      fleet.lamps.setXYZW(index, lamps & 1, (lamps >> 1) & 1, (lamps >> 2) & 1, (lamps >> 3) & 1);
      wheels(fleet, index, matrix, colour.y, colour.z);
      cars.setVisibleAt(slot, false);
      hidden[slot] = 1;
    }
  };
  const place = () => {
    for (const fleet of fleetList) fleet.used = 0;
    if (cars.visible) collect();
    cleared.clear();
    for (const { body, wheels, paint, state, lamps, clear, used } of fleetList) {
      show(body, used);
      show(wheels, used * wheelsPerCar);
      if (used) paint.needsUpdate = state.needsUpdate = lamps.needsUpdate = clear.needsUpdate = true;
    }
  };
  const beacons = (geometry: number, paint: number): Beacons | undefined =>
    fineSlot(true, paint, geometry, fleets)?.beacons;
  const smooth = (kind: number): boolean => fleets.has(shapeAt[kind * 2]),
    clear = (slot: number): void => {
      cleared.add(slot);
    };
  return { restore, place, beacons, smooth, clear };
};
