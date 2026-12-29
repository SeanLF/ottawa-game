import * as THREE from "three";
import { onChip } from "../core/core";
import { flagField, flagSurface, flagRows, setFlagRow } from "../draw/blocks/flag.ts";
import { sendRows } from "../draw/rows";

const MOST = 240,
  STICK = 0.013,
  CANADA = new THREE.Color(1, 1, 1);
export const flags = async (scene: THREE.Object3D) => {
  const cloth = flagField(MOST, true, flagRows.festival, true),
    mesh = Object.assign(new THREE.InstancedMesh(cloth, flagSurface("small flags"), MOST), {
      frustumCulled: false,
      visible: false,
      receiveShadow: true,
      name: "festival flags",
    }),
    flag = cloth.getAttribute("flag") as THREE.InstancedBufferAttribute,
    dye = cloth.getAttribute("dye") as THREE.InstancedBufferAttribute;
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
        place.compose(at.set(x, z, -y), turn.setFromEuler(way.set(0, blows, lean)), size.setScalar(1)),
      );
      const canada = colour.equals(CANADA);
      setFlagRow(cloth, mesh.count, {
        ...flagRows.festival,
        width: long,
        pole: stick,
        blows: flutter * 10 + thick,
        ...(canada ? { country: "ca" } : { colour }),
      });
      mesh.count += 1;
      mesh.visible = true;
      sendRows(mesh.instanceMatrix, mesh.count);
      sendRows(flag, mesh.count);
      sendRows(dye, mesh.count);
    },
  };
};
