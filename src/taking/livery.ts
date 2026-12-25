import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { patch } from "../core";
import { flat } from "../wheels";

const MOST = 6, LOW = 0.36, HIGH = 1.02, SIDE = 0.55, OUT = 0.008, WIDE = 1024, TALL = 128;
const drawn = (): THREE.CanvasTexture => {
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDE, height: TALL }), c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#16223d";
    c.fillRect(0, TALL * 0.4, WIDE, TALL * 0.34);
    c.fillStyle = "#ffffff";
    c.font = `700 ${TALL * 0.3}px Helvetica, Arial, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.letterSpacing = "6px";
    c.fillText("POLICE", WIDE / 2, TALL * 0.58);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};
/** A dark stripe with one word along both sides of a white car: the sides of the car itself, a hair further out. */
export const livery = async (scene: THREE.Scene, model: string): Promise<(all: readonly { x: number; y: number; z: number; face: number }[]) => void> => {
  const whole = flat((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/rides/${model}-near.glb?4`)).scene, []), at = whole.getAttribute("position"), up = whole.getAttribute("normal"), tone = whole.getAttribute("color"), index = whole.getIndex();
  whole.computeBoundingBox();
  const { min, max } = whole.boundingBox ?? new THREE.Box3(), spots: number[] = [], normals: number[] = [], uv: number[] = [];
  for (let k = 0; index && k < index.count; k += 3) {
    const three = [0, 1, 2].map((q) => index.getX(k + q));
    if (three.some((v) => Math.abs(tone.getW(v) - 0.5) > 0.1 || Math.abs(up.getX(v)) < SIDE) || three.every((v) => at.getY(v) < LOW) || three.every((v) => at.getY(v) > HIGH)) continue;
    for (const v of three) {
      const left = at.getX(v) > 0, along = (at.getZ(v) - min.z) / (max.z - min.z);
      spots.push(at.getX(v) + up.getX(v) * OUT, at.getY(v) + up.getY(v) * OUT, at.getZ(v) + up.getZ(v) * OUT);
      normals.push(up.getX(v), up.getY(v), up.getZ(v));
      uv.push(left ? 1 - along : along, (at.getY(v) - LOW) / (HIGH - LOW));
    }
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)).setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ map: drawn(), alphaTest: 0.5, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), "livery", "", "", "", { color_fragment: "ploughed = 0.8;" }), MOST);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  Object.assign(mesh, { name: "livery", frustumCulled: false, receiveShadow: true, count: 0, visible: false });
  scene.add(mesh);
  const place = new THREE.Matrix4(), spot = new THREE.Vector3(), turn = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  return (all) => {
    mesh.count = Math.min(MOST, all.length);
    mesh.visible = mesh.count > 0;
    all.slice(0, MOST).forEach((c, k) => { mesh.setMatrixAt(k, place.compose(spot.set(c.x, c.z + 0.02, -c.y), turn.setFromAxisAngle(y, c.face + Math.PI / 2), one)); });
    mesh.instanceMatrix.needsUpdate = true;
  };
};
