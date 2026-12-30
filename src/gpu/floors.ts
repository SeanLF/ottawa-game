import * as THREE from "three";
import type { Node } from "three/webgpu";
import { texture, uniform } from "three/tsl";
import type { Floor } from "../contracts/paving.ts";
import { LAID } from "./paving-look.ts";
import { type Scan, scan } from "./sets.ts";

type F = Node<"float">;
const TAR = { wide: 2, tint: [0.083, 0.084, 0.085] },
  tar = scan("tar"),
  flags = scan("flags"),
  share = uniform(0),
  LANE = { wide: 2, tint: [0.078, 0.077, 0.076] },
  cycle = {
    c: texture(tar.c),
    n: texture(tar.n),
    s: texture(tar.s),
    wide: uniform(LANE.wide),
    tint: uniform(new THREE.Vector3(...LANE.tint)),
    mean: uniform(new THREE.Vector3(...tar.mean)),
  },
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
export const floors = { road, walk, cycle, share: share as unknown as F, lined: lined as unknown as F };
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
  const [name, wide, tint] = floor ? LAID[floor.road] : (["tar", TAR.wide, TAR.tint] as const),
    skin = scan(name);
  put(road, skin);
  road.wide.value = wide;
  road.tint.value.fromArray(tint).multiplyScalar(floor?.shade[0] ?? 1);
  road.mean.value.fromArray(skin.mean);
  const brick = scan(floor?.cycle.laid ?? "tar");
  put(cycle, brick);
  cycle.s.value = brick.s;
  cycle.wide.value = floor ? LAID[floor.cycle.laid][1] : LANE.wide;
  cycle.tint.value.fromArray(floor?.cycle.tint ?? LANE.tint);
  cycle.mean.value.fromArray(brick.mean);
  if (!floor) return;
  const [under, span, shade] = LAID[floor.walk],
    stone = scan(under);
  put(walk, stone);
  walk.wide.value = span;
  walk.tint.value.fromArray(shade).multiplyScalar(floor.shade[1]);
  walk.mean.value.fromArray(stone.mean);
};
