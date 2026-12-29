import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, float, normalGeometry, positionGeometry, texture, uv, vec2, vec3 } from "three/tsl";
import atlas from "./flag-atlas.json" with { type: "json" };
import rules from "./flag.json" with { type: "json" };
import { now } from "./now.ts";
import { Surface } from "./surface.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
export type RowName = keyof typeof rules.rows;
export interface FlagRow {
  country?: string;
  colour?: THREE.ColorRepresentation;
  width?: number;
  pole?: number;
  blows?: number;
  beat?: number;
}
const countries = atlas.countries as string[];
export const flagCountries = countries;
export const countryCell = (country: string): number => {
  const index = countries.indexOf(country);
  if (index < 0) throw new Error(`no flag cell for ${country}`);
  return index;
};
export const flagRows = rules.rows;
export const rowOf = (name: RowName): FlagRow => rules.rows[name];
const FULL = 10;
export const smallFlag = (
  width: number,
  pole: number,
  beat: number,
  flutter: number,
  colour?: THREE.ColorRepresentation,
): FlagRow => ({
  width,
  pole,
  beat,
  blows: flutter * FULL,
  ...(colour ? { colour } : { country: rules.rows.festival.country }),
});
const values = (row: FlagRow) => {
  const cell = row.country === undefined ? -1 : countryCell(row.country),
    colour = new THREE.Color(row.colour ?? "#ffffff"),
    width = (row.width ?? rules.width) / rules.width,
    pole = row.pole ?? 0,
    blows = row.blows ?? 1,
    beat = row.beat ?? 0;
  return { cell, colour, width, pole, blows, beat };
};
export const setFlagRow = (geometry: THREE.BufferGeometry, k: number, row: FlagRow): void => {
  const flag = geometry.getAttribute("flag") as THREE.BufferAttribute,
    dye = geometry.getAttribute("dye") as THREE.BufferAttribute,
    { cell, colour, width, pole, blows, beat } = values(row);
  flag.setXYZW(k, cell, blows, width, pole);
  dye.setXYZW(k, colour.r, colour.g, colour.b, beat);
};
interface Built {
  at: number[];
  up: number[];
  coords: number[];
  part: number[];
  index: number[];
}
const addPole = (made: Built) => {
  const from = made.at.length / 3,
    sides = rules.stick.sides;
  for (let k = 0; k < sides; k += 1)
    for (const y of [0, -1]) {
      const a = (k / sides) * Math.PI * 2;
      made.at.push(Math.cos(a), y, Math.sin(a));
      made.up.push(Math.cos(a), 0, Math.sin(a));
      made.coords.push(0, 0);
      made.part.push(0);
    }
  for (let k = 0; k < sides; k += 1) {
    const a = from + k * 2,
      b = from + ((k + 1) % sides) * 2;
    made.index.push(a, a + 1, b, b, a + 1, b + 1);
  }
};
const build = (fine: boolean, pole: boolean) => {
  const across = fine ? rules.across : rules.farAcross,
    down = fine ? rules.down : rules.farDown,
    made = {
      at: [] as number[],
      up: [] as number[],
      coords: [] as number[],
      part: [] as number[],
      index: [] as number[],
    };
  for (let k = 0; k <= across; k += 1)
    for (let q = 0; q <= down; q += 1) {
      const u = k / across,
        v = q / down;
      made.at.push(u * rules.width, v * rules.height, 0);
      made.up.push(0, 0, 1);
      made.coords.push(u, v);
      made.part.push(1);
      if (k < across && q < down) {
        const a = k * (down + 1) + q,
          b = a + down + 1;
        made.index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  if (pole) addPole(made);
  return made;
};
const geometryOf = (fine: boolean, pole: boolean): THREE.BufferGeometry => {
  const made = build(fine, pole);
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(made.at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(made.up, 3))
    .setAttribute("uv", new THREE.Float32BufferAttribute(made.coords, 2))
    .setAttribute("part", new THREE.Float32BufferAttribute(made.part, 1))
    .setIndex(made.index);
};
const bounded = (g: THREE.BufferGeometry, row: FlagRow): THREE.BufferGeometry => {
  const { width, pole, blows } = values(row),
    deep = (rules.wave.swing + rules.wave.rippleDepth) * blows * width;
  g.boundingBox = new THREE.Box3(
    new THREE.Vector3(0, Math.min(pole, pole - rules.wave.drop * blows * width), -deep),
    new THREE.Vector3(rules.width * width, pole + rules.height * width, deep),
  );
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
};
export const flagCloth = (fine: boolean, row: FlagRow = {}, pole = false): THREE.BufferGeometry => {
  const g = geometryOf(fine, pole),
    count = g.getAttribute("position").count,
    { cell, colour, width, pole: lift, blows, beat } = values(row),
    flag: number[] = [],
    dye: number[] = [];
  for (let k = 0; k < count; k += 1) {
    flag.push(cell, blows, width, lift);
    dye.push(colour.r, colour.g, colour.b, beat);
  }
  g.setAttribute("flag", new THREE.Float32BufferAttribute(flag, 4));
  g.setAttribute("dye", new THREE.Float32BufferAttribute(dye, 4));
  return bounded(g, row);
};
export const flagField = (count: number, fine: boolean, row: FlagRow = {}, pole = false): THREE.BufferGeometry => {
  const g = geometryOf(fine, pole),
    flag = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage),
    dye = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("flag", flag).setAttribute("dye", dye);
  for (let k = 0; k < count; k += 1) setFlagRow(g, k, row);
  return bounded(g, row);
};
const inkOf = (at: V2, cell: Node<"float">): Node<"vec4"> => {
  const index = cell.add(0.5).floor(),
    { across, wide, high, edge } = atlas.cell,
    coords = vec2(
      index
        .mod(across)
        .mul(wide)
        .add(edge)
        .add(at.x.mul(wide - 2 * edge))
        .div(atlas.width),
      index
        .div(across)
        .floor()
        .mul(high)
        .add(edge)
        .add(at.y.oneMinus().mul(high - 2 * edge))
        .div(atlas.height)
        .oneMinus(),
    ) as unknown as V2;
  return texture(sheet(), coords as never) as unknown as Node<"vec4">;
};
let map: THREE.Texture | null = null;
const sheet = (): THREE.Texture => {
  if (map) return map;
  map = new THREE.TextureLoader().load("/embassy-flags.webp");
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  return map;
};
export const flagSurface = (name = "country flag"): Surface =>
  new Surface(
    name,
    () => {
      const row = attribute<"vec4">("flag", "vec4"),
        dye = attribute<"vec4">("dye", "vec4"),
        part = attribute<"float">("part", "float"),
        x = positionGeometry.x,
        y = positionGeometry.y,
        width = row.z,
        lift = row.w,
        blows = row.y,
        free = uv().x,
        cell = row.x,
        ink = inkOf(uv() as unknown as V2, cell),
        plain = cell.lessThan(-0.5),
        colour = plain.select(dye.rgb, ink.rgb),
        wave = free
          .mul(rules.wave.cycles * Math.PI * 2)
          .sub(now.time.mul(rules.wave.speed))
          .add(dye.w)
          .add(cell.mul(0.3)),
        ripple = uv()
          .y.mul(rules.wave.ripple)
          .add(now.time.mul(rules.wave.rippleSpeed))
          .sin()
          .mul(rules.wave.rippleDepth),
        cloth = vec3(
          x.mul(width),
          y.mul(width).add(lift).sub(free.mul(free).mul(rules.wave.drop).mul(blows).mul(width)),
          free.mul(wave.sin().mul(rules.wave.swing).add(ripple)).mul(blows).mul(width),
        ) as unknown as V3,
        radius = width.mul(rules.width).mul(rules.stick.thick),
        pole = vec3(
          positionGeometry.x.mul(radius),
          lift.mul(y.add(1)),
          positionGeometry.z.mul(radius),
        ) as unknown as V3,
        stick = vec3(...rules.stick.colour) as unknown as V3;
      return {
        look: "cloth",
        hole: plain.or(part.lessThan(0.5)).select(float(1), ink.a) as unknown as Node<"float">,
        pixel: part.greaterThan(0.5).select(colour, stick) as unknown as V3,
        shape: () => ({
          at: part.greaterThan(0.5).select(cloth, pole) as unknown as V3,
          up: normalGeometry as unknown as V3,
        }),
      };
    },
    THREE.DoubleSide,
  );
let shared: Surface | null = null;
export const flagMaterial = (): Surface => (shared ??= flagSurface());
export const isFlagShape = (shape: string): boolean => shape.startsWith("flag_cloth_");
export const flagMakers = {
  flag_cloth_canada: (fine: boolean) => flagCloth(fine, { ...rules.rows.furniture, country: "ca" }),
  flag_cloth_ontario: (fine: boolean) => flagCloth(fine, { ...rules.rows.furniture, country: "on" }),
  flag_cloth_ottawa: (fine: boolean) => flagCloth(fine, { ...rules.rows.furniture, country: "ot" }),
};
