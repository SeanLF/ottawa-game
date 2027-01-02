import * as THREE from "three";
import shapes from "../../../public/trees/shapes.json" with { type: "json" };
import type { GunId } from "../../play/games/zombies/guns.ts";
import rides from "../../play/player/rides.json" with { type: "json" };
import loads from "../carried-loads/loads.json" with { type: "json" };
import type { Exhibit } from "./layout.ts";
import { sized } from "./sized.ts";
import { centred, type Source } from "./source.ts";

const GUNS: GunId[] = ["pistol", "rifle", "shotgun", "seeder"];
const ride = async (id: keyof typeof rides): Promise<THREE.Object3D> => {
  const [{ drawers }, { rows }] = await Promise.all([
      import("../../play/rides/index.ts"),
      import("../../play/player/move.ts"),
    ]),
    group = new THREE.Group(),
    row = rows[id as "bike"],
    draw = await drawers[row.draw](group as unknown as THREE.Scene, row);
  draw(0, {
    x: 0,
    y: 0,
    z: 0,
    face: 0,
    lean: 0,
    ahead: 0,
    down: 0,
    jolt: 0,
    nod: 0,
    beat: 0,
    stop: 0,
    on: null,
    bend: 0,
    line: 0,
    rise: 0,
    under: () => 0,
  } as never);
  return centred(group);
};
const logs = async (): Promise<THREE.Object3D> => {
  const { pile } = await import("../carried-loads/load-piles.ts"),
    group = new THREE.Group(),
    row = loads.loads["timber-truck"] as never,
    places = [5, 4, 3].flatMap((many, high) =>
      Array.from({ length: many }, (_, k) => ({
        place: new THREE.Matrix4()
          .makeRotationY(Math.PI / 2)
          .scale(new THREE.Vector3(0.2, 0.2, 2.4))
          .setPosition(0, 0.2 + high * 0.35, (k - (many - 1) / 2) * 0.4),
        tone: k,
      })),
    );
  pile(group as unknown as THREE.Scene, row).draws(places, true);
  return centred(group);
};
const painted = (geometry: THREE.BufferGeometry): THREE.Mesh =>
  new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
const gun = async (id: GunId): Promise<THREE.Object3D> => {
  const { gunShape } = await import("../../play/games/zombies/weapon-models.ts");
  return centred(
    new THREE.Mesh(
      await gunShape(id),
      new THREE.MeshStandardMaterial({ color: 0x5a5d61, roughness: 0.4, metalness: 0.6 }),
    ),
  );
};
const tin = async (which: "aid" | "rounds" | "crate"): Promise<THREE.Object3D> => {
  const shapes = await import("../../play/games/zombies/supply-crates.ts");
  return centred(painted(shapes[which]()));
};
const bloom = async (): Promise<THREE.Object3D> => {
  const { stalk, heart, petals } = await import("../../play/games/zombies/flower-burst.ts"),
    group = new THREE.Group();
  group.add(painted(stalk()), painted(heart()), painted(petals()));
  return centred(group);
};
const marker = async (): Promise<THREE.Object3D> => {
  const { marker: make } = await import("../../play/games/objective-marker.ts"),
    group = new THREE.Group();
  make(group as unknown as THREE.Scene, "#c8202c").show({ x: 0, y: 0, name: "Flag" } as never, () => 0);
  return centred(group, true);
};
const embassy = async (): Promise<THREE.Object3D> => {
  const [{ flagpoles }, { flagCountries, flagRows, setFlagRow }] = await Promise.all([
      import("../../place/buildings/embassies/index.ts"),
      import("../../base/drawing/shader-nodes/flag.ts"),
    ]),
    many = 5,
    { cloth, poles, flags } = flagpoles(many),
    group = new THREE.Group(),
    at = new THREE.Matrix4();
  for (let k = 0; k < many; k += 1) {
    at.makeTranslation(k * 3.2, 0, 0);
    poles.setMatrixAt(k, at);
    flags.setMatrixAt(k, at);
    setFlagRow(cloth, k, { ...flagRows.embassy, country: flagCountries[k % flagCountries.length] });
  }
  cloth.attributes.flag.needsUpdate = true;
  cloth.attributes.dye.needsUpdate = true;
  group.add(poles, flags);
  return centred(group, true);
};
const stair = async (): Promise<THREE.Object3D> => {
  const [{ stairs }, { flight }] = await Promise.all([
      import("../../place/ground/stairs/index.ts"),
      import("../../place/ground/stairs/stair-flight.ts"),
    ]),
    group = new THREE.Group(),
    far = -90000;
  stairs(group, [flight({ id: 1, wide: 2.4, sort: 0, n: 14, at: [far, far, 0, 0, far + 6, far, 2.2, 2.2] })]);
  return centred(group);
};
const hill = async (): Promise<THREE.Object3D> => {
  const [{ strung }, { treeOf }] = await Promise.all([
      import("../../place/street/festive-lights/index.ts"),
      import("../../place/nature/plants/tree-beds.ts"),
    ]),
    tall = 8,
    wide = tall * shapes.maple.wide,
    group = await treeOf("maple", tall, wide);
  group.add(strung([[0, 0, 0, tall, wide]]));
  return group;
};

