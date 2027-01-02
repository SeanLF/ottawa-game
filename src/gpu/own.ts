import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { texture, uniform } from "three/tsl";
import { stand } from "./blank.ts";
import { pairOf } from "./kinds.ts";

type Told = Record<string, { value: unknown } | undefined>;
type Coloured = THREE.Material & {
  map?: THREE.Texture | null;
  color?: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
  emissiveMap?: THREE.Texture | null;
};
export interface Own {
  of: Coloured;
  told: Told;
  pairs: Record<string, THREE.Vector2>;
  color: THREE.Color;
  light: THREE.Vector3;
}
const DARK = stand(0),
  WHITE = stand(255);
const blanks = new Map<string, THREE.DataTexture>(),
  blank = (name: string): THREE.DataTexture => {
    const made = blanks.get(name) ?? stand(0);
    blanks.set(name, made);
    return made;
  };
const NOWHERE = new THREE.Vector2();
const toldBy = (m: THREE.Material): Told => (m.userData?.told as Told | undefined) ?? {};
const mine = new WeakMap<THREE.Material, Own>();
export const ownOf = (m: Coloured): Own => {
  const had = mine.get(m);
  if (had) return had;
  const defines = (m.defines ?? {}) as Record<string, unknown>,
    own: Own = {
      of: m,
      told: toldBy(m),
      pairs: {
        fadeIn: new THREE.Vector2(...pairOf(defines.FADE_IN, [-2, -1])),
        fadeOut: new THREE.Vector2(...pairOf(defines.FADE_OUT, [1e6, 2e6])),
      },
      color: m.color ?? new THREE.Color(1, 1, 1),
      light: new THREE.Vector3(),
    };
  own.told.rough = { value: (m as { roughness?: number }).roughness ?? 0.9 };
  own.told.nearby = { value: Number(defines.NEARBY ?? 0) };
  mine.set(m, own);
  return own;
};
type State = { object: THREE.Object3D };
const own = ({ object }: State): Own => object.userData.gpu as Own;
const readers = new WeakSet<object>();
const each = <T extends object>(node: T, get: (o: Own) => unknown): T => {
  readers.add(node);
  return (node as unknown as { onObjectUpdate: (f: (s: State) => unknown) => T }).onObjectUpdate((s) => get(own(s)));
};
export const readsOwn = (m: THREE.NodeMaterial): boolean => {
  let reads = false;
  for (const node of Object.values(m))
    if (node instanceof THREE.Node)
      node.traverse((n) => {
        reads ||= readers.has(n);
      });
  return reads;
};
const value =
  <T>(name: string, or: T) =>
  (o: Own): T =>
    (o.told[name]?.value as T | undefined) ?? or;
export const ofObject = {
  map: (at: Node<"vec2">) =>
    each(texture(WHITE, at), ({ of: { map } }) => (map && !map.isRenderTargetTexture ? map : WHITE)),
  shine: (at: Node<"vec2">) =>
    each(texture(blank("shine"), at), ({ of: { emissiveMap } }) => emissiveMap ?? blank("shine")),
  shines: () =>
    each(uniform(new THREE.Vector3()), ({ of: { emissive, emissiveIntensity = 1 }, light }) =>
      light.set(emissive?.r ?? 0, emissive?.g ?? 0, emissive?.b ?? 0).multiplyScalar(emissiveIntensity),
    ) as unknown as Node<"vec3">,
  picture: (name: string, at: Node<"vec2">) => each(texture(blank(name), at), value(name, DARK)),
  color: () => each(uniform(new THREE.Color()), (o) => o.color) as unknown as Node<"vec3">,
  pair: (name: string) =>
    each(uniform(new THREE.Vector2()), (o) => o.pairs[name] ?? value(name, NOWHERE)(o)) as unknown as Node<"vec2">,
  number: (name: string) => each(uniform(0), value(name, 0)) as unknown as Node<"float">,
};
