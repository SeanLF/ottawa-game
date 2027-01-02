import type { GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { z } from "zod";
import { able } from "../packed/holding.ts";
import { withKTX2 } from "../packed/packed.ts";
import files from "./fittings-packed.json" with { type: "json" };

const packed = z
  .record(z.string().startsWith("/models/").endsWith(".glb"), z.string().startsWith("/").endsWith(".glb"))
  .parse(files);
export const furnishing = (loader: GLTFLoader, file: string): Promise<GLTF> => {
  const next = packed[file];
  return next && able.basis
    ? withKTX2((reader) => loader.setKTX2Loader(reader).loadAsync(next))
    : loader.loadAsync(file);
};
