import * as THREE from "three";
import { attribute } from "three/tsl";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Surface } from "../draw/blocks/surface.ts";
import { block, joined } from "../furniture/forms.ts";
import { modelOf } from "../packed/binary";
import { TERMINAL_PLAN } from "../parts/terminal.ts";
import { flat } from "../traffic/wheels";
import { apron, type Item, type Kind } from "./apron.ts";
import bridges from "./bridges.json" with { type: "json" };
import { KINDS } from "./hull.ts";
import type { Airport } from "./pattern";

const WHITE = "#d6d6d0",
  YELLOW = "#d9a514",
  GREY = "#7c8084",
  DARK = "#26282a",
  ORANGE = "#e2631c",
  CASES = ["#33404f", "#6b4a3a", "#8c8f92", "#2c2c2e"];
type Three = readonly [number, number, number];
const box = (size: Three, at: Three, code: string, lean = 0) => block(size, at, code, 0, [0, 0, lean]);
const wheels = (long: number, wide: number, r = 0.35) =>
  [-1, 1].flatMap((a) => [-1, 1].map((s) => box([r * 2, r * 2, 0.26], [a * long, r, s * wide], DARK)));
const cart = (x: number, curtain: boolean) => [
  box([2.7, 0.16, 1.8], [x, 0.62, 0], GREY),
  box([0.6, 0.08, 0.1], [x + 1.65, 0.55, 0], DARK),
  ...[-1.3, 1.3].flatMap((dx) => [-0.85, 0.85].map((z) => box([0.08, 1.2, 0.08], [x + dx, 1.3, z], YELLOW))),
  box([2.75, 0.08, 1.85], [x, 1.94, 0], WHITE),
  ...wheels(0.9, 0.8, 0.28).map((w) => w.translate(x, 0, 0)),
  ...(curtain
    ? [box([2.55, 1.1, 1.82], [x, 1.33, 0], GREY)]
    : [-0.8, 0, 0.8].flatMap((dx, k) => [
        box([0.7, 0.55, 1.3], [x + dx, 0.98, 0.1 * (k - 1)], CASES[k]),
        box([0.65, 0.4, 0.8], [x + dx, 1.46, -0.15 * (k - 1)], CASES[k + 1]),
      ])),
];
const SHAPES: Record<Exclude<Kind, "truck">, () => THREE.BufferGeometry[]> = {
  train: () => [
    box([2.6, 0.7, 1.5], [5.3, 0.75, 0], WHITE),
    box([0.9, 0.5, 1.5], [6.1, 1.3, 0], YELLOW),
    box([0.1, 1, 1.4], [4.3, 1.55, 0], DARK),
    box([1.4, 0.08, 1.5], [4.9, 2.08, 0], WHITE),
    ...wheels(0.85, 0.72).map((w) => w.translate(5.3, 0, 0)),
    ...cart(2.1, false),
    ...cart(-1.3, true),
    ...cart(-4.9, false),
  ],
  belt: () => [
    box([5.4, 0.55, 1.9], [-0.9, 0.75, 0], WHITE),
    box([7.8, 0.22, 1.1], [0.2, 1.9, 0], DARK, 0.2),
    ...[-0.62, 0.62].map((z) => box([7.8, 0.18, 0.08], [0.2, 2.1, z], YELLOW, 0.2)),
    box([0.16, 0.9, 0.9], [-2.4, 1.2, 0], GREY),
    box([0.16, 1.5, 0.9], [1.4, 1.6, 0], GREY),
    box([0.9, 0.9, 0.6], [1.2, 1.4, 0.85], YELLOW),
    ...[0.4, 1.6].map((x) => box([0.6, 0.4, 0.5], [x - 0.6, x * 0.2 + 1.82, 0], CASES[x > 1 ? 1 : 0], 0.2)),
    ...wheels(2, 0.95, 0.4).map((w) => w.translate(-0.9, 0, 0)),
  ],
  stairs: () => [
    box([3, 0.6, 2], [-1.6, 0.8, 0], WHITE),
    ...Array.from({ length: 12 }, (_, k) => box([0.42, 0.14, 1.4], [-2.6 + k * 0.42, 0.9 + k * 0.23, 0], GREY)),
    box([1.2, 0.16, 1.6], [2.6, 3.55, 0], GREY),
    ...[-0.75, 0.75].flatMap((z) => [
      box([5.6, 0.5, 0.08], [-0.3, 2.65, z], WHITE, 0.5),
      box([1.2, 0.9, 0.08], [2.6, 4.05, z], WHITE),
      box([0.14, 2.6, 0.14], [1.9, 2, z], GREY),
    ]),
    ...wheels(2.3, 0.95, 0.4),
  ],
  power: () => [
    box([2.3, 1.1, 1.5], [-0.1, 0.95, 0], YELLOW),
    box([2, 0.1, 1.3], [-0.1, 1.55, 0], GREY),
    box([0.7, 0.5, 0.05], [-0.4, 1, 0.77], DARK),
    box([0.9, 0.08, 0.1], [1.45, 0.5, 0], DARK),
    ...wheels(0.8, 0.75, 0.3),
  ],
  chock: () => [-0.45, 0.45].flatMap((z) => [-1, 1].map((a) => box([0.22, 0.16, 0.45], [a * 0.16, 0.08, z], YELLOW))),
  cone: () => [
    box([0.46, 0.05, 0.46], [0, 0.03, 0], DARK),
    ...[0.3, 0.22, 0.14, 0.07].map((w, k) => box([w, 0.19, w], [0, 0.14 + k * 0.19, 0], k === 1 ? WHITE : ORANGE)),
  ],
};
const truck = async (): Promise<THREE.BufferGeometry> => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    g = flat((await modelOf(loader, "/models/rides/truck-near.glb?4")).scene, []),
    had = g.getAttribute("color"),
    white = new THREE.Color(WHITE).convertLinearToSRGB(),
    dye = new Float32Array(had.count * 4);
  for (let k = 0; k < had.count; k += 1) {
    const body = Math.abs(had.getW(k) - 0.5) < 0.1;
    dye.set(
      body
        ? [white.r, white.g, white.b, 1]
        : [had.getX(k), had.getY(k), had.getZ(k)].map((v) => v ** (1 / 2.2)).concat(1),
      k * 4,
    );
  }
  g.setAttribute("dye", new THREE.BufferAttribute(dye, 4));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(had.count * 2), 2));
  for (const name of ["color", "gear", "joint"]) g.deleteAttribute(name);
  return g.rotateY(Math.PI / 2);
};
const boxOf = ({ x, y, turn, long, wide }: Item) => ({
  x,
  y,
  dx: Math.cos(turn),
  dy: Math.sin(turn),
  front: long / 2,
  rear: -long / 2,
  wide: wide / 2,
});
export const gear = (scene: THREE.Scene, port: Airport, ground: (x: number, y: number) => number | null) => {
  const berths = [...port.parked, ...port.seats].map(([x, y, turn]) => ({
      x,
      y,
      turn,
      long: 2 * KINDS[0].long,
      span: 2 * KINDS[0].wing[1][1],
    })),
    lines = port.ways
      .flat(2)
      .flatMap((w) => Array.from({ length: w.length / 2 - 1 }, (_, k) => w.slice(2 * k, 2 * k + 4))),
    items = apron(berths, { bridges, walls: TERMINAL_PLAN, lines }),
    skin = new Surface("apron gear", () => ({ look: "paint", tone: attribute<"vec4">("dye", "vec4").rgb.pow(2.2) })),
    group = Object.assign(new THREE.Group(), { name: "apron gear" }),
    place = new THREE.Matrix4(),
    spin = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const put = (kind: Kind, shape: THREE.BufferGeometry): void => {
    const own = items.filter((i) => i.kind === kind),
      mesh = new THREE.InstancedMesh(shape, skin, own.length);
    own.forEach(({ x, y, turn }, k) =>
      mesh.setMatrixAt(k, place.compose(at.set(x, ground(x, y) ?? 0, -y), spin.setFromAxisAngle(up, turn), one)),
    );
    mesh.computeBoundingSphere();
    Object.assign(mesh, { name: `apron ${kind}`, castShadow: true, receiveShadow: true });
    group.add(mesh);
  };
  for (const [kind, parts] of Object.entries(SHAPES)) put(kind as Kind, joined(parts()));
  truck()
    .then((shape) => put("truck", shape))
    .catch((e: unknown) => console.warn("no apron truck", String(e)));
  scene.add(group);
  return {
    solids: items.filter((i) => i.kind !== "cone" && i.kind !== "chock").map(boxOf),
    show: (away: number): void => {
      group.visible = away < 2500;
    },
  };
};
