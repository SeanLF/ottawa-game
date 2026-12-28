import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, dot, normalGeometry, positionGeometry, varying, vec2, vec3 } from "three/tsl";
import { onChip } from "../core/core";
import { leafAt } from "../people/cloth-stitch.ts";
import { now } from "../draw/blocks/now.ts";
import { sendRows } from "../draw/rows";
import { Surface } from "../draw/blocks/surface.ts";

const MOST = 240,
  STICK = 0.013,
  FOLDS = 12,
  CANADA = new THREE.Color(1, 1, 1);
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const cloth = (): THREE.BufferGeometry => {
  const at: number[] = [],
    up: number[] = [],
    part: number[] = [],
    index: number[] = [];
  for (let k = 0; k <= FOLDS; k += 1)
    for (let q = 0; q <= 2; q += 1) {
      at.push(k / FOLDS, q / 4, 0);
      up.push(0, 0, 1);
      part.push(1);
      if (k < FOLDS && q < 2) {
        const a = k * 3 + q;
        index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  const from = at.length / 3,
    sides = 5;
  for (let k = 0; k < sides; k += 1)
    for (const y of [-1, 0.56]) {
      const a = (k / sides) * Math.PI * 2;
      at.push(Math.cos(a), y, Math.sin(a));
      up.push(Math.cos(a), 0, Math.sin(a));
      part.push(0);
    }
  for (let k = 0; k < sides; k += 1) {
    const a = from + k * 2,
      b = from + ((k + 1) % sides) * 2;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("part", new THREE.Float32BufferAttribute(part, 1))
    .setIndex(index);
};
const flagged = (): Surface =>
  new Surface(
    "small flags",
    () => {
      const part = attribute<"float">("part", "float"),
        own = attribute<"vec4">("own", "vec4"),
        dye = attribute<"vec3">("dye", "vec3"),
        x = positionGeometry.x,
        y = positionGeometry.y,
        w = x
          .mul(7)
          .sub(now.time.mul(own.z.mul(10).add(6)))
          .add(own.y),
        flag = varying(vec3(x, y, part)) as unknown as V3,
        fold = varying(own.z.mul(w.cos()).mul(3)) as unknown as Node<"float">,
        ink = varying(dye) as unknown as V3,
        leaf = leafAt(vec2(flag.x.sub(0.5).mul(47.5), flag.y.sub(0.25).mul(47.5).negate().add(11.5)) as unknown as V2),
        red1 = flag.x.sub(0.5).abs().greaterThan(0.25).or(leaf),
        red = vec3(0.56, 0.008, 0.014),
        white = vec3(0.84, 0.83, 0.8),
        colour = red1.select(red, white) as unknown as V3,
        custom = dot(ink, vec3(1, 1, 1)).lessThan(2.99),
        factor = fold.mul(0.22).add(1),
        cloth = custom.select(ink, colour).mul(factor),
        stick = vec3(0.36, 0.21, 0.1),
        folded = vec3(
          x,
          y.sub(x.mul(x).mul(0.1).mul(own.z.oneMinus())).sub(x.mul(w.mul(0.7).sin()).mul(0.02)),
          own.z.mul(x).mul(w.sin()),
        ) as unknown as V3,
        poleY = y.lessThan(0).select(own.x.negate(), y),
        pole = vec3(x.mul(own.w), poleY, positionGeometry.z.mul(own.w)) as unknown as V3;
      return {
        look: "cloth",
        pixel: part.greaterThan(0.5).select(cloth, stick) as unknown as V3,
        shape: () => ({
          at: part.greaterThan(0.5).select(folded, pole) as unknown as V3,
          up: normalGeometry as unknown as V3,
        }),
      };
    },
    THREE.DoubleSide,
  );
export const flags = async (scene: THREE.Object3D) => {
  const paint = flagged(),
    mesh = Object.assign(new THREE.InstancedMesh(cloth(), paint, MOST), {
      frustumCulled: false,
      visible: false,
      receiveShadow: true,
      name: "festival flags",
    }),
    own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage),
    dye = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute("own", own).setAttribute("dye", dye);
  dye.setXYZ(0, CANADA.r, CANADA.g, CANADA.b);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  await onChip()?.compileAsync(mesh, new THREE.PerspectiveCamera());
  scene.add(mesh);
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    way = new THREE.Euler(0, 0, 0, "YXZ");
  return {
    begin: (): void => {
      mesh.count = 0;
      mesh.visible = false;
    },
    put: (
      x: number,
      y: number,
      z: number,
      long: number,
      stick: number,
      blows: number,
      lean: number,
      beat: number,
      flutter: number,
      thick = STICK,
      colour = CANADA,
    ): void => {
      if (mesh.count >= MOST) return;
      mesh.setMatrixAt(
        mesh.count,
        place.compose(at.set(x, z, -y), turn.setFromEuler(way.set(0, blows, lean)), size.setScalar(long)),
      );
      dye.setXYZ(mesh.count, colour.r, colour.g, colour.b);
      own.setXYZW(mesh.count, stick / long, beat, flutter, thick / long);
      mesh.count += 1;
      mesh.visible = true;
      sendRows(mesh.instanceMatrix, mesh.count);
      sendRows(own, mesh.count);
      sendRows(dye, mesh.count);
    },
  };
};
