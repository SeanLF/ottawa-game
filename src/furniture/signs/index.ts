import * as THREE from "three";
import { ShapeGeometry, Shape as Outline } from "three";
import { join as joined, rod } from "../../draw/shape.ts";
import { sheet, painted } from "../forms.ts";
import { PRINT } from "../print.ts";
import atlas from "./atlas.json" with { type: "json" };

export interface SignRow {
  id: string;
  file: string;
  plate: [number, number, number, number];
  cell?: number;
  word?: [number, number] | null;
}
export const SIGN_SHEET = atlas;
export const SIGNS = atlas.signs as SignRow[];
const CELLS = new Map(SIGNS.map((row) => [row.id, row.cell ?? -1])),
  GALV = "#8d9496",
  PALE = "#a7adae";
export const signPage: { value: THREE.Texture | null } = { value: null };
export const signTexture = (): THREE.Texture => {
  if (signPage.value) return signPage.value;
  if (typeof document === "undefined") throw new Error("no document for signs");
  const texture = new THREE.TextureLoader().load("/road-signs.webp");
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  signPage.value = texture;
  return texture;
};
export const signCell = (shape: string, words: readonly string[] = []): number => {
  if (shape === "stop_sign") return CELLS.get(words.some((word) => word.startsWith("ARR")) ? "stop_arr" : "stop") ?? -1;
  if (shape === "yield_sign") return CELLS.get("yield") ?? -1;
  return -1;
};
const outline = (spots: readonly (readonly [number, number])[]): Outline => {
  const shape = new Outline();
  spots.forEach(([x, y], k) => (k ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shape;
};
const face = (spots: readonly (readonly [number, number])[], z: number): THREE.BufferGeometry => {
  const g = painted(new ShapeGeometry(outline(spots)), "#ffffff", PRINT),
    at = g.getAttribute("position");
  g.computeBoundingBox();
  const b = g.boundingBox;
  if (!b) throw new Error("sign face has no bounds");
  const wide = b.max.x - b.min.x,
    high = b.max.y - b.min.y,
    uv = new Float32Array(at.count * 2);
  for (let k = 0; k < at.count; k += 1) uv.set([(at.getX(k) - b.min.x) / wide, (at.getY(k) - b.min.y) / high], k * 2);
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g.translate(0, 0, z);
};
const post = (high: number, r: number, fine: boolean): THREE.BufferGeometry =>
  joined([
    painted(rod(r, r, high + 0.2, { at: [0, (high - 0.2) / 2, 0], sides: fine ? 10 : 6 }), GALV),
    painted(rod(r * 2.4, r * 2.4, 0.04, { at: [0, 0.02, 0], sides: fine ? 14 : 6 }), GALV),
  ]);
const octagon = (r: number): [number, number][] =>
  Array.from({ length: 8 }, (_, k) => {
    const a = (k + 0.5) * (Math.PI / 4);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
const stopSign = (fine: boolean): THREE.BufferGeometry => {
  const r = 0.305 / Math.cos(Math.PI / 8),
    y = 2.42,
    rim = octagon(r);
  return joined([
    post(2.72, 0.029, fine),
    sheet(rim, 0.004, 0.039, PALE).translate(0, y, 0),
    face(rim, 0.0395).translate(0, y, 0),
  ]);
};
const yieldSign = (fine: boolean): THREE.BufferGeometry => {
  const y = 2.38,
    rim: [number, number][] = [
      [-0.38, 0.22],
      [0.38, 0.22],
      [0, -0.44],
    ];
  return joined([
    post(2.62, 0.029, fine),
    sheet(rim, 0.004, 0.039, PALE).translate(0, y, 0),
    face(rim, 0.0395).translate(0, y, 0),
  ]);
};
export const signMakers = {
  stop_sign: stopSign,
  yield_sign: yieldSign,
};
