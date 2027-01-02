import * as THREE from "three";
import crews from "../../life/events/rib-fest/crews.json" with { type: "json" };
import { centred } from "./source.ts";

const nothing = (): number => 0;
const barrier = async (many: number): Promise<THREE.Object3D> => {
  const { barriers } = await import("../../life/events/crowd-days/crowd-barriers.ts");
  return centred(barriers(Array.from({ length: many }, (_, k) => [k * 2.5, 0, 0, 0] as const)), true);
};
const carving = async (name: string): Promise<THREE.Object3D> => {
  const [{ carvings }, { SNOW }] = await Promise.all([
      import("../../life/events/ice/index.ts"),
      import("../../life/events/ice/snow-plinths.ts"),
    ]),
    group = new THREE.Group(),
    all = await carvings(group);
  all.show([{ name, x: 0, y: 0, z: SNOW, turn: 0 }]);
  all.step(0, 0);
  for (const one of group.children) one.visible = true;
  return centred(group, true);
};
const flag = async (): Promise<THREE.Object3D> => {
  const { flags } = await import("../../life/events/flags.ts"),
    group = new THREE.Group(),
    all = await flags(group);
  all.begin();
  all.put(0, 0, 0, 1.2, 2, 0, 0, 1, 0.1);
  return centred(group, true);
};
const cloth = async (crew: number): Promise<THREE.Object3D> => {
  const { cloths } = await import("../../life/events/rib-fest/banners.ts"),
    group = new THREE.Group();
  (await cloths(group)).show([{ x: 0, y: 0, z: 0, turn: 0, crew }]);
  return centred(group);
};
const worn = async (row: number): Promise<THREE.Object3D> => {
  const { worn: wearing } = await import("../../life/events/worn-flags.ts"),
    group = new THREE.Group(),
    all = await wearing(group, {
      neck: () => [0, 1.5, 0],
      skull: () => ({ at: [0, 0.12, 0] }),
      bone: (_kind: number, _which: number, _act: ArrayLike<number>, into: THREE.Matrix4) => {
        into.identity();
        return true;
      },
    } as never);
  all.put(row, 0, [0, 0, 0, 0], new THREE.Matrix4());
  return centred(group);
};
const chisel = async (): Promise<THREE.Object3D> => {
  const { tools } = await import("../../life/events/ice/carving-tools.ts"),
    group = new THREE.Group();
  tools(group).put(new THREE.Vector3(-0.15, 0, 0), new THREE.Vector3(0.15, 0, 0), 0, 0);
  return centred(group);
};
const sledge = async (): Promise<THREE.Object3D> => {
  const { sheet, SHEETS } = await import("../../life/events/snow-slides/look.ts");
  return centred(new THREE.Mesh(sheet(), new THREE.MeshStandardMaterial({ color: SHEETS[0], side: THREE.DoubleSide })));
};
const chalk = async (): Promise<THREE.Object3D> => {
  const { marks } = await import("../../life/events/tug-of-war/index.ts");
  return centred(new THREE.Mesh(marks(nothing), new THREE.MeshStandardMaterial({ vertexColors: true })), true);
};

export interface Extra {
  name: string;
  label: string;
  make: () => Promise<THREE.Object3D>;
}
const extra = (name: string, label: string, make: () => Promise<THREE.Object3D>): Extra => ({ name, label, make });
export const FESTIVAL: Extra[] = [
  extra("barrier", "road closure barrier", () => barrier(1)),
  extra("barrier_line", "street closed by barriers", () => barrier(5)),
  extra("flag", "festival flag", flag),
  extra("red_cap", "red maple leaf cap", () => worn(1)),
  extra("white_cap", "white maple leaf cap", () => worn(2)),
  extra("foam_hat", "foam hat", () => worn(3)),
  extra("cape", "flag over the shoulders", () => worn(4)),
  ...crews.crews.map((_, k) => extra(`rib_banner_${k + 1}`, `rib stall banner ${k + 1}`, () => cloth(k))),
  extra("carving_tools", "ice carver's chisel and mallet", chisel),
  extra("sledge", "slide sled sheet", sledge),
  extra("tug_lines", "tug of war lines", chalk),
];
export const carved = carving;
