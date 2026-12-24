import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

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
  const models = await Promise.all(ids.map((id) => loader.loadAsync(`/models/rides/${id}.glb?${Math.random()}`)));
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
Object.assign(window, { looks: { raw, painted } });
document.body.dataset.ready = "1";
