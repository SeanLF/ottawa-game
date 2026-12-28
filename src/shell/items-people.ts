import * as THREE from "three";
import type { Exhibit } from "./items-layout.ts";
import { FRONT_EAST, type Source } from "./items-source.ts";

const NAMES = [
  ["ordinary", "Ordinary person"],
  ["police", "Police officer"],
  ["mountie", "Mountie"],
  ["zombie-grown", "Zombie, grown"],
  ["zombie-child", "Zombie, child"],
  ["pram", "Someone with a pram"],
] as const;

const makePerson = async (what: string): Promise<THREE.Object3D> => {
  const [{ company }, { me }] = await Promise.all([import("../people/bodies.ts"), import("../core/core.ts")]),
    scene = new THREE.Scene(),
    crew = await company(scene),
    find = (test: (id: string) => boolean) => crew.list.findIndex((one) => test(one.id));
  const mountie = what === "mountie" ? await crew.hire("Male_Adult_12", "serge-3") : "",
    kind = mountie
      ? crew.all.findIndex((one) => one.id === mountie)
      : find((id) => (what === "zombie-child" ? /_Child_/.test(id) : /_Adult_/.test(id)));
  if (kind < 0) throw new Error(`no person for ${what}`);
  const act = crew.list[kind]?.acts.walk ?? [0, 1, 1, 0],
    pram = what === "pram",
    zombie = what.startsWith("zombie"),
    x = me.x,
    y = me.y;
  crew.begin();
  crew.put(kind, x, y, 0, 0, 1, pram ? (crew.list[kind]?.acts.pram ?? act) : act, 1, 0, zombie ? 1 : 0);
  const outer = new THREE.Group();
  outer.add(scene);
  scene.position.set(-x, 0, y);
  return outer;
};

export const personSource: Source = {
  name: "person",
  front: FRONT_EAST,
  list: async () =>
    NAMES.map(
      ([kind, name]): Exhibit => ({
        id: `person:${kind}`,
        name,
        kind,
        group: "People",
        source: "person",
        height: 1.8,
        radius: 0.6,
      }),
    ),
  make: async (id) => {
    const what = id.slice("person:".length);
    if (!NAMES.some(([kind]) => kind === what)) throw new Error(`no person ${id}`);
    return makePerson(what);
  },
};