const policeDrone = async (): Promise<THREE.Object3D> => {
  const { looks } = await import("../../play/police/drones.ts"),
    [whole] = looks(new THREE.Group() as unknown as THREE.Scene).all;
  whole.visible = true;
  return centred(whole);
};
const shield = async (): Promise<THREE.Object3D> => {
  const { shields } = await import("../../play/police/shields.ts"),
    group = new THREE.Group();
  shields(group as unknown as THREE.Scene)([{ x: 0, y: 0, z: 0, face: 0, size: 1 } as never]);
  return centred(group);
};
const sidearm = async (): Promise<THREE.Object3D> => {
  const { sidearms } = await import("../../play/police/sidearms.ts"),
    group = new THREE.Group();
  await sidearms(group as unknown as THREE.Scene, { learn: async () => {} } as never);
  const pistols = group.getObjectByName("sidearms") as THREE.InstancedMesh;
  pistols.setMatrixAt(0, new THREE.Matrix4());
  pistols.count = 1;
  pistols.visible = true;
  return centred(pistols);
};

interface Entry {
  key: string;
  name: string;
  make: () => Promise<THREE.Object3D>;
}
const entry = (key: string, name: string, make: () => Promise<THREE.Object3D>): Entry => ({ key, name, make });
const ENTRIES: Entry[] = [
  ...Object.entries(rides).flatMap(([id, row]) =>
    "draw" in row && row.draw !== "none" && !("found" in row)
      ? [entry(`ride-${id}`, `${row.label.toLowerCase()} to ride`, () => ride(id as keyof typeof rides))]
      : [],
  ),
  entry("logs", "pile of loaded logs", logs),
  ...GUNS.map((id) => entry(`gun-${id}`, `${id} of the zombie game`, () => gun(id))),
  entry("tin-aid", "first aid tin", () => tin("aid")),
  entry("tin-rounds", "ammunition tin", () => tin("rounds")),
  entry("tin-supplies", "supply crate", () => tin("crate")),
  entry("bloom", "flower of the zombie game", bloom),
  entry("marker", "game marker flag", marker),
  entry("embassy", "embassy flagpoles", embassy),
  entry("stair", "outdoor stair", stair),
  entry("hill-lights", "hill lights", hill),
  entry("police-drone", "police drone", policeDrone),
  entry("shield", "police shield", shield),
  entry("sidearm", "police sidearm", sidearm),
];

export const ridesSource: Source = {
  name: "rides",
  list: async () =>
    ENTRIES.map(
      ({ key, name }): Exhibit =>
        sized({
          id: `rides:${key}`,
          name,
          kind: key,
          group: "Play and sport",
          source: "rides",
        }),
    ),
  make: async (id) => {
    const found = ENTRIES.find((one) => `rides:${one.key}` === id);
    if (!found) throw new Error(`no ride or gear ${id}`);
    return found.make();
  },
};
