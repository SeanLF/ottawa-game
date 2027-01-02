import * as THREE from "three";
import data from "./items.json" with { type: "json" };
import { insideSource } from "./items-inside.ts";
import type { Exhibit } from "./items-layout.ts";
import { FRONT_EAST, type Source, visibleBox } from "./items-source.ts";

const FOLDER = "/models/indoor-candidates-2/";
const GROUP = "Indoor candidates",
  FROM = { ours: "ours", abo: "Amazon", polyhaven: "Poly Haven" };

export interface Candidate {
  kind: string;
  from: keyof typeof FROM;
  n?: number;
  ours?: string;
  file?: string;
  size: [number, number, number];
  up: number;
  turn: number;
}

export const fitted = (model: THREE.Object3D, { size, up, turn }: Candidate): THREE.Group => {
  const spun = new THREE.Group(),
    sized = new THREE.Group(),
    group = new THREE.Group();
  spun.rotation.y = THREE.MathUtils.degToRad(turn);
  spun.add(model);
  sized.add(spun);
  const box = visibleBox(sized),
    has = box.getSize(new THREE.Vector3()),
    scale = Math.min(size[1] / has.y, Math.max(size[0], size[2]) / Math.max(has.x, has.z)),
    centre = box.getCenter(new THREE.Vector3());
  sized.scale.setScalar(scale);
  sized.position.set(-centre.x * scale, up - box.min.y * scale, -centre.z * scale);
  group.add(sized);
  group.userData.foot = 0;
  return group;
};

const nth = (n = 1, gap = " "): string => (n > 1 ? `${gap}${n}` : "");
const idOf = ({ kind, from, n }: Candidate): string => `candidate:${kind}:${from}${nth(n, ":")}`;

export const exhibitOf = (row: Candidate): Exhibit => ({
  id: idOf(row),
  name: `${row.kind.replaceAll("_", " ")}, ${FROM[row.from]}${nth(row.n)}`,
  kind: row.kind,
  group: GROUP,
  source: "candidate",
  radius: Math.max(data.label.width, row.size[0], row.size[2]) / 2,
  height: row.up + row.size[1],
});

let rows: Promise<Candidate[]> | null = null;
const read = (): Promise<Candidate[]> =>
  (rows ??= fetch(`${FOLDER}index.json`, { cache: "no-cache" }).then(
    (answer) => (answer.ok ? (answer.json() as Promise<Candidate[]>) : []),
    () => [],
  ));

const load = async (file: string): Promise<THREE.Object3D> => {
  const [{ MeshoptDecoder }, { GLTFLoader }] = await Promise.all([
    import("three/addons/libs/meshopt_decoder.module.js"),
    import("three/addons/loaders/GLTFLoader.js"),
  ]);
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(FOLDER + file)).scene;
};

export const candidateSource: Source = {
  name: "candidate",
  front: FRONT_EAST,
  list: async () => (await read()).map(exhibitOf),
  make: async (id) => {
    const row = (await read()).find((one) => idOf(one) === id);
    if (!row) throw new Error(`no candidate ${id}`);
    if (row.ours) return insideSource.make(row.ours);
    return fitted(await load(row.file!), row);
  },
};
