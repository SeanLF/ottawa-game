import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, float, normalGeometry, positionGeometry, texture, uniformArray, uv, vec2, vec3 } from "three/tsl";
import { emptyLayers, pack, packs } from "../../packed/holding.ts";
import atlas from "./flag-atlas.json" with { type: "json" };
import rules from "./flag.json" with { type: "json" };
import { now } from "./now.ts";
import { Surface } from "./surface.ts";

type F = Node<"float">;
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
const { wave } = rules,
  DEEP = wave.swing + wave.fold.swing;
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
const shaped = (ratio: number): readonly [number, number] => {
  const fits = Math.min(1, rules.tall / ratio);
  return [fits, fits * ratio];
};
const sizes = [rules.plain, ...atlas.ratios].map(shaped);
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
      made.at.push(u, v, 0);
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
    fly = width * rules.width,
    deep = DEEP * blows * fly;
  g.boundingBox = new THREE.Box3(
    new THREE.Vector3(0, pole - wave.drop * blows * fly, -deep),
    new THREE.Vector3(fly, pole + rules.tall * fly, deep),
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
    flag = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4),
    dye = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  g.setAttribute("flag", flag).setAttribute("dye", dye);
  for (let k = 0; k < count; k += 1) setFlagRow(g, k, row);
  return bounded(g, row);
};
let pages: THREE.Texture | null = null;
const LOOK = {
  colorSpace: THREE.SRGBColorSpace,
  magFilter: THREE.LinearFilter,
  minFilter: THREE.LinearMipmapLinearFilter,
  anisotropy: 8,
};
const FLAGS = "/embassy-flags-2.webp";
const sheet = (): THREE.Texture => {
  if (pages) return pages;
  const { wide, high, countries: all } = atlas;
  if (packs()) {
    const small = emptyLayers(LOOK, wide, high, all.length);
    void pack(small, FLAGS, { flip: false, tall: high });
    return (pages = small);
  }
  const made = new THREE.DataArrayTexture(new Uint8Array(wide * high * 4 * all.length), wide, high, all.length);
  Object.assign(made, LOOK, { generateMipmaps: true, needsUpdate: true });
  void import("../pixels.ts")
    .then(({ pixels }) => pixels(FLAGS))
    .then(({ data }) => {
      made.image.data?.set(data);
      made.needsUpdate = true;
    });
  return (pages = made);
};
const clothAt = (u: F, v: F, blows: F, beat: F, size: Node<"vec2">): V3 => {
  const { fold, gust } = wave,
    turn = Math.PI * 2,
    top = v.oneMinus(),
    strong = now.time.mul(gust.speed).add(beat).sin().mul(gust.share).add(1).sub(gust.share).mul(blows),
    free = u.mul(u.mul(0.45).add(0.55)),
    long = u
      .mul(wave.cycles * turn)
      .add(top.mul(wave.slant))
      .sub(now.time.mul(wave.speed))
      .add(beat),
    short = u
      .mul(fold.cycles * turn)
      .add(top.mul(fold.slant))
      .sub(now.time.mul(fold.speed))
      .add(beat.mul(2.3)),
    out = long.sin().mul(wave.swing).add(short.sin().mul(fold.swing)).mul(free).mul(strong),
    sag = u.mul(u).mul(wave.drop).mul(strong),
    along = u.sub(u.mul(u).mul(wave.gather).mul(strong));
  return vec3(along.mul(size.x), v.sub(1).mul(size.y).add(rules.tall).sub(sag), out) as unknown as V3;
};
const EPS = 0.02;
const flying = (blows: F, beat: F, size: Node<"vec2">): { at: V3; up: V3 } => {
  const u = uv().x as unknown as F,
    v = uv().y as unknown as F,
    at = clothAt(u, v, blows, beat, size),
    along = clothAt(u.add(EPS) as unknown as F, v, blows, beat, size).sub(at),
    over = clothAt(u, v.add(EPS) as unknown as F, blows, beat, size).sub(at);
  return { at, up: along.cross(over).normalize() as unknown as V3 };
};
export const flagSurface = (name = "country flag"): Surface =>
  new Surface(
    name,
    () => {
      const row = attribute<"vec4">("flag", "vec4"),
        dye = attribute<"vec4">("dye", "vec4"),
        cloth = attribute<"float">("part", "float").greaterThan(0.5),
        cell = row.x,
        plain = cell.lessThan(-0.5),
        lift = row.w,
        fly = row.z.mul(rules.width),
        ink = texture(sheet(), vec2(uv().x, uv().y.oneMinus())).depth(
          cell.add(0.5).floor().max(0).toInt(),
        ) as unknown as Node<"vec4">,
        size = uniformArray(
          sizes.map(([x, y]) => new THREE.Vector2(x, y)),
          "vec2",
        ).element(cell.add(1.5).floor().toInt()) as unknown as Node<"vec2">,
        flown = flying(row.y, dye.w, size),
        radius = fly.mul(rules.stick.thick),
        pole = vec3(
          positionGeometry.x.mul(radius),
          positionGeometry.y.add(1).mul(lift.add(fly.mul(rules.tall))),
          positionGeometry.z.mul(radius),
        ) as unknown as V3;
      return {
        look: "cloth",
        hole: plain.or(cloth.not()).select(float(1), ink.a) as unknown as F,
        pixel: cloth.select(plain.select(dye.rgb, ink.rgb), vec3(...rules.stick.colour)) as unknown as V3,
        shape: () => ({
          at: cloth.select(flown.at.mul(fly).add(vec3(0, lift, 0)), pole) as unknown as V3,
          up: cloth.select(flown.up, normalGeometry) as unknown as V3,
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
