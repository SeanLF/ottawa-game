import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { texture, textureLoad, uniform } from "three/tsl";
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
const dot = (value: number, type: THREE.TextureDataType = THREE.UnsignedByteType): THREE.DataTexture =>
  Object.assign(
    new THREE.DataTexture(
      type === THREE.FloatType ? new Float32Array(4).fill(value) : new Uint8Array(4).fill(value),
      1,
      1,
      THREE.RGBAFormat,
      type,
    ),
    { needsUpdate: true },
  );
const DARK = dot(0),
  WHITE = dot(255);
const blanks = new Map<string, THREE.DataTexture>(),
  blank = (name: string, type?: THREE.TextureDataType): THREE.DataTexture => {
    const made = blanks.get(name) ?? dot(0, type);
    blanks.set(name, made);
    return made;
  };
const TABLE = dot(0, THREE.FloatType),
  NOWHERE = new THREE.Vector2(),
  NOTHING = new THREE.Vector3(),
  ZERO = new THREE.Vector4();
const toldBy = (m: THREE.Material): Told => {
  const s = { uniforms: {}, vertexShader: "", fragmentShader: "", defines: {} };
  try {
    m.onBeforeCompile(s as never, null as never);
  } catch (error) {
    console.warn(`${m.name || m.customProgramCacheKey()} does not tell its uniforms`, error);
  }
  return s.uniforms;
};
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
const each = <T>(node: T, get: (o: Own) => unknown): T =>
  (node as unknown as { onObjectUpdate: (f: (s: State) => unknown) => T }).onObjectUpdate((s) => get(own(s)));
const NAMES: Record<string, string> = { bones: "uBones", one: "uOne", two: "uTwo", mix: "uMix", tall: "uTall" };
const value =
  <T>(name: string, or: T) =>
  (o: Own): T =>
    (o.told[NAMES[name] ?? name]?.value as T | undefined) ?? or;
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
  table: (name: string) => (at: Node<"ivec2">) =>
    each(textureLoad(blank(name, THREE.FloatType), at), value(name, TABLE)) as unknown as Node<"vec4">,
  color: () => each(uniform(new THREE.Color()), (o) => o.color) as unknown as Node<"vec3">,
  pair: (name: string) =>
    each(uniform(new THREE.Vector2()), (o) => o.pairs[name] ?? value(name, NOWHERE)(o)) as unknown as Node<"vec2">,
  triple: (name: string) => each(uniform(new THREE.Vector3()), value(name, NOTHING)) as unknown as Node<"vec3">,
  four: (name: string) => each(uniform(new THREE.Vector4()), value(name, ZERO)) as unknown as Node<"vec4">,
  number: (name: string) => each(uniform(0), value(name, 0)) as unknown as Node<"float">,
};
