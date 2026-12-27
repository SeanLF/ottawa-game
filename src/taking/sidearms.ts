import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { patch, uni } from "../core/core";
import type { Folk, Person } from "../people/folk";

type Row = [x: number, y: number, z: number, a: number, b: number, c: number, d: number];
const MOST = 10,
  FLASH = 0.06,
  MUZZLE = new THREE.Vector3(0, 0.05, 0.2),
  SADDLE = 0.95,
  REACHES = new THREE.Vector3(-0.2, 1.4, 0.75);
/** The lesson that teaches a body to aim, and where its hands hold what it aims with. */
export const AIMS = "paint-aim";
const LESSON = "paintball-1";
/** The pistols in the hands of those who aim, and the flash of a shot. */
export const sidearms = async (scene: THREE.Scene, crowd: Folk) => {
  const [root, held] = await Promise.all([
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync("/models/folk/pistol-1.glb")
      .then((g) => g.scene),
    fetch(`/models/folk/${LESSON}-gear.json`).then((r) => {
      if (!r.ok) throw new Error(`${LESSON}-gear ${r.status}`);
      return r.json() as Promise<Record<string, Record<string, [Row][]>>>;
    }),
    crowd.learn(LESSON),
  ]);
  let shape: THREE.BufferGeometry | null = null;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) shape = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
  });
  if (!shape) throw new Error("no pistol");
  const many = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
    const mesh = new THREE.InstancedMesh(g, m, MOST);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false });
    scene.add(mesh);
    return mesh;
  };
  const guns = many(
      shape,
      patch(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }),
        "sidearm",
        "",
        "",
        "",
        { color_fragment: "ploughed = 1.0;" },
      ),
      "sidearms",
    ),
    sparks = many(
      new THREE.IcosahedronGeometry(0.075, 1).scale(1, 1, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }),
      "sidearm-flash",
    );
  const body = new THREE.Matrix4(),
    one = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    to = new THREE.Vector3(),
    size = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    other = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    whole = new THREE.Vector3(1, 1, 1);
  return (all: readonly { p: Person; fired: number }[]): void => {
    let n = 0,
      lit = 0;
    for (const { p, fired } of all) {
      if (crowd.parts.get(p)?.told?.mount && uni.uT.value - fired < FLASH && lit < MOST) {
        sparks.setMatrixAt(
          lit,
          one
            .compose(at.set(p.x, p.z + SADDLE, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), whole)
            .multiply(body.makeTranslation(REACHES)),
        );
        lit += 1;
      }
      const rows =
        n < MOST && crowd.parts.get(p)?.told?.act === AIMS
          ? held[crowd.nameOf(p).replace(/_\d+.*$/, "")]?.[AIMS]
          : undefined;
      if (!rows) continue;
      const f = uni.uT.value * p.act[2] + p.act[3],
        low = Math.floor(f),
        part = f - low,
        a = rows[low % rows.length][0],
        b = rows[(low + 1) % rows.length][0];
      body.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
      turn.set(a[3], a[4], a[5], a[6]).slerp(other.set(b[3], b[4], b[5], b[6]), part);
      guns.setMatrixAt(
        n,
        one.compose(at.set(a[0], a[1], a[2]).lerp(to.set(b[0], b[1], b[2]), part), turn, whole).premultiply(body),
      );
      n += 1;
      if (uni.uT.value - fired < FLASH) {
        sparks.setMatrixAt(lit, one.multiply(body.makeTranslation(MUZZLE)));
        lit += 1;
      }
    }
    for (const [mesh, count] of [
      [guns, n],
      [sparks, lit],
    ] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
};
