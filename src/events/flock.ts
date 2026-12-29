import { glintNode } from "../core/chance.ts";
import * as THREE from "three";
import { NodeMaterial } from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  cameraProjectionMatrix,
  cameraViewMatrix,
  Discard,
  float,
  Fn,
  ivec2,
  instanceIndex,
  int,
  mix,
  positionGeometry,
  smoothstep,
  step,
  texture,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { onChip, uni } from "../core/core";
import { clouds } from "../draw/blocks/masks.ts";
import { roar } from "./roar";
import { FADES, LASTS, placeOf, PLANES } from "./snowbirds";
import { livery, TAIL, tutor } from "./tutor";
import type { Spot } from "./shows";
import { whole } from "./whole";

const PUFF = 0.025,
  STEP = 0.2,
  MANY = Math.round(FADES / PUFF),
  WIDE = Math.ceil(LASTS / STEP) + 1,
  NEAR = 300,
  MOST = 1.9;
const tails = async (): Promise<THREE.DataTexture> => {
  const data = new Float32Array(WIDE * PLANES * 4);
  for (let p = 0; p < PLANES; p += 1) {
    await new Promise((next) => {
      setTimeout(next);
    });
    for (let k = 0; k < WIDE; k += 1) {
      const { at, ahead, smoke } = placeOf(p, k * STEP);
      at.addScaledVector(ahead, -TAIL);
      data.set([at.x, at.z, -at.y, smoke ? 1 : 0], (p * WIDE + k) * 4);
    }
  }
  return Object.assign(new THREE.DataTexture(data, WIDE, PLANES, THREE.RGBAFormat, THREE.FloatType), {
    needsUpdate: true,
  });
};
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const pulledAt = (seen: V3): V3 => seen.mul(float(24000).div(seen.length().max(1e-6)).min(1)) as unknown as V3;
const smokeOf = (where: THREE.DataTexture, show: Node<"float">): NodeMaterial => {
  const id = float(instanceIndex),
    plane = id.div(MANY).floor(),
    k = show.div(PUFF).floor().sub(id.mod(MANY)),
    born = k.mul(PUFF),
    age = show.sub(born),
    at1 = born.div(STEP),
    nearX = at1
      .floor()
      .min(WIDE - 1)
      .max(0),
    nextX = nearX
      .add(1)
      .min(WIDE - 1)
      .max(0),
    planeI = plane.min(PLANES - 1).max(0),
    a = textureLoad(where, ivec2(int(nearX), int(planeI))) as unknown as V4,
    b = textureLoad(where, ivec2(int(nextX), int(planeI))) as unknown as V4,
    left = k
      .mod(2)
      .greaterThan(0.5)
      .select(float(1).sub(smoothstep(4, 7, age)), float(1))
      .mul(
        k
          .mod(4)
          .greaterThan(1.5)
          .select(float(1).sub(smoothstep(14, 20, age)), float(1)),
      ) as F,
    fades = float(1).sub(age.div(FADES)).max(0).pow(1.4) as F,
    thin = left.mul(fades).mul(smoothstep(0, 0.05, age)) as F,
    seed = k.add(plane.mul(531)),
    own = (n: F): F => glintNode(n.mul(91.345)),
    r1 = own(seed),
    r2 = own(seed.add(17)),
    r3 = own(seed.add(41)),
    wide = float(3.6)
      .add(age.max(0).sqrt().mul(3))
      .mul(float(0.8).add(r3.mul(0.5))) as F,
    turn = r1.mul(6.283),
    pos = positionGeometry,
    q = pos.xy.mul(wide),
    at = mix(a.xyz, b.xyz, at1.fract())
      .add(vec3(r1, r2, r3).sub(0.5).mul(age.max(0).sqrt().mul(1.5)))
      .add(vec3(1.6, 0, -0.5).mul(age)) as V3,
    seen = cameraViewMatrix.mul(vec4(at, 1)) as unknown as V4,
    view = pulledAt(seen.xyz.add(vec3(q.x, q.y, 0)) as V3) as V3,
    clip = cameraProjectionMatrix.mul(vec4(view, seen.w)) as unknown as V4,
    c = turn.cos(),
    s = turn.sin(),
    lies = vec2(c.mul(pos.x).sub(s.mul(pos.y)), s.mul(pos.x).add(c.mul(pos.y))) as V2,
    atExpr = vec2(step(0.5, r2), step(0.5, r3)).add(0.5).add(lies).mul(0.5) as V2,
    inExpr = pos.xy.mul(2) as V2,
    valid = born
      .greaterThanEqual(0)
      .and(at1.lessThanEqual(WIDE - 1))
      .and(a.w.greaterThanEqual(0.5))
      .and(thin.greaterThanEqual(0.01)),
    out = valid.select(clip, vec4(2, 2, 2, 1)) as V4,
    vAt = varying(atExpr) as V2,
    vIn = varying(inExpr) as V2,
    vThin = varying(thin) as F,
    cloud = texture(clouds(), vAt).r as F,
    alpha = cloud.mul(vThin).mul(float(1).sub(smoothstep(0.72, 1, vIn.length()))) as F,
    tint = mix(vec3(0.74, 0.77, 0.82), vec3(1), smoothstep(-0.8, 0.6, vIn.y.add(cloud.sub(0.5).mul(0.6)))).mul(
      mix(float(1), float(0.2), now.night),
    ) as V3,
    fragment = Fn(() => {
      Discard(alpha.lessThan(0.004));
      return vec4(tint, alpha);
    })();
  return Object.assign(new NodeMaterial(), {
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexNode: out,
    colorNode: fragment,
  });
};
const trails = (where: THREE.DataTexture) => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry(),
    show = uniform(0);
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position);
  g.instanceCount = MANY * PLANES;
  const mesh = Object.assign(new THREE.Mesh(g, smokeOf(where, show)), {
    frustumCulled: false,
    renderOrder: 9.6,
    visible: false,
    name: "snowbirds smoke",
  });
  return { mesh, show };
};
export const attitude = (ahead: THREE.Vector3, up: THREE.Vector3, into: THREE.Matrix4): THREE.Matrix4 => {
  const x = new THREE.Vector3(ahead.x, ahead.z, -ahead.y),
    y = new THREE.Vector3(up.x, up.z, -up.y);
  return into.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
};
export const flock = async (scene: THREE.Object3D) => {
  const planes = Object.assign(new THREE.InstancedMesh(tutor(), livery(), PLANES), {
      frustumCulled: false,
      renderOrder: 6.5,
      visible: false,
      name: "snowbirds",
    }),
    { mesh: smoke, show } = trails(await tails()),
    sound = roar(),
    axes = new THREE.Matrix4(),
    size = new THREE.Vector3(),
    eye = uni.uMe.value;
  planes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  await onChip()?.compileAsync(new THREE.Group().add(planes, smoke), new THREE.PerspectiveCamera(), whole(scene));
  scene.add(planes, smoke);
  return (t: number | null): Spot | null => {
    planes.visible = t !== null && t < LASTS;
    smoke.visible = t !== null;
    sound(t);
    if (t === null) return null;
    show.value = t;
    for (let p = 0; planes.visible && p < PLANES; p += 1) {
      const { at, ahead, up } = placeOf(p, t),
        big = Math.min(MOST, Math.max(1, at.distanceTo(eye) / NEAR) ** 0.6);
      planes.setMatrixAt(p, attitude(ahead, up, axes).scale(size.setScalar(big)).setPosition(at.x, at.z, -at.y));
    }
    planes.instanceMatrix.needsUpdate = true;
    if (t >= LASTS) return null;
    const {
      at: { x: east, y: north },
    } = placeOf(0, t);
    return { x: east, y: north };
  };
};
