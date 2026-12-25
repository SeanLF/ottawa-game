import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sheet } from "../../people/closet";
import { figure, MINE } from "../../player/figure";
import type { Hold } from "../../player/hold";
import { about } from "../../rides/board";

export interface Look { aim: number; kick: number; load: number; step: number; go: number }
const HIP = new THREE.Vector3(0.095, -0.185, -0.4), SIGHT = new THREE.Vector3(0, -0.0935, -0.64), MUZZLE = new THREE.Vector3(0, 0.05, 0.185), FLASH = 0.045;
export const weapon = async (scene: THREE.Scene) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = async (file: string) => { const { scene: root } = await loader.loadAsync(`/models/folk/${file}.glb`); root.updateMatrixWorld(true); let found: THREE.Mesh | null = null; root.traverse((o) => { if (o instanceof THREE.Mesh) found = o; }); const mesh = found as THREE.Mesh | null; if (!mesh) throw new Error(`nothing in ${file}`); return (mesh.geometry as THREE.BufferGeometry).clone().applyMatrix4(mesh.matrixWorld); };
  const floor = { value: 0 }, { bones, id } = await about(), known = await fetch("/models/folk/armed-2.json").then((r) => { if (!r.ok) throw new Error(`armed-2.json ${r.status}`); return r.json() as Promise<{ frames: number; mounts: number[] }>; });
  const [arms, pistol, map, body] = await Promise.all([load("arms-2"), load("pistol-1"), sheet(MINE.person), figure(id, bones, known.frames, floor, "armed-2")]), metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, color: 0xffffff }), near = new THREE.Group(), gun = new THREE.Mesh(pistol, metal), far = new THREE.Mesh(pistol, metal), skin = new THREE.Mesh(arms, new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
  const spark = new THREE.Mesh(star(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), place = new THREE.Vector3(), tip = new THREE.Euler(), turn = new THREE.Quaternion(), mount = new THREE.Matrix4(), about180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  near.add(skin, gun);
  for (const o of [near, far, spark]) { o.visible = false; scene.add(o); }
  for (const o of [skin, gun]) o.frustumCulled = false;
  far.matrixAutoUpdate = false;
  body.whole.visible = false;
  scene.add(body.whole);
  let lit = 0;
  const first = (camera: THREE.Camera, on: boolean, { aim, kick, load: loads, step, go }: Look): void => {
    near.visible = on;
    if (!on) return;
    const sway = go * (1 - aim * 0.85), dips = Math.sin(Math.PI * loads);
    place.copy(HIP).lerp(SIGHT, aim);
    place.x += Math.sin(step) * 0.011 * sway;
    place.y += -Math.abs(Math.cos(step)) * 0.012 * sway + kick * 0.012 - dips * 0.16;
    place.z += kick * 0.05 + dips * 0.03;
    tip.set(kick * 0.16 * (1 - aim * 0.45) - dips * 0.75, (1 - aim) * 0.045, dips * 0.35 + (1 - aim) * -0.05);
    near.position.copy(place).applyMatrix4(camera.matrixWorld);
    near.quaternion.copy(camera.quaternion).multiply(turn.setFromEuler(tip)).multiply(about180);
  };
  const muzzle = (into: THREE.Vector3): THREE.Vector3 => { const from = near.visible ? near : far; from.updateMatrixWorld(); return into.copy(MUZZLE).applyMatrix4(from.matrixWorld); };
  const hold: Hold = {
    figure: body, floor, aims: () => true,
    carry: (row) => { far.visible = body.whole.visible; if (!far.visible) return; const o = Math.max(0, Math.min(known.frames - 1, Math.floor(row))) * 12, m = known.mounts; mount.set(m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7], m[o + 8], m[o + 9], m[o + 10], m[o + 11], 0, 0, 0, 1); body.whole.updateMatrixWorld(); far.matrix.multiplyMatrices(body.whole.matrixWorld, mount); },
  };
  return {
    hold, first, muzzle, all: [near, far, spark, body.whole],
    flash: (): void => { lit = FLASH; },
    glow: (camera: THREE.Camera, dt: number): void => { spark.visible = lit > 0; if (lit <= 0) return; muzzle(spark.position); spark.quaternion.copy(camera.quaternion); spark.rotateZ(lit * 90); spark.scale.setScalar(near.visible ? 0.09 : 0.16); lit -= dt; },
    stow: (): void => { for (const o of [near, far, spark, body.whole]) scene.remove(o); for (const o of [arms, pistol, spark.geometry, metal, skin.material, spark.material]) o.dispose(); },
  };
};
const star = (): THREE.BufferGeometry => {
  const at = [0, 0, 0], tone = [1, 0.78, 0.45], index: number[] = [], N = 18;
  for (let k = 0; k < N; k += 1) { const a = (k / N) * Math.PI * 2, r = k % 3 ? 0.42 : 0.85; at.push(Math.cos(a) * r, Math.sin(a) * r, 0); tone.push(0, 0, 0); index.push(0, k + 1, ((k + 1) % N) + 1); }
  return new THREE.BufferGeometry().setIndex(index).setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
};
export type Weapon = Awaited<ReturnType<typeof weapon>>;
