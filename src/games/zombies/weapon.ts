import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { uni } from "../../core";
import type { Hold } from "../../player/hold";
import { type GunId, guns, slid } from "./guns.ts";
import { recorded } from "./bearer";

/** How he holds it: `kick` is 1 at the top of a kick and falls a little below 0 on its way back, `twist` the same to the side. */
export interface Look { aim: number; /** Seconds since the last shot. */ since: number; kick: number; twist?: number; /** 1 when he runs with the weapon down. */ low?: number; /** He rides, and has one hand for it. */ one?: boolean; step: number; go: number }
const OUT = new THREE.Vector3(-0.85, 0.75, -0.3).normalize(), FLASH = 0.055, /** While he loads it he holds it up before his eyes. */ LIFTS = { short: 0.14, long: 0.3 }, DAY = new THREE.Color(1, 1, 1), NIGHT = new THREE.Color(0.34, 0.5, 0.78);
/** The part that goes back at a shot is marked in the model, so one mesh is enough. */
const sliding = (m: THREE.MeshStandardMaterial, back: THREE.IUniform<number>): THREE.MeshStandardMaterial => Object.assign(m, { customProgramCacheKey: () => "slides", onBeforeCompile: (s: THREE.WebGLProgramParametersWithUniforms) => { s.uniforms.uBack = back; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBack;").replace("#include <begin_vertex>", "vec3 transformed = position; transformed.z -= uv.y * uBack;"); } });
export const weapon = async (scene: THREE.Scene, id: GunId) => {
  const row = guns[id], HIP = new THREE.Vector3(...row.hip), SIGHT = new THREE.Vector3(...row.sight), MUZZLE = new THREE.Vector3(...row.muzzle), PORT = new THREE.Vector3(...row.port), back = { value: 0 };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = async (file: string): Promise<THREE.BufferGeometry> => { const { scene: root } = await loader.loadAsync(`/models/folk/${file}.glb`); root.updateMatrixWorld(true); let found: THREE.Mesh | null = null; root.traverse((o) => { if (o instanceof THREE.Mesh) found = o; }); const mesh = found as THREE.Mesh | null; if (!mesh) throw new Error(`nothing in ${file}`); return (mesh.geometry as THREE.BufferGeometry).clone().applyMatrix4(mesh.matrixWorld); };
  const [who, pistol] = await Promise.all([recorded(scene, row.holds, load), load(`gun-1-${id}`)]), metal = sliding(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, color: 0xffffff }), back), gun = new THREE.Mesh(pistol, metal), far = new THREE.Mesh(pistol, metal), skin = who.arms.material as THREE.MeshStandardMaterial;
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: burst(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), place = new THREE.Vector3(), tip = new THREE.Euler(), turn = new THREE.Quaternion(), full = new THREE.Vector3(1, 1, 1), facing = new THREE.Quaternion(), stands = new THREE.Matrix4(), mount = new THREE.Matrix4(), about180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  for (const o of [who.arms, gun, far, spark]) { o.visible = false; scene.add(o); }
  for (const o of [who.arms, gun]) o.frustumCulled = false;
  gun.matrixAutoUpdate = far.matrixAutoUpdate = false;
  let lit = 0, spin = 0, wide = 1;
  const first = (camera: THREE.Camera, on: boolean, { aim, kick, since, twist = 0, low = 0, one = false, step, go }: Look): void => {
    who.arms.visible = gun.visible = on && who.out() > 0 && !(row.scope && aim > 0.85);
    back.value = slid(row.slides, since);
    who.pumps(id === "shotgun" ? back.value : 0);
    if (!on) return;
    skin.color.copy(DAY).lerp(NIGHT, uni.uNight.value);
    const shows = who.loading(), sway = go * (1 - aim * 0.85), jolt = kick * 0.7;
    place.copy(HIP).lerp(SIGHT, aim * (1 - shows));
    place.x += Math.sin(step) * 0.011 * sway * (1 + low) - low * 0.03;
    place.y += -Math.abs(Math.cos(step)) * 0.012 * sway * (1 + low) + jolt * 0.022 - low * 0.07 + shows * LIFTS[row.holds];
    const pumps = row.slides && row.slides.from > 0 ? back.value / row.slides.far : 0;
    place.z += jolt * 0.085 + pumps * 0.012;
    place.y -= pumps * 0.012;
    tip.set(jolt * (row.holds === "long" ? 0.17 : 0.34) * (1 - aim * 0.5) - low * 0.62 + pumps * 0.05, (1 - aim) * 0.045 + twist * 0.06 + low * 0.5, (1 - aim) * -0.05 + twist * 0.14 - pumps * 0.1);
    stands.compose(place.applyMatrix4(camera.matrixWorld), facing.copy(camera.quaternion).multiply(turn.setFromEuler(tip)).multiply(about180), full);
    who.eyes(stands, gun.matrix, aim, one);
  };
  const on = (spot: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => { const from = gun.visible ? gun : far; from.updateMatrixWorld(true); return into.copy(spot).applyMatrix4(from.matrixWorld); }, muzzle = (into: THREE.Vector3): THREE.Vector3 => on(MUZZLE, into);
  /** Where an empty shell comes out, and which way it goes. */
  const port = (into: THREE.Vector3, out: THREE.Vector3): void => { on(PORT, into); out.copy(OUT).transformDirection((gun.visible ? gun : far).matrixWorld); };
  const { figure, floor, aims, feet, turns } = who;
  const hold: Hold = {
    figure, floor, aims, feet, turns,
    rides: (whole, cells, feel) => { if (!who.rides(whole, cells, feel)) return false; far.visible = who.gun(mount); far.matrix.multiplyMatrices(whole.matrixWorld, mount); return true; },
    carry: () => { const { whole } = figure; far.visible = whole.visible && who.gun(mount); if (!far.visible) return; whole.updateMatrixWorld(); far.matrix.multiplyMatrices(whole.matrixWorld, mount); },
  };
  return {
    hold, first, muzzle, port, all: [gun, far, spark, ...who.all], step: who.step, out: who.out, ready: who.ready, pulls: who.pulls, fires: who.fires,
    flash: (): void => { lit = FLASH; spin = Math.random() * 6.28; wide = (0.8 + Math.random() * 0.5) * row.flash; },
    glow: (camera: THREE.Camera, dt: number): void => { spark.visible = lit > 0; if (lit <= 0) return; muzzle(spark.position); spark.quaternion.copy(camera.quaternion); spark.rotateZ(spin); spark.scale.setScalar((gun.visible ? 0.2 : 0.34) * wide * (0.45 + 0.55 * lit / FLASH)); lit -= dt; },
    stow: (): void => { who.stow(); for (const o of [gun, far, spark]) scene.remove(o); for (const o of [pistol, spark.geometry, metal, spark.material, spark.material.map]) o?.dispose(); },
  };
};
/** A burst as a camera catches it: a white core, torn tongues round it, orange at the edge. */
const burst = (): THREE.DataTexture => {
  const N = 96, data = new Uint8Array(N * N * 4).fill(255), tongues = [0.95, 0.35, 0.7, 0.28, 1, 0.4, 0.6, 0.3, 0.85, 0.45, 0.55];
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v), a = (Math.atan2(v, u) / (Math.PI * 2) + 0.5) * tongues.length, i = Math.floor(a), f = a - i, long = tongues[i % tongues.length] * (1 - f) + tongues[(i + 1) % tongues.length] * f;
    const much = Math.min(1, Math.exp(-((r / 0.17) ** 2)) * 1.4 + Math.max(0, 1 - r / (0.3 + 0.7 * long)) ** 2.2 * 0.95) * Math.min(1, (1 - r) * 5), k = (y * N + x) * 4;
    data[k] = 255 * Math.max(0, much) ** 0.8; data[k + 1] = 235 * Math.max(0, much) ** 1.35; data[k + 2] = 190 * Math.max(0, much) ** 2.3;
  }
  return Object.assign(new THREE.DataTexture(data, N, N), { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
};
export type Weapon = Awaited<ReturnType<typeof weapon>>;
