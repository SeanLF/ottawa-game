import * as THREE from "three";
import { Shape as Outline, ShapeGeometry } from "three";
import { empty, pack, packs } from "../../../../base/asset-loading/compressed-textures.ts";
import { join as joined, rod } from "../../../../base/drawing/shape.ts";
import { PRINT } from "../printed-faces.ts";
import { painted, sheet } from "../shape-primitives.ts";
import atlas from "./atlas.json" with { type: "json" };

type SignOutline = "octagon" | "triangle" | "diamond" | "pentagon" | "disc" | "rectangle";
interface SignRow {
  id: string;
  file: string;
  plate: [number, number, number, number];
  outline: SignOutline;
  wide: number;
  high: number;
  at?: number;
  post?: number;
  source: string;
  licence: string;
  cell?: number;
  word?: [number, number] | null;
}
const SIGNS = atlas.signs as SignRow[];
const CELLS = new Map(SIGNS.map((row) => [row.id, row.cell ?? -1])),
  PLATES = new Map(SIGNS.map((row) => [row.id, row.plate])),
  BY_ID = new Map(SIGNS.map((row) => [row.id, row])),
  ACROSS = atlas.cell.across,
  ACROSS_WIDE = atlas.width / atlas.cell.wide,
  DOWN_HIGH = atlas.height / atlas.cell.high,
  GALV = "#8d9496",
  PALE = "#a7adae",
  MARK = 176 / 255,
  TOP = 2.72;
const PAGE = "/road-signs.webp";
const signPage: { value: THREE.Texture | null } = { value: null };
export const signTexture = (): THREE.Texture => {
  if (signPage.value) return signPage.value;
  if (typeof document === "undefined") throw new Error("no document for signs");
  const look = { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter };
  let texture: THREE.Texture;
  if (packs()) {
    const small = empty(look);
    void pack(small, PAGE);
    texture = small;
  } else texture = Object.assign(new THREE.TextureLoader().load(PAGE), look);
  signPage.value = texture;
  return texture;
};
const french = (words: readonly string[]): boolean => words.some((word) => word.startsWith("ARR"));
export const signCellId = (shape: string, words: readonly string[] = []): string | null => {
  const id = shape === "stop_sign" ? (french(words) ? "stop_arr" : "stop") : shape === "yield_sign" ? "yield" : shape;
  return CELLS.has(id) ? id : null;
};
export const signCell = (shape: string, words: readonly string[] = []): number => {
  const id = signCellId(shape, words);
  return id ? (CELLS.get(id) ?? -1) : -1;
};
export const signShape = (shape: string, words: readonly string[] = []): string =>
  shape === "stop_sign" && french(words) ? "stop_arr" : shape;
const outline = (spots: readonly (readonly [number, number])[]): Outline => {
  const shape = new Outline();
  spots.forEach(([x, y], k) => (k ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shape;
};
const spotsOf = ({ outline: kind, wide, high }: SignRow): [number, number][] => {
  const w = wide / 2,
    h = high / 2;
  if (kind === "octagon")
    return Array.from({ length: 8 }, (_, k) => {
      const a = (k + 0.5) * (Math.PI / 4);
      return [w * Math.cos(a), h * Math.sin(a)];
    });
  if (kind === "triangle")
    return [
      [-w, h],
      [w, h],
      [0, -h],
    ];
  if (kind === "diamond")
    return [
      [0, h],
      [w, 0],
      [0, -h],
      [-w, 0],
    ];
  if (kind === "pentagon") {
    const shoulder = h - high * 0.327;
    return [
      [0, h],
      [w, shoulder],
      [w, -h],
      [-w, -h],
      [-w, shoulder],
    ];
  }
  if (kind === "disc")
    return Array.from({ length: 32 }, (_, k) => {
      const a = (k / 32) * Math.PI * 2;
      return [w * Math.cos(a), h * Math.sin(a)];
    });
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ];
};
const face = (spots: readonly (readonly [number, number])[], z: number, id: string): THREE.BufferGeometry => {
  const g = painted(new ShapeGeometry(outline(spots)), "#ffffff", PRINT),
    at = g.getAttribute("position"),
    dye = g.getAttribute("dye"),
    cell = CELLS.get(id);
  if (cell === undefined || cell < 0) throw new Error(`no sign cell for ${id}`);
  const plate = PLATES.get(id);
  if (!plate) throw new Error(`no sign plate for ${id}`);
  g.computeBoundingBox();
  const b = g.boundingBox;
  if (!b) throw new Error("sign face has no bounds");
  const wide = b.max.x - b.min.x,
    high = b.max.y - b.min.y,
    uv = new Float32Array(at.count * 2),
    col = cell % ACROSS,
    row = Math.floor(cell / ACROSS),
    [cx, cy, pw, ph] = plate,
    u0 = (col + (cx - pw / 2) / 256) / ACROSS_WIDE,
    v0 = 1 - (row + 1 - (cy - ph / 2) / 256) / DOWN_HIGH,
    du = pw / 256 / ACROSS_WIDE,
    dv = ph / 256 / DOWN_HIGH;
  for (let k = 0; k < at.count; k += 1) {
    uv.set([u0 + ((at.getX(k) - b.min.x) / wide) * du, v0 + ((at.getY(k) - b.min.y) / high) * dv], k * 2);
    dye.setW(k, MARK);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g.translate(0, 0, z);
};
const post = (high: number, r: number, fine: boolean): THREE.BufferGeometry =>
  joined([
    painted(rod(r, r, high + 0.2, { at: [0, (high - 0.2) / 2, 0], sides: fine ? 10 : 6 }), GALV),
    painted(rod(r * 2.4, r * 2.4, 0.04, { at: [0, 0.02, 0], sides: fine ? 14 : 6 }), GALV),
  ]);
const signPlate = (row: SignRow, fine: boolean): THREE.BufferGeometry => {
  const rim = spotsOf(row),
    postHigh = row.post ?? TOP,
    y = row.at ?? TOP - row.high / 2;
  return joined([
    post(postHigh, 0.029, fine),
    sheet(rim, 0.004, 0.039, PALE).translate(0, y, 0),
    face(rim, 0.0395, row.id).translate(0, y, 0),
  ]);
};
const makerOf =
  (id: string) =>
  (fine: boolean): THREE.BufferGeometry => {
    const row = BY_ID.get(id);
    if (!row) throw new Error(`no sign row for ${id}`);
    return signPlate(row, fine);
  };
export const signMakers: Record<string, (fine: boolean) => THREE.BufferGeometry> = Object.fromEntries([
  ...SIGNS.map((row) => [row.id, makerOf(row.id)]),
  ["stop_sign", makerOf("stop")],
  ["yield_sign", makerOf("yield")],
]);
