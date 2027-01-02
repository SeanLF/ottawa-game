import * as THREE from "three";
import {
  abs,
  atan,
  attribute,
  float,
  floor,
  fwidth,
  length,
  max,
  min,
  mix,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  step,
  varying,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { windows } from "./damage-rules.ts";
import type { Broken } from "./pane-breaking.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V4 = Node<"vec4">;
const toss = (n: F): F => sin(n.mul(12.9898)).mul(437.5453).fract() as unknown as F;
const skin = () => {
  const raw = attribute<"vec4">("hits", "vec4"),
    rawHalf = attribute<"vec2">("half2", "vec2"),
    hits = varying(raw) as unknown as V4,
    half = varying(rawHalf) as unknown as V2,
    on = varying(positionGeometry.xy.mul(2).mul(rawHalf)) as unknown as V2,
    salt = hits.w,
    open = step(1.5, hits.z),
    r = on.sub(hits.xy),
    far = length(r) as unknown as F,
    px = fwidth(on.x).add(fwidth(on.y)).add(0.0008),
    turn = atan(r.y, r.x)
      .div(Math.PI * 2)
      .add(0.5),
    edge = min(half.x.sub(abs(on.x)), half.y.sub(abs(on.y))),
    tOpen = turn
      .mul(27)
      .add(sin(turn.mul(25.13274).add(salt.mul(40))).mul(0.9))
      .add(sin(turn.mul(56.54867).add(salt.mul(90))).mul(0.35)),
    fOpen = tOpen.fract(),
    sectorOpen = floor(tOpen),
    longOpen = toss(sectorOpen.add(salt.mul(31))),
    tooth = float(0.03).add(
      float(0.05)
        .add(pow(longOpen, float(3)).mul(0.5))
        .mul(abs(fOpen.mul(2).sub(1)).oneMinus())
        .mul(min(1, half.y)),
    ),
    openHole = step(tooth, edge),
    openInk = float(0.9).mul(smoothstep(0.004, float(0.012).add(px), tooth.sub(edge)).oneMinus()),
    tClosed = turn
      .mul(13)
      .add(sin(turn.mul(25.13274).add(salt.mul(40))).mul(0.9))
      .add(sin(turn.mul(56.54867).add(salt.mul(90))).mul(0.35)),
    sectorClosed = floor(tClosed),
    beside = abs(tClosed.sub(floor(tClosed.add(0.5))))
      .div(13)
      .mul(6.2831853)
      .mul(far),
    reach = float(0.25).add(toss(floor(tClosed).add(salt.mul(53))).mul(1.5)),
    spoke = smoothstep(0.0012, float(0.0025).add(px), beside)
      .oneMinus()
      .mul(smoothstep(reach.mul(0.7), reach, far).oneMinus()),
    ringVal = far
      .div(0.05)
      .add(0.001)
      .log2()
      .mul(1.25)
      .add(toss(sectorClosed.add(salt.mul(7))).mul(0.5)),
    floorRing = floor(ringVal),
    web = step(0.45, toss(sectorClosed.mul(3.1).add(floorRing.mul(11)).add(salt)))
      .mul(smoothstep(0.0012, float(0.0025).add(px), abs(ringVal.fract().sub(0.5)).mul(far).mul(0.55)).oneMinus())
      .mul(smoothstep(0.35, 0.75, far).oneMinus()),
    hole = smoothstep(0.012, float(0.02).add(px), far).oneMinus(),
    crush = smoothstep(0.02, 0.075, far).oneMinus(),
    closedInk = max(max(spoke, web).mul(0.8), crush.mul(0.7)).mul(hole.oneMinus()),
    crack = mix(closedInk, openInk, open),
    keep = mix(step(0.3, closedInk), openHole.oneMinus(), open),
    glint = vec3(0.5, 0.56, 0.57),
    nightF = mix(1, 0.12, now.night),
    sky = mix(vec3(0.46, 0.58, 0.66), vec3(0.02, 0.03, 0.04), now.night),
    dim = vec3(0.05, 0.075, 0.075),
    glow = glint
      .mul(crack)
      .mul(nightF)
      .add(open.mul(dim.mul(nightF).add(sky.mul(nightF).mul(0.35))));
  return { look: "brokenfront" as const, pixel: vec3(0.03, 0.045, 0.045), hole: keep, glow };
};
export const fronts = (scene: THREE.Scene) => {
  const g = new THREE.PlaneGeometry(1, 1),
    hits = new THREE.InstancedBufferAttribute(new Float32Array(windows.most * 4), 4),
    half = new THREE.InstancedBufferAttribute(new Float32Array(windows.most * 2), 2),
    mesh = new THREE.InstancedMesh(
      g.setAttribute("hits", hits).setAttribute("half2", half),
      new Surface("broken fronts", skin),
      windows.most,
    ),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0);
  Object.assign(mesh, { visible: false, count: 0, name: "broken fronts" });
  scene.add(mesh);
  return {
    shows: (all: readonly Broken[]): void => {
      all.forEach(({ x, y, z, ax, ay, wide, high, u, v, open, salt }, k) => {
        mesh.setMatrixAt(
          k,
          place.compose(
            at.set(x, z, -y),
            turn.setFromAxisAngle(UP, Math.atan2(ay, ax)),
            size.set(wide * 2, high * 2, 1),
          ),
        );
        hits.setXYZW(k, u, v, open ? 2 : 1, salt);
        half.setXY(k, wide, high);
      });
      mesh.count = all.length;
      mesh.visible = all.length > 0;
      mesh.instanceMatrix.needsUpdate = hits.needsUpdate = half.needsUpdate = true;
      mesh.boundingSphere = null;
    },
  };
};
