import * as THREE from "three";
import { Bed, range } from "./common";
import { grow, seeds, type Species } from "./grown";
import { BARK, KINDS, type Shape } from "./kinds";

export const NEAR = [30, 32, 34],
  FAR = [96, 100, 104];
const levels = {
  near: { room: 400, into: null, out: NEAR, receive: true },
  middle: { room: 1500, into: NEAR, out: FAR, receive: true },
  light: { room: 6000, into: FAR, out: null, receive: false },
} as const;
type Level = keyof typeof levels;
const detail = ["near", "middle", "light"] as const;
export interface Beds {
  near: Bed[];
  middle: Bed[];
  light: Bed[];
  shade: Bed[];
}

const hidden = (map: THREE.Texture | null, alphaTest: number) =>
  new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });

const bedsOf = (
  scene: THREE.Scene,
  { wood, leaves }: ReturnType<typeof grow>,
  { leaf, skin }: { leaf: THREE.Texture; skin: THREE.Texture },
  level: Level,
) => {
  const { room, into, out, receive } = levels[level],
    foliage = new THREE.MeshLambertMaterial({
      name: "leaf-grown",
      map: leaf,
      side: THREE.DoubleSide,
      alphaTest: 0.42,
      alphaToCoverage: true,
    }),
    bark = new THREE.MeshLambertMaterial({ name: "wood-grown", map: skin }),
    fade = range(into, out);
  foliage.defines = fade;
  bark.defines = fade;
  const seen = new Bed(
    scene,
    room,
    [
      [leaves, foliage, null],
      [wood, bark, null],
    ],
    "seen",
    receive,
  );
  if (level !== "middle") return { seen };
  const shadeLeaf = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leaf,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    }),
    shadeWood = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  return {
    seen,
    shade: new Bed(
      scene,
      600,
      [
        [leaves, hidden(leaf, 0.4), shadeLeaf],
        [wood, hidden(null, 0), shadeWood],
      ],
      "shadow",
      false,
    ),
  };
};

export const grownIn = async (
  scene: THREE.Scene,
  beds: Beds,
  { row, n, size }: { row: Species; n: number; size: Shape },
  picture: (name: string, colour: boolean) => Promise<THREE.Texture>,
) => {
  const [leaf, skin] = await Promise.all([picture(row.leaf, true), picture(`bark-${BARK[KINDS[n]]}-color`, true)]);
  skin.repeat.set(2, 1);
  for (const [variant, seed] of seeds.entries()) {
    const slot = n + variant * KINDS.length;
    for (const level of detail) {
      const shape = grow(row, seed, level, size.wide),
        { seen, shade } = bedsOf(scene, shape, { leaf, skin }, level);
      beds[level][slot] = seen;
      if (shade) beds.shade[slot] = shade;
    }
  }
};
