import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const wide = 1800,
  tall = 1200,
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(wide, tall);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.append(renderer.domElement);
const light = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture,
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

const show = async (ids: string[], across: number, turn: number) => {
  const scene = new THREE.Scene(),
    rows = Math.ceil(ids.length / across),
    told: string[] = [];
  scene.background = new THREE.Color(0xd8d2c8);
  scene.environment = light;
  scene.environmentIntensity = 0.7;
  const lamp = new THREE.DirectionalLight(0xffeed8, 1.6);
  lamp.position.set(3, 8, 5);
  scene.add(lamp);
  renderer.setScissorTest(true);
  for (const [k, id] of ids.entries()) {
    const { scene: model } = await loader.loadAsync(`/shop-raw/${id}.glb`),
      box = new THREE.Box3().setFromObject(model),
      size = box.getSize(new THREE.Vector3());
    const w = wide / across,
      h = tall / rows,
      camera = new THREE.PerspectiveCamera(30, w / h, 0.05, 60),
      far = Math.max(size.y * 1.05, (size.x / (w / h)) * 1.15, 0.7) / 2 / Math.tan(Math.PI / 12) + size.z / 2;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 0.8 }),
    );
    floor.position.y = -0.002;
    camera.position.set(Math.sin(turn) * far, size.y * 0.5 + far * 0.2, Math.cos(turn) * far);
    camera.lookAt(0, size.y * 0.47, 0);
    scene.add(model, floor);
    renderer.setViewport((k % across) * w, tall - (Math.floor(k / across) + 1) * h, w, h);
    renderer.setScissor((k % across) * w, tall - (Math.floor(k / across) + 1) * h, w, h);
    renderer.render(scene, camera);
    scene.remove(model, floor);
    let tris = 0;
    const skins = new Set<string>();
    model.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
        skins.add(o.material.name);
      }
    });
    told.push(
      `${id} ${tris} ${[...skins].join("+")} floor ${box.min.y.toFixed(3)} middle ${((box.min.x + box.max.x) / 2).toFixed(3)} ${((box.min.z + box.max.z) / 2).toFixed(3)}`,
    );
  }
  return told;
};
Object.assign(window, { show });
document.body.dataset.ready = "1";
