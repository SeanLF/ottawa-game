import * as THREE from "three";
import type { Company } from "../people/bodies";
import { onChip, patch } from "../core/core";
import { LEAFED } from "../people/clothes";
import { sendRows } from "../draw/rows";
import { WORN } from "./mass/look.ts";
import { BACK, cap, cape, foam, HEAD, headOf, type Shape, sizeOf } from "./mass/shapes.ts";

const MOST = 110;
/** Caps, foam hats and flags over the shoulders of our own people: three draws for all of them, each piece hung on the joint that carries it. */
export const worn = async (scene: THREE.Object3D, folk: Company) => {
  const cloth = ({ at, up, rest, index }: Shape, name: string, colour: string): THREE.InstancedMesh => {
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(at.flat(), 3))
      .setAttribute("normal", new THREE.Float32BufferAttribute(up.flat(), 3))
      .setAttribute("rest", new THREE.Float32BufferAttribute(rest.flat(), 2))
      .setIndex(index);
    const paint = patch(
        new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }),
        `worn ${name}`,
        "attribute vec2 rest; varying vec2 vRest;",
        "vRest = rest;",
        `varying vec2 vRest; ${LEAFED}\nconst vec3 RED1 = vec3(0.56, 0.008, 0.014), WHITE1 = vec3(0.84, 0.83, 0.80);`,
        { color_fragment: colour },
      ),
      mesh = new THREE.InstancedMesh(geometry, paint, MOST);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return Object.assign(mesh, { count: 0, visible: false, frustumCulled: false, receiveShadow: true, name });
  };
  const leaf = "leafAt(vec2(vRest.x * 330.0, 11.5 - (vRest.y - 0.052) * 330.0))",
    caps = [
      cloth(cap(16), "red cap", `diffuseColor.rgb = ${leaf} ? WHITE1 : vec3(0.50, 0.010, 0.016);`),
      cloth(cap(16), "white cap", `diffuseColor.rgb = ${leaf} ? RED1 : WHITE1;`),
    ];
  const all = {
    caps,
    foam: cloth(
      foam(14),
      "foam hat",
      "diffuseColor.rgb = vRest.y > 0.0 && fract(vRest.y * 2.5) > 0.5 ? WHITE1 : RED1;",
    ),
    cape: cloth(
      cape(8, 8),
      "flag over the shoulders",
      "diffuseColor.rgb = abs(vRest.x - 0.5) > 0.36 || leafAt(vec2((vRest.x - 0.5) * 27.0, 11.5 - (vRest.y - 0.5) * 37.0)) ? RED1 : WHITE1;",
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
