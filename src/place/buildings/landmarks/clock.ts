import * as THREE from "three";
import { float, mix, texture, uv, vec3 } from "three/tsl";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { bars, hands, RINGS } from "./clock-dial.ts";

export interface Dial {
  up: number;
  out: number;
  r: number;
  turn: number;
}
const PLACE: Dial = { up: 63, out: 4.215, r: 2.41, turn: (59.04 * Math.PI) / 180 },
  SIZE = 1024;
let drawn: THREE.DataTexture | null = null;
const drawnFace = () => {
  if (drawn) return drawn;
  const c = document.createElement("canvas"),
    g = c.getContext("2d", { willReadFrequently: true });
  c.width = c.height = SIZE;
  if (!g) throw new Error("no canvas for the clock");
  g.setTransform(SIZE / 2, 0, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  g.strokeStyle = "#fff";
  for (const [r, wide] of Object.values(RINGS)) {
    g.lineWidth = wide;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (const { from, to, wide } of bars()) {
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(...from);
    g.lineTo(...to);
    g.stroke();
  }
  const all = g.getImageData(0, 0, SIZE, SIZE).data,
    one = new Uint8Array(SIZE * SIZE);
  for (let k = 0; k < one.length; k += 1) one[k] = all[k * 4 + 3];
  const t = new THREE.DataTexture(one, SIZE, SIZE, THREE.RedFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  drawn = t;
  return t;
};
const glass = () =>
  Object.assign(
    new Surface("tower clock", () => {
      const metal = texture(drawnFace(), uv()).r,
        far = uv().sub(0.5).length().mul(2),
        warm = vec3(1, 0.74, 0.46);
      return {
        look: "clock",
        pixel: mix(vec3(0.7, 0.74, 0.75), vec3(0.085, 0.08, 0.078), metal) as unknown as ReturnType<typeof vec3>,
        glow: warm
          .mul(metal.oneMinus())
          .mul(mix(float(0.62), float(0.46), far))
          .mul(now.night) as unknown as ReturnType<typeof vec3>,
      };
    }),
    { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 },
  );
const outline = (points: readonly (readonly [number, number])[]) =>
  new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const leaf = (x: number, y: number, r: number) => {
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2);
  return s;
};
const SHORT = [
  outline([
    [-0.035, -0.12],
    [0.035, -0.12],
    [0.03, 0.34],
    [0.012, 0.57],
    [-0.012, 0.57],
    [-0.03, 0.34],
  ]),
  leaf(-0.055, 0.34, 0.045),
  leaf(0.055, 0.34, 0.045),
  leaf(0, 0.4, 0.05),
  leaf(-0.045, 0.13, 0.03),
  leaf(0.045, 0.13, 0.03),
  leaf(0, 0, 0.088),
];
const LONG = [
  outline([
    [-0.034, -0.17],
    [0.034, -0.17],
    [0.03, 0.4],
    [0.014, 0.86],
    [-0.014, 0.86],
    [-0.03, 0.4],
  ]),
  leaf(-0.05, 0.16, 0.03),
  leaf(0.05, 0.16, 0.03),
  leaf(0, 0, 0.07),
];
const cut = (shapes: THREE.Shape[], r: number, at: number, thick: number) =>
  new THREE.ExtrudeGeometry(shapes, { depth: thick, bevelEnabled: false, curveSegments: 6 })
    .scale(r, r, 1)
    .translate(0, 0, at);
export const clock = (
  tower: { x: number; y: number; z: number; turn: number },
  { up, out, r, turn: first }: Dial = PLACE,
) => {
  const all = new THREE.Group(),
    metal = new THREE.MeshStandardMaterial({
      color: "#2f2c2b",
      roughness: 0.6,
      metalness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -16,
    });
  const seats = [0, 1, 2, 3].map((k) => {
    const b = first + (k * Math.PI) / 2;
    return new THREE.Matrix4().makeRotationY(Math.PI / 2 - b).setPosition(Math.cos(b) * out, up, Math.sin(b) * out);
  });
  const many = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(g, m, 4);
    seats.forEach((s, k) => mesh.setMatrixAt(k, s));
    mesh.receiveShadow = true;
    all.add(mesh);
    return mesh;
  };
  many(new THREE.CircleGeometry(r, 64), glass());
  const short = many(cut(SHORT, r, 0.03, 0.03), metal),
    long = many(cut(LONG, r, 0.07, 0.03), metal);
  all.position.set(tower.x, tower.z, -tower.y);
  all.rotation.y = tower.turn;
  all.visible = false;
  let shown = -1;
  const turn = new THREE.Matrix4(),
    place = new THREE.Matrix4();
  const tend = (hour: number) => {
    const minute = Math.floor(hour * 60);
    if (minute === shown) return;
    shown = minute;
    const at = hands(minute / 60);
    for (const [mesh, degrees] of [
      [short, at.hour],
      [long, at.minute],
    ] as const) {
      turn.makeRotationZ((-degrees * Math.PI) / 180);
      seats.forEach((s, k) => mesh.setMatrixAt(k, place.multiplyMatrices(s, turn)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return { all, tend };
};
