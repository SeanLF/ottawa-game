import * as THREE from "three";
import type { Node } from "three/webgpu";
import { texture, uniform } from "three/tsl";
import type { Floor } from "../contracts/paving.ts";
import { LAID } from "./paving-look.ts";
import { type Scan, scan } from "./sets.ts";

type F = Node<"float">;
const TAR = { wide: 3, tint: [0.088, 0.086, 0.08] },
  tar = scan("asphalt"),
  flags = scan("flags"),
  share = uniform(0),
  road = {
    c: texture(tar.c),
    n: texture(tar.n),
    wide: uniform(TAR.wide),
    tint: uniform(new THREE.Vector3(...TAR.tint)),
    mean: uniform(new THREE.Vector3(...tar.mean)),
  },
  walk = {
    c: texture(flags.c),
    n: texture(flags.n),
    wide: uniform(LAID.flags[1]),
    tint: uniform(new THREE.Vector3(...LAID.flags[2])),
    mean: uniform(new THREE.Vector3(...flags.mean)),
  },
  lined = uniform(1);
export const floors = { road, walk, share: share as unknown as F, lined: lined as unknown as F };
const put = (at: { c: { value: THREE.Texture }; n: { value: THREE.Texture } }, skin: Scan): void => {
  at.c.value = skin.c;
  at.n.value = skin.n;
};
let now: Floor | null | undefined;
export const setFloor = (floor: Floor | null): void => {
  if (floor === now) return;
  now = floor;
  share.value = floor ? 1 : 0;
  lined.value = floor ? 0 : 1;
  const [name, wide, tint] = floor ? LAID[floor.road] : (["asphalt", TAR.wide, TAR.tint] as const),
    skin = scan(name);
  put(road, skin);
  road.wide.value = wide;
  road.tint.value.fromArray(tint).multiplyScalar(floor?.shade[0] ?? 1);
  road.mean.value.fromArray(skin.mean);
  if (!floor) return;
  const [under, span, shade] = LAID[floor.walk],
    stone = scan(under);
  put(walk, stone);
  walk.wide.value = span;
  walk.tint.value.fromArray(shade).multiplyScalar(floor.shade[1]);
  walk.mean.value.fromArray(stone.mean);
};
