import * as THREE from "three";
import { boards } from "../player/calls";

const SIZE = 256,
  RIM = 0.9,
  THICK = 0.012,
  ARM = 0.2,
  SWINGS = 0.9;
const face = (): THREE.CanvasTexture => {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = SIZE;
  const c = sheet.getContext("2d");
  if (!c) throw new Error("no sheet for the stop sign");
  const eight = (r: number): void => {
    c.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = ((k + 0.5) * Math.PI) / 4;
      c.lineTo((SIZE / 2) * (1 + r * Math.cos(a)), (SIZE / 2) * (1 + r * Math.sin(a)));
    }
    c.closePath();
    c.fill();
  };
  c.fillStyle = "#f4f4f2";
  eight(1);
  c.fillStyle = "#b3121b";
  eight(RIM);
  c.fillStyle = "#f4f4f2";
  c.font = `700 ${SIZE * 0.32}px "Helvetica Neue", Arial, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("STOP", SIZE / 2, SIZE * 0.52, SIZE * 0.78);
  const t = new THREE.CanvasTexture(sheet);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
/** Takes the stiff sign off the model that he drives: its corners go into the body, where nobody sees them. */
export const tucked = (g: THREE.BufferGeometry, model: string): void => {
  const board = boards[model],
    at = g.getAttribute("position");
  if (!board) return;
  const [low, high] = board.painted;
  for (let k = 0; k < at.count; k += 1)
    if ([at.getX(k), at.getY(k), at.getZ(k)].every((v, q) => v > low[q] && v < high[q]))
      at.setXYZ(k, 0, low[1], low[2]);
  at.needsUpdate = true;
};
/** The stop sign on the driver's side of a school bus. It lies against the side and swings out across the road. */
export const stopsign = (scene: THREE.Scene) => {
  const plate = new THREE.CircleGeometry(1, 8, Math.PI / 8),
    sign = new THREE.MeshStandardMaterial({ map: face(), roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.12 }),
    bar = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.6 }),
    whole = new THREE.Group(),
    hinge = new THREE.Group(),
    front = new THREE.Mesh(plate, sign),
    back = new THREE.Mesh(plate, sign),
    arm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.03), bar);
  sign.emissiveMap = sign.map;
  back.rotation.y = Math.PI;
  hinge.add(front, back, arm);
  whole.add(hinge);
  whole.matrixAutoUpdate = false;
  whole.visible = false;
  scene.add(whole);
  let open = 0;
  return (dt: number, place: THREE.Matrix4 | null, model: string, out: boolean): void => {
    const board = boards[model];
    if (!place || !board) {
      whole.visible = false;
      open = 0;
      return;
    }
    open = THREE.MathUtils.clamp(open + (out ? dt : -dt) / SWINGS, 0, 1);
    const [x, y, z] = board.hinge,
      r = board.size;
    front.scale.setScalar(r);
    back.scale.setScalar(r);
    front.position.set(ARM + r, 0, THICK);
    back.position.set(ARM + r, 0, -THICK);
    arm.scale.x = ARM;
    arm.position.x = ARM / 2;
    hinge.position.set(x, y, z);
    hinge.rotation.y = ((1 - open * open * (3 - 2 * open)) * Math.PI) / 2;
    hinge.updateMatrix();
    whole.matrix.copy(place);
    whole.matrixWorldNeedsUpdate = true;
    whole.visible = true;
  };
};
