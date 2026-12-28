import { type MaterialKind, materialLook } from "../contracts/material-looks.ts";
import { sortOf } from "./known.ts";
export type Kind = MaterialKind | "plain";
export interface Known {
  key: string;
  type: string;
  picture?: boolean;
  has: (attribute: string) => boolean;
}
export const kindOf = ({ key, type, picture, has }: Known): Kind => {
  if (type === "ShadowMaterial" || type === "ShaderMaterial" || type === "RawShaderMaterial") return "none";
  const kind = materialLook(key)?.kind;
  if (kind && kind !== "piece" && (kind !== "sign" || has("cell"))) return kind;
  if (has("tree") && has("kind")) return has("part") ? "shrub" : "leaf";
  return !picture && has("color") && (kind === "piece" || sortOf(key) >= 0) ? "piece" : "plain";
};
const PAIR = /vec2\((-?[\d.e]+), (-?[\d.e]+)\)/;
export const pairOf = (text: unknown, or: readonly [number, number]): readonly [number, number] => {
  const got = PAIR.exec(String(text));
  return got ? [Number(got[1]), Number(got[2])] : or;
};
