import * as THREE from "three";
import { attribute } from "three/tsl";
import { Surface } from "../draw/blocks/surface.ts";
import { block } from "../furniture/forms.ts";
import { TERMINAL_PLAN } from "../parts/terminal.ts";
import { apron, type Item, type Kind } from "./apron.ts";
import { carts } from "./carts.ts";
import bridges from "./bridges.json" with { type: "json" };
import type { Airport } from "./pattern";
import { berthsOf, vehiclesOf } from "./ramp.ts";
import type { Pose } from "./towing.ts";
import { join as joined } from "../draw/shape.ts";

const WHITE = "#d6d6d0",
  YELLOW = "#d9a514",
  GREY = "#7c8084",
  DARK = "#26282a",
  ORANGE = "#e2631c";
type Three = readonly [number, number, number];
const box = (size: Three, at: Three, code: string, lean = 0) => block(size, at, code, 0, [0, 0, lean]);
const wheels = (long: number, wide: number, r = 0.35) =>
  [-1, 1].flatMap((a) => [-1, 1].map((s) => box([r * 2, r * 2, 0.26], [a * long, r, s * wide], DARK)));
const SHAPES: Record<"stairs" | "chock" | "cone", () => THREE.BufferGeometry[]> = {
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
  chock: () => [-0.45, 0.45].flatMap((z) => [-1, 1].map((a) => box([0.22, 0.16, 0.45], [a * 0.16, 0.08, z], YELLOW))),
  cone: () => [
    box([0.46, 0.05, 0.46], [0, 0.03, 0], DARK),
    ...[0.3, 0.22, 0.14, 0.07].map((w, k) => box([w, 0.19, w], [0, 0.14 + k * 0.19, 0], k === 1 ? WHITE : ORANGE)),
  ],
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
export const apronSkin = (): Surface =>
  new Surface("apron gear", () => ({ look: "paint", tone: attribute<"vec4">("dye", "vec4").rgb.pow(2.2) }));
export const gear = (scene: THREE.Scene, port: Airport, ground: (x: number, y: number) => number | null) => {
  const berths = berthsOf([...port.parked, ...port.seats]),
    lines = port.ways
      .flat(2)
      .flatMap((w) => Array.from({ length: w.length / 2 - 1 }, (_, k) => w.slice(2 * k, 2 * k + 4))),
    items = apron(berths, { bridges, walls: TERMINAL_PLAN, lines }),
    skin = apronSkin(),
    group = Object.assign(new THREE.Group(), { name: "apron gear" }),
    place = new THREE.Matrix4(),
    spin = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const put = (kind: string, shape: THREE.BufferGeometry, own: readonly Pick<Item, "x" | "y" | "turn">[]): void => {
    const mesh = new THREE.InstancedMesh(shape, skin, own.length);
    own.forEach(({ x, y, turn }, k) =>
      mesh.setMatrixAt(k, place.compose(at.set(x, ground(x, y) ?? 0, -y), spin.setFromAxisAngle(up, turn), one)),
    );
    mesh.computeBoundingSphere();
    Object.assign(mesh, { name: `apron ${kind}`, castShadow: true, receiveShadow: true });
    group.add(mesh);
  };
  for (const [kind, parts] of Object.entries(SHAPES))
    put(
      kind,
      joined(parts()),
      items.filter((i) => i.kind === (kind as Kind)),
    );
  scene.add(group);
  const solid = new Map(items.filter((i) => i.kind === "train" || i.kind === "stairs").map((i) => [i, boxOf(i)])),
    solids = [...solid.values()],
    luggage = carts(
      scene,
      skin,
      items.filter((i) => i.kind === "train"),
      ground,
    );
  return {
    solids,
    spots: vehiclesOf(items),
    show: (away: number, tug: Pose | null = null): void => {
      group.visible = away < 2500;
      const left = luggage.show(away < 2500, tug),
        box = left && solid.get(left);
      if (box && solids.includes(box)) solids.splice(solids.indexOf(box), 1);
    },
  };
};
