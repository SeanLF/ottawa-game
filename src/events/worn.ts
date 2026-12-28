import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, float, varying, vec2, vec3 } from "three/tsl";
import type { Company } from "../people/bodies";
import { onChip } from "../core/core";
import { leafAt } from "../people/cloth-stitch.ts";
import { sendRows } from "../draw/rows";
import { Surface } from "../draw/blocks/surface.ts";
import { WORN } from "./mass/look.ts";
import { BACK, cap, cape, foam, HEAD, headOf, type Shape, sizeOf } from "./mass/shapes.ts";

const MOST = 110;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const RED1 = vec3(0.56, 0.008, 0.014),
  WHITE1 = vec3(0.84, 0.83, 0.8);
const leaf = (at: V2): Node<"bool"> => leafAt(at);
export const worn = async (scene: THREE.Object3D, folk: Company) => {
  const cloth = (shape: Shape, name: string, colour: (rest: V2) => V3): THREE.InstancedMesh => {
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(shape.at.flat(), 3))
      .setAttribute("normal", new THREE.Float32BufferAttribute(shape.up.flat(), 3))
      .setAttribute("rest", new THREE.Float32BufferAttribute(shape.rest.flat(), 2))
      .setIndex(shape.index);
    const paint = new Surface(
        name,
        () => {
          const rest = varying(attribute<"vec2">("rest", "vec2")) as unknown as V2;
          return { look: "cloth", pixel: colour(rest), rough: float(0.85) };
        },
        THREE.DoubleSide,
      ),
      mesh = new THREE.InstancedMesh(geometry, paint, MOST);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return Object.assign(mesh, { count: 0, visible: false, frustumCulled: false, receiveShadow: true, name });
  };
  const capLeaf = (rest: V2): Node<"bool"> =>
      leaf(vec2(rest.x.mul(330), float(11.5).sub(rest.y.sub(0.052).mul(330))) as unknown as V2),
    capeLeaf = (rest: V2): Node<"bool"> =>
      leaf(vec2(rest.x.sub(0.5).mul(27), float(11.5).sub(rest.y.sub(0.5).mul(37))) as unknown as V2),
    caps = [
      cloth(cap(16), "worn red cap", (rest) => capLeaf(rest).select(WHITE1, vec3(0.5, 0.01, 0.016)) as unknown as V3),
      cloth(cap(16), "worn white cap", (rest) => capLeaf(rest).select(RED1, WHITE1) as unknown as V3),
    ];
  const all = {
    caps,
    foam: cloth(
      foam(14),
      "worn foam hat",
      (rest) =>
        rest.y.greaterThan(0).and(rest.y.mul(2.5).fract().greaterThan(0.5)).select(WHITE1, RED1) as unknown as V3,
    ),
    cape: cloth(
      cape(8, 8),
      "worn flag over the shoulders",
      (rest) => rest.x.sub(0.5).abs().greaterThan(0.36).or(capeLeaf(rest)).select(RED1, WHITE1) as unknown as V3,
    ),
  };
  const list = [...caps, all.foam, all.cape],
    group = new THREE.Group().add(...list),
    joint = new THREE.Matrix4(),
    hung = new THREE.Matrix4();
  await onChip()
    ?.compileAsync(group, new THREE.PerspectiveCamera(), scene as THREE.Scene)
    .catch(() => null);
  scene.add(group);
  const put = (
    mesh: THREE.InstancedMesh,
    kind: number,
    which: number,
    act: ArrayLike<number>,
    place: THREE.Matrix4,
    [x, y, z]: readonly number[],
    size: number,
  ): void => {
    if (mesh.count >= MOST || !folk.bone(kind, which, act, joint)) return;
    mesh.setMatrixAt(
      mesh.count,
      joint.premultiply(place).multiply(hung.makeScale(size, size, size).setPosition(x, y, z)),
    );
    mesh.count += 1;
    mesh.visible = true;
    sendRows(mesh.instanceMatrix, mesh.count);
  };
  return {
    begin: (): void => {
      for (const mesh of list) {
        mesh.count = 0;
        mesh.visible = false;
      }
    },
    put: (row: number, kind: number, act: ArrayLike<number>, place: THREE.Matrix4): void => {
      const { hat, cape: caped } = WORN[row] ?? WORN[0],
        neck = folk.neck(kind),
        skull = folk.skull(kind);
      if (!neck) return;
      if (hat && skull) {
        const mid = neck.map((v, q) => v + skull.at[q]);
        put(hat === 3 ? all.foam : caps[hat - 1], kind, HEAD, act, place, mid, headOf(mid[1]));
      }
      if (caped) put(all.cape, kind, BACK, act, place, [0, neck[1], 0], sizeOf(neck[1]));
    },
  };
};
