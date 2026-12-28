import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  faceDirection,
  float,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  texture,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { unpack } from "../../packed/packed";
import { now } from "../../draw/blocks/now.ts";
import { Surface } from "../../draw/blocks/surface.ts";
import table from "./crews.json";
import { CLOTH, cornerOf, FACE, sheetOf } from "./face";

const MOST = 12,
  SHEET = "/models/feasts/ribs-1.ktx2",
  PLANE = 1.95,
  BEND = 0.6,
  CELL = 0.43,
  COUNTER = { left: -5.76, right: 2.44, top: 1.06, out: 1.965 },
  HINGE = FACE.wide / 2 - FACE.wing;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const front = (): THREE.BufferGeometry => {
  const at: number[] = [],
    up: number[] = [],
    face: number[] = [],
    index: number[] = [];
  const sheet = (
    n: number,
    m: number,
    put: (u: number, v: number) => { p: number[]; f: number[]; hung: number },
    out: number[],
  ): void => {
    const o = at.length / 3;
    for (let b = 0; b <= m; b += 1)
      for (let a = 0; a <= n; a += 1) {
        const { p, f, hung } = put(a / n, b / m);
        at.push(...p);
        up.push(...out);
        face.push(...f, hung);
        if (a < n && b < m) {
          const k = o + b * (n + 1) + a;
          index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
        }
      }
  };
  const tall = FACE.foot + FACE.tall,
    c = Math.cos(BEND),
    s = Math.sin(BEND),
    m = Math.ceil(FACE.tall / CELL);
  sheet(
    Math.ceil((2 * HINGE) / CELL),
    m,
    (u, v) => ({
      p: [-HINGE + 2 * HINGE * u, tall - FACE.tall * v, PLANE],
      f: [FACE.wing + 2 * HINGE * u, FACE.tall * v],
      hung: 1,
    }),
    [0, 0, 1],
  );
  sheet(
    2,
    m,
    (u, v) => ({
      p: [-HINGE - c * FACE.wing * (1 - u), tall - FACE.tall * v, PLANE + s * FACE.wing * (1 - u)],
      f: [FACE.wing * u, FACE.tall * v],
      hung: 0,
    }),
    [s, 0, c],
  );
  sheet(
    2,
    m,
    (u, v) => ({
      p: [HINGE + c * FACE.wing * u, tall - FACE.tall * v, PLANE + s * FACE.wing * u],
      f: [FACE.wide - FACE.wing + FACE.wing * u, FACE.tall * v],
      hung: 0,
    }),
    [-s, 0, c],
  );
  const [x, y, wide, high] = CLOTH;
  for (const from of [COUNTER.left, COUNTER.right])
    sheet(
      1,
      1,
      (u, v) => ({
        p: [from + wide * u, COUNTER.top - high * v, COUNTER.out],
        f: [x + wide * u, y + high * v],
        hung: 0,
      }),
      [0, 0, 1],
    );
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("face", new THREE.Float32BufferAttribute(face, 3))
    .setIndex(index);
};
export interface Hung {
  x: number;
  y: number;
  z: number;
  turn: number;
  crew: number;
}
export const cloths = async (scene: THREE.Object3D) => {
  const sheet = await unpack(SHEET, { colorSpace: THREE.SRGBColorSpace }),
    { wide, tall } = sheetOf(table.crews.length),
    corner = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2),
    shape = front().setAttribute("corner", corner);
  const stuff = new Surface(
    "rib cloths",
    () => {
      const face = attribute<"vec3">("face", "vec3"),
        cornerAt = attribute<"vec2">("corner", "vec2"),
        faceV = varying(face.xy) as unknown as V2,
        uv = varying(
          vec2(cornerAt.x.add(face.x.mul(FACE.dots)).div(wide), cornerAt.y.add(face.y.mul(FACE.dots)).div(tall)),
        ) as unknown as V2,
        seen = texture(sheet, uv) as unknown as V4,
        foldR = mx_noise_float(vec2(faceV.x.mul(1.1).add(3), faceV.y.mul(2.7).add(3)))
          .mul(0.5)
          .add(0.5)
          .mul(0.6)
          .add(
            mx_noise_float(vec2(faceV.x.mul(3.7), faceV.y.mul(1.3)))
              .mul(0.5)
              .add(0.5)
              .mul(0.4),
          ),
        tinted = seen.rgb.mul(float(0.86).add(foldR.mul(0.22))) as unknown as V3,
        back = faceDirection.lessThan(0),
        base = back.select(tinted.mul(0.33).add(0.1134), tinted) as unknown as V3,
        lamp = float(0.1)
          .add(faceV.y.mul(-1.1).exp().mul(0.55))
          .add(faceV.y.sub(FACE.tall).abs().mul(-1).exp().mul(0.5)),
        x = positionGeometry.x,
        y = positionGeometry.y,
        sway = face.z
          .mul(0.022)
          .mul(x.mul(2.1).add(now.time.mul(1.3)).add(cornerAt.x).sin())
          .mul(y.mul(1.7).sub(now.time.mul(0.9)).add(cornerAt.y).sin());
      return {
        look: "cloth",
        pixel: base,
        rough: float(0.82),
        hole: seen.a,
        glow: base
          .mul(vec3(1, 0.76, 0.48))
          .mul(now.night)
          .mul(lamp) as unknown as V3,
        shape: () => ({
          at: vec3(x, y, positionGeometry.z.add(sway)) as unknown as V3,
          up: normalGeometry as unknown as V3,
        }),
      };
    },
    THREE.DoubleSide,
  );
  const mesh = Object.assign(new THREE.InstancedMesh(shape, stuff, MOST), {
      name: "rib cloths",
      castShadow: true,
      receiveShadow: true,
      visible: false,
      count: 0,
    }),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3(1, 1, 1);
  scene.add(mesh);
  return {
    show: (all: readonly Hung[]): void => {
      all.slice(0, MOST).forEach((h, k) => {
        mesh.setMatrixAt(
          k,
          place.compose(at.set(h.x, h.z, -h.y), turn.setFromAxisAngle(up, h.turn + Math.PI / 2), size),
        );
        corner.setXY(k, ...cornerOf(h.crew));
      });
      Object.assign(mesh, { count: Math.min(MOST, all.length), visible: all.length > 0 });
      mesh.instanceMatrix.needsUpdate = true;
      corner.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
};
export const POLES = { along: [-HINGE, -2.415, 2.415, HINGE], ahead: 1.89, up: FACE.foot + FACE.tall + 0.75 } as const;
