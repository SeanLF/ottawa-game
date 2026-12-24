import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fill, hall, type Piece, type Put } from "./furnish";
import type { Plan } from "./plan";

const NEAR = 55, OTHER = 26;
export const things = async (scene: THREE.Scene, plan: Plan) => {
  const list = (await fetch("/models/shop/index.json").then((r) => r.json())) as Piece[], loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const puts = plan.stories.flatMap((s) => [...s.rooms.flatMap((r, k) => fill(r, s.floor, list, k + 1 + s.level * 400)), ...hall(s, list, plan)]), kinds = new Map<string, Put[]>();
  for (const p of puts) kinds.set(p.id, [...(kinds.get(p.id) ?? []), p]);
  const drawn: { puts: Put[]; meshes: { m: THREE.InstancedMesh; own: THREE.Matrix4 }[] }[] = [], turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3(), full = new THREE.Matrix4();
  let last = [1e9, 1e9, 1e9];
  const show = (x: number, y: number, z: number) => {
    if (Math.hypot(last[0] - x, last[1] - y) < 4 && Math.abs(last[2] - z) < 1) return;
    last = [x, y, z];
    for (const { puts: all, meshes } of drawn) {
      let n = 0;
      for (const p of all) {
        if (Math.hypot(p.x - x, p.y - y) > (Math.abs(p.z - z) < 2.5 ? NEAR : OTHER)) continue;
        at.compose(spot.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.turn + Math.PI / 2), one);
        for (const { m, own } of meshes) m.setMatrixAt(n, full.multiplyMatrices(at, own));
        n += 1;
      }
      for (const { m } of meshes) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    }
  };
  for (const piece of list) {
    const own = kinds.get(piece.id);
    if (!own) continue;
    loader.loadAsync(`/models/shop/${piece.file}`).then(({ scene: s }) => {
      const meshes: (typeof drawn)[number]["meshes"] = [];
      s.updateMatrixWorld(true);
      s.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const m = new THREE.InstancedMesh(o.geometry, o.material, own.length); m.frustumCulled = false; m.count = 0; scene.add(m); meshes.push({ m, own: o.matrixWorld.clone() }); });
      drawn.push({ puts: own, meshes });
      last = [1e9, 1e9, 1e9];
    }, (e) => console.warn("no", piece.id, String(e)));
  }
  return { show, puts, posts: (x: number, y: number, z: number) => puts.filter((p) => Math.abs(p.z - z) < 1.5 && Math.abs(p.x - x) < 3 && Math.abs(p.y - y) < 3) };
};
