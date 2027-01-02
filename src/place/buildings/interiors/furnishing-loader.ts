import type { CompressedTexture } from "three";
import type { GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { z } from "zod";
import { able } from "../../../base/asset-loading/compressed-textures.ts";
import { withKTX2 } from "../../../base/asset-loading/ktx2-loader.ts";
import { once } from "../../../base/core/load-once.ts";
import files from "./fittings-packed.json" with { type: "json" };
import { lasting } from "./release.ts";

const packed = z
  .record(z.string().startsWith("/models/").endsWith(".glb"), z.string().startsWith("/").endsWith(".glb"))
  .parse(files);
const readers = new WeakSet<KTX2Loader>();
const shared = (reader: KTX2Loader): KTX2Loader => {
  if (readers.has(reader)) return reader;
  readers.add(reader);
  const load = reader.load.bind(reader);
  reader.load = (url, done, progress, fail) => {
    if (!url.endsWith("/fittings-1/oak-1.ktx2")) return load(url, done, progress, fail);
    once(url, async () => {
      const oak = await new Promise<CompressedTexture>((ok, no) => load(url, ok, progress, no));
      lasting.add(oak);
      return oak;
    }).then(done, fail);
  };
  return reader;
};
export const furnishing = (loader: GLTFLoader, file: string): Promise<GLTF> => {
  const next = packed[file];
  return next && able.basis
    ? withKTX2((reader) => loader.setKTX2Loader(shared(reader)).loadAsync(import.meta.env.BASE_URL + next.slice(1)))
    : loader.loadAsync(file);
};
