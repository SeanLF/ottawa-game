import * as THREE from "three";
import crews from "../events/ribs/crews.json" with { type: "json" };
import { centred } from "./items-source.ts";

const nothing = (): number => 0;
const barrier = async (many: number): Promise<THREE.Object3D> => {
  const { barriers } = await import("../events/mass/bars.ts");
  return centred(barriers(Array.from({ length: many }, (_, k) => [k * 2.5, 0, 0, 0] as const)), true);
};
const carving = async (name: string): Promise<THREE.Object3D> => {
  const [{ carvings }, { SNOW }] = await Promise.all([
      import("../events/ice/index.ts"),
      import("../events/ice/plinths.ts"),
    ]),
    group = new THREE.Group(),
    all = await carvings(group);
  all.show([{ name, x: 0, y: 0, z: SNOW, turn: 0 }]);
  all.step(0, 0);
  for (const one of group.children) one.visible = true;
  return centred(group, true);
};
const flag = async (): Promise<THREE.Object3D> => {
  const { flags } = await import("../events/flags.ts"),
    group = new THREE.Group(),
    all = await flags(group);
  all.begin();
  all.put(0, 0, 2, 1.2, 2, 0, 0, 1, 1);
  return centred(group, true);
};
const cloth = async (crew: number): Promise<THREE.Object3D> => {
  const { cloths } = await import("../events/ribs/cloths.ts"),
    group = new THREE.Group();
  (await cloths(group)).show([{ x: 0, y: 0, z: 0, turn: 0, crew }]);
  return centred(group);
};
const worn = async (row: number): Promise<THREE.Object3D> => {
  const { worn: wearing } = await import("../events/worn.ts"),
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
  const { tools } = await import("../events/ice/tools.ts"),
    group = new THREE.Group();
  tools(group).put(new THREE.Vector3(-0.15, 0, 0), new THREE.Vector3(0.15, 0, 0), 0, 0);
  return centred(group);
};
const sledge = async (): Promise<THREE.Object3D> => {
  const { sheet, SHEETS } = await import("../events/slides/look.ts");
  return centred(new THREE.Mesh(sheet(), new THREE.MeshStandardMaterial({ color: SHEETS[0], side: THREE.DoubleSide })));
};
const chalk = async (): Promise<THREE.Object3D> => {
  const { marks } = await import("../events/tug/index.ts");
  return centred(new THREE.Mesh(marks(nothing), new THREE.MeshStandardMaterial({ vertexColors: true })), true);
};

export interface Extra {
  name: string;
  label: string;
  radius: number;
  height: number;
  make: () => Promise<THREE.Object3D>;
}
const extra = (
  name: string,
  label: string,
  radius: number,
  height: number,
  make: () => Promise<THREE.Object3D>,
): Extra => ({ name, label, radius, height, make });
export const FESTIVAL: Extra[] = [
  extra("barrier", "road closure barrier", 1.3, 1.1, () => barrier(1)),
  extra("barrier_line", "street closed by barriers", 6.3, 1.1, () => barrier(5)),
  extra("flag", "festival flag", 0.8, 2.6, flag),
  extra("red_cap", "red maple leaf cap", 0.3, 0.3, () => worn(1)),
  extra("white_cap", "white maple leaf cap", 0.3, 0.3, () => worn(2)),
  extra("foam_hat", "foam hat", 0.4, 0.6, () => worn(3)),
  extra("cape", "flag over the shoulders", 0.6, 1.1, () => worn(4)),
  ...crews.crews.map((_, k) => extra(`rib_banner_${k + 1}`, `rib stall banner ${k + 1}`, 3, 4, () => cloth(k))),
  extra("carving_tools", "ice carver's chisel and mallet", 0.3, 0.4, chisel),
  extra("sledge", "slide sled sheet", 0.7, 0.3, sledge),
  extra("tug_lines", "tug of war lines", 9, 0.1, chalk),
];
export const carved = carving;
