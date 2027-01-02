import * as THREE from "three";
import { attribute } from "three/tsl";
import { topOf } from "../../base/drawing/geometry-height.ts";
import { Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { join as joined } from "../../base/drawing/shape.ts";
import { TERMINAL_PLAN } from "../../place/buildings/landmarks/terminal.ts";
import { block } from "../../place/street/furniture/shape-primitives.ts";
import type { Airport } from "./airport-schedule.ts";
import { apron, type Item, type Kind } from "./apron-layout.ts";
import { carts } from "./baggage-trains.ts";
import bridges from "./bridges.json" with { type: "json" };
import { berthsOf, vehiclesOf } from "./ground-service.ts";
import type { Pose } from "./tow-chain.ts";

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
const boxOf = ({ x, y, turn, long, wide }: Item, z: number, tall: number) => ({
  x,
  y,
  z,
  tall,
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
  const shapes = { stairs: joined(SHAPES.stairs()), chock: joined(SHAPES.chock()), cone: joined(SHAPES.cone()) };
  for (const [kind, shape] of Object.entries(shapes))
    put(
      kind,
      shape,
      items.filter((i) => i.kind === (kind as Kind)),
    );
  scene.add(group);
  const luggage = carts(
      scene,
      skin,
      items.filter((i) => i.kind === "train"),
      ground,
    ),
    tops: Partial<Record<Kind, number>> = { train: luggage.top, stairs: topOf(shapes.stairs) },
    solid = new Map(
      items.flatMap((i) => {
        const top = tops[i.kind];
        return top === undefined ? [] : [[i, boxOf(i, ground(i.x, i.y) ?? 0, top)] as const];
      }),
    ),
    solids = [...solid.values()];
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
