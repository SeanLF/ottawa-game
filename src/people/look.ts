import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import "../season";
import { me, uni } from "../core";
import { company } from "../bodies";
import { type Cyclist, riders } from "../riders";
import { garage, packed, type Vehicle } from "../wheels";
import { start } from "./motion";

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.append(renderer.domElement);
const air = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture, loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));
const stage = () => {
  const scene = new THREE.Scene(), lamp = new THREE.DirectionalLight(0xffeed8, 1.8);
  scene.background = new THREE.Color(0xcfd3d6);
  scene.environment = air;
  scene.environmentIntensity = 0.7;
  lamp.position.set(3, 8, 5);
  scene.add(lamp);
  return scene;
};
interface Shot { model: THREE.Object3D; turn: number; tilt?: number }
const sheet = (shots: Shot[], across: number) => {
  const scene = stage(), rows = Math.ceil(shots.length / across), w = innerWidth / across, h = innerHeight / rows, told: string[] = [];
  renderer.setScissorTest(true);
  shots.forEach(({ model, turn, tilt = 0.2 }, k) => {
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model, true), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), wide = Math.abs(Math.cos(turn)) * size.x + Math.abs(Math.sin(turn)) * size.z, camera = new THREE.PerspectiveCamera(24, w / h, 0.05, 200), far = Math.max(size.y, wide / (w / h)) * 0.56 / Math.tan(Math.PI / 15) + size.length() * 0.35;
    camera.position.set(mid.x + Math.sin(turn) * far, mid.y + far * tilt, mid.z + Math.cos(turn) * far);
    camera.lookAt(mid);
    const at = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    renderer.render(scene, camera);
    scene.remove(model);
    told.push(`${k} ${box.min.toArray().map((v) => v.toFixed(2))} .. ${box.max.toArray().map((v) => v.toFixed(2))}`);
  });
  return told;
};
const raw = async (urls: string[], turns: number[], across: number) => {
  const models = await Promise.all(urls.map((u) => loader.loadAsync(u)));
  return sheet(models.flatMap(({ scene }) => turns.map((turn) => ({ model: scene, turn }))), across);
};
const painted = async (ids: string[], paints: string[], turns: [turn: number, tilt: number][], across: number) => {
  const models = await Promise.all(ids.map((id) => loader.loadAsync(`${id.startsWith("/") ? id : `/models/rides/${id}`}.glb?${Math.random()}`)));
  return sheet(models.flatMap(({ scene }, k) => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }), paint = new THREE.Color(paints[k % paints.length]);
      m.onBeforeCompile = (s) => { s.uniforms.paint = { value: paint }; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 paint;").replace("#include <color_vertex>", "vColor = color; if (abs(color.a - 0.5) < 0.1) vColor.rgb *= paint;"); s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "diffuseColor.rgb *= vColor.rgb;").replace("#include <roughnessmap_fragment>", "float roughnessFactor = abs(vColor.a - 0.25) < 0.1 ? 0.06 : abs(vColor.a - 0.5) < 0.1 ? 0.3 : 0.7;"); };
      o.material = m;
    });
    return turns.map(([turn, tilt]) => ({ model: scene, turn, tilt }));
  }), across);
};
const riding = async (cast: [bike: string, paint: string, who: number, crank: number, down: number, helmet: string, shell: string, v?: number, bend?: number][], turns: [turn: number, tilt: number, high?: number, fov?: number][], across: number, lift = 0) => {
  const scene = stage(), crowd = await riders(scene), list = (await Promise.all(["index", "bikes", "helmets"].map((name) => fetch(`/models/rides/${name}.json?${Math.random()}`).then((r) => r.json() as Promise<Vehicle[]>)))).flat(), yard = await garage(scene, loader, list, 80, false), place = new THREE.Matrix4();
  while (scene.children.filter((o) => o instanceof THREE.InstancedMesh).length < 60) await new Promise((r) => { setTimeout(r, 100); });
  me.lift = lift;
  uni.uT.value += 1;
  crowd.begin();
  cast.forEach(([bike, paint, who, crank, down, helmet, shell, v = 0, bend = 0], k) => {
    const slot = yard.slots.pop() ?? 0, r: Cyclist = { x: k * 6, y: 0, kind: list.findIndex((q) => q.id === bike), v, paint: new THREE.Color(paint), draw: slot, look: 0, move: { ...start(0, 0), crank, down, bend }, yard, rider: { who, own: k, slot: helmet ? yard.slots.pop() ?? -1 : -1, shape: list.findIndex((q) => q.id === `helmet-${helmet}`), shell: packed(new THREE.Color(shell || "#fff")) } };
    me.x = r.x; me.y = 0;
    crowd.tip(r, place.makeTranslation(r.x, 0, 0));
    yard.cars.setGeometryIdAt(slot, yard.shapeAt[r.kind * 2 + (lift > 30 ? 1 : 0)]).setMatrixAt(slot, place);
    yard.cars.setColorAt(slot, new THREE.Vector4(packed(r.paint), 0.3, Math.atan(bend), crowd.wind(r)) as unknown as THREE.Color);
    yard.cars.setVisibleAt(slot, true);
    crowd.show(r, place);
  });
  const shots = cast.flatMap((_, k) => turns.map((t) => [k, ...t] as const)), rows = Math.ceil(shots.length / across), w = innerWidth / across, h = innerHeight / rows;
  renderer.setScissorTest(true);
  shots.forEach(([k, turn, tilt, high = 0.95, fov = 24], q) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 6), far = 4.9, at = [(q % across) * w, innerHeight - (Math.floor(q / across) + 1) * h, w, h] as const;
    camera.position.set(k * 6 + Math.sin(turn) * far * Math.cos(tilt), high + Math.sin(tilt) * far, Math.cos(turn) * far * Math.cos(tilt));
    camera.lookAt(k * 6, high, 0.05);
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    renderer.render(scene, camera);
  });
  return [`${renderer.info.render.calls} calls`];
};
const folk = async (who: number[], turns: [turn: number, tilt: number, high?: number, fov?: number][], across: number, act = "stand", at = 0) => {
  const scene = stage(), { list, begin, put } = await company(scene);
  while (scene.children.filter((o) => o instanceof THREE.InstancedMesh).length < list.length * 3) await new Promise((r) => { setTimeout(r, 100); });
  Object.assign(me, { lift: 0, y: 0 });
  uni.uT.value += 1;
  begin();
  who.forEach((k, q) => { me.x = q * 6; const [first, count] = list[k].acts[act]; put(k, q * 6, 0, 0, -Math.PI / 2, 1, [first, count, 0, at]); });
  const shots = who.flatMap((_, q) => turns.map((t) => [q, ...t] as const)), rows = Math.ceil(shots.length / across), w = innerWidth / across, h = innerHeight / rows;
  renderer.setScissorTest(true);
  shots.forEach(([q, turn, tilt, high = 0.93, fov = 24], k) => {
    const camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 6.5), far = 4.9, spot = [(k % across) * w, innerHeight - (Math.floor(k / across) + 1) * h, w, h] as const;
    camera.position.set(q * 6 + Math.sin(turn) * far * Math.cos(tilt), high + Math.sin(tilt) * far, Math.cos(turn) * far * Math.cos(tilt));
    camera.lookAt(q * 6, high, 0);
    renderer.setViewport(...spot);
    renderer.setScissor(...spot);
    renderer.render(scene, camera);
  });
  return who.map((k) => `${k} ${list[k].id}`);
};
Object.assign(window, { looks: { raw, painted, riding, folk } });
document.body.dataset.ready = "1";
