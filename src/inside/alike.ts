import * as THREE from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export interface File {
  scene: GLTF["scene"];
  parser: Pick<GLTF["parser"], "associations" | "getDependency" | "json">;
}
interface Json {
  textures?: { source?: number; extensions?: Record<string, { source?: number }> }[];
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number }[];
  images?: { bufferView?: number }[];
}
const bytesOf = async (t: THREE.Texture, { parser }: File): Promise<BufferSource | null> => {
  const { textures, images, bufferViews } = parser.json as Json,
    made = textures?.[parser.associations.get(t)?.textures ?? -1],
    source = Object.values(made?.extensions ?? {}).find((one) => one.source !== undefined)?.source ?? made?.source,
    view = images?.[source ?? -1]?.bufferView;
  if (view === undefined) return null;
  const block = bufferViews?.[view];
  if (block && made?.extensions?.KHR_texture_basisu) {
    const data = (await parser.getDependency("buffer", block.buffer)) as ArrayBuffer;
    return new Uint8Array(data, block.byteOffset ?? 0, block.byteLength);
  }
  return (await parser.getDependency("bufferView", view)) as ArrayBuffer;
};
const lookOf = (t: THREE.Texture): string =>
  [t.colorSpace, t.channel, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.flipY, t.rotation]
    .concat(t.offset.toArray(), t.repeat.toArray())
    .join();
export type Pictures = Map<string, THREE.Texture | THREE.Material>;
const sameAs = (m: THREE.Material): string =>
  JSON.stringify(
    Object.entries(m)
      .filter(([name]) => !["uuid", "version", "_listeners"].includes(name))
      .map(([name, v]) => [name, v instanceof THREE.Texture ? v.uuid : v]),
  );
const oneOfEach = (file: File, had: Pictures): void => {
  const shared = (m: THREE.Material): THREE.Material => {
    const key = sameAs(m),
      first = (had.get(key) as THREE.Material | undefined) ?? m;
    had.set(key, first);
    return first;
  };
  file.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(shared) : shared(o.material);
  });
};
export const alike = async (file: File, had: Pictures): Promise<void> => {
  const worn = new Map<THREE.Texture, [m: THREE.Material, slot: string][]>();
  file.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat() as THREE.Material[])
      for (const [slot, t] of Object.entries(m))
        if (t instanceof THREE.Texture) worn.set(t, [...(worn.get(t) ?? []), [m, slot]]);
  });
  const shown = new Set<object>(),
    spare: THREE.Texture[] = [];
  for (const [t, places] of worn) {
    const bytes = await bytesOf(t, file);
    if (!bytes) {
      shown.add(t.source);
      continue;
    }
    const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      key = `${sum.join()} ${lookOf(t)}`,
      first = had.get(key) as THREE.Texture | undefined;
    if (!first) had.set(key, t);
    shown.add((first ?? t).source);
    if (!first || first === t) continue;
    for (const [m, slot] of places) Object.assign(m, { [slot]: first });
    spare.push(t);
  }
  for (const t of spare) {
    if (!shown.has(t.source)) (t.image as Partial<ImageBitmap> | null)?.close?.();
    t.dispose();
  }
  oneOfEach(file, had);
};
