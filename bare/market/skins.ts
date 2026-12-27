import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  abs,
  attribute,
  bumpMap,
  cameraPosition,
  float,
  max,
  min,
  mix,
  normalMap,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import type { Skin } from "../../src/nordic/soup.ts";
import type { Pattern } from "../../src/paving/plan.ts";
import { Glazing, Stuff } from "./light.ts";
import { evenly, scan, type Scan, spots, type Name } from "./sets.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type F = Node<"float">;
export interface World {
  noise: THREE.Texture;
  land: { map: THREE.Texture; x: number; z: number; wide: number };
  night: number;
}
interface Coat {
  set: Name;
  wide: number;
  high?: number;
  from?: readonly [number, number];
  bump?: number;
  hue?: number;
  dirt?: number;
  gloss?: number;
}

const CALM = 0.72,
  SOIL = vec3(0.16, 0.135, 0.105),
  room = uniform(1);
const calm = (c: V3, much = CALM): V3 => mix(vec3(evenly(c)), c, much);
export const across = (): V2 => {
  const n = normalWorldGeometry,
    flat = abs(n.y).greaterThan(0.75),
    side = vec2(n.z, n.x.negate()).normalize();
  return flat.select(positionWorld.xz, vec2(positionWorld.xz.dot(side), positionWorld.y));
};
export const riseOver = ({ land }: World): F =>
  positionWorld.y.sub(texture(land.map, positionWorld.xz.sub(vec2(land.x, land.z)).div(land.wide)).level(float(0)).r);
const own = (): V3 => attribute<"vec3">("color", "vec3").rgb;

const weathered = (world: World, colour: V3, dirt: number, foot = true): { colour: V3; rough: F } => {
  const at = across(),
    { noise } = world,
    big = spots(noise, 31, at).r,
    mid = spots(noise, 9, at.yx).g,
    runs = spots(noise, 7, at).b,
    fine = spots(noise, 2.2, at).a,
    rise = foot ? riseOver(world) : float(9);
  const stain = big
      .sub(0.5)
      .mul(0.95 * dirt)
      .add(mid.sub(0.5).mul(0.45 * dirt))
      .add(fine.sub(0.5).mul(0.35 * dirt)),
    wash = smoothstep(0.5, 0.72, runs).mul(0.34 * dirt),
    low = smoothstep(0.1, 0.35, max(0, float(1.05).add(mid.sub(0.5).mul(2.4)).sub(rise)).div(2)).mul(0.62 * dirt);
  const aged = colour.mul(stain.add(1).clamp(0.5, 1.4)).mul(mix(vec3(1.05, 1, 0.92), vec3(0.95, 1, 1.05), big));
  return {
    colour: mix(mix(aged, aged.mul(vec3(0.52, 0.5, 0.48)), wash), mix(aged.mul(0.5), SOIL.mul(0.6), 0.45), low),
    rough: wash.add(low).mul(0.12),
  };
};

export const scans = { on: true };
const coat = async (
  world: World,
  { set, wide, high = wide, from, bump = 1, hue = 0.55, dirt = 1, gloss = 0 }: Coat,
  base: V3 = own(),
): Promise<Stuff> => {
  if (!scans.on) {
    const bare = new Stuff({ side: THREE.DoubleSide, roughness: 0.85 });
    bare.colorNode = base;
    return bare;
  }
  const s: Scan = await scan(set),
    m = new Stuff({ side: THREE.DoubleSide }),
    at = from ? uv().mul(vec2(from[0] / wide, from[1] / high)) : across().div(vec2(wide, high));
  const cloth = texture(s.c, at).rgb.div(vec3(...(s.mean as [number, number, number]))),
    form = texture(s.s, at),
    { colour, rough } = weathered(world, calm(base).mul(calm(cloth, hue)), dirt);
  m.name = `scan ${set}`;
  m.colorNode = colour.mul(mix(0.55, 1, form.r));
  m.roughnessNode = form.g.add(rough).sub(gloss).clamp(0.2, 1);
  m.metalnessNode = float(0);
  m.normalNode = normalMap(texture(s.n, at), vec2(bump));
  m.aoNode = form.r;
  return m;
};

const painted = (world: World, base: V3 = own(), rough = 0.42): Stuff => {
  const m = new Stuff({ side: THREE.DoubleSide }),
    at = across(),
    fine = spots(world.noise, 1.1, at).a,
    chips = smoothstep(0.66, 0.7, spots(world.noise, 0.9, at.yx).a),
    { colour, rough: more } = weathered(world, calm(base), 0.55);
  m.name = "paint";
  m.colorNode = mix(colour, mix(colour.mul(0.55), vec3(0.2, 0.16, 0.12), 0.35), chips.mul(0.5));
  m.roughnessNode = float(rough).add(fine.sub(0.5).mul(0.5)).add(more).add(chips.mul(0.3)).clamp(0.18, 0.95);
  m.normalNode = bumpMap(fine, float(0.12));
  return m;
};

const DEEP = 3.4,
  STOREY = 3.1;
const behind = (): V3 => {
  const look = positionWorld.sub(cameraPosition).normalize(),
    n = normalWorldGeometry,
    side = vec2(n.z, n.x.negate()).normalize(),
    ahead = max(abs(look.dot(n)), 0.08),
    up = positionWorld.y.div(STOREY).fract().mul(STOREY),
    along = positionWorld.xz.dot(side);
  const toCeiling = float(STOREY).sub(up).div(max(look.y, 0.001)),
    toFloor = up.div(max(look.y.negate(), 0.001)),
    toBack = float(DEEP).div(ahead),
    far = min(toBack, min(toCeiling, toFloor)),
    at = along.add(look.xz.dot(side).mul(far)),
    depth = far.mul(ahead);
  const wall = far
    .equal(toBack)
    .select(
      vec3(0.3, 0.26, 0.2).mul(at.mul(1.3).sin().mul(0.25).add(0.8)),
      far.equal(toCeiling).select(vec3(0.42, 0.4, 0.36), vec3(0.2, 0.13, 0.08)),
    );
  return wall.mul(float(1).div(depth.mul(depth).mul(0.55).add(1)));
};
const glass = (world: World, lit: number, open: boolean): Glazing => {
  const m = new Glazing({ side: THREE.DoubleSide, roughness: 0.03, metalness: 0, ior: open ? 1.6 : 1.85 }),
    fine = spots(world.noise, 6, across()).g,
    dust = smoothstep(0.45, 1, spots(world.noise, 12, across()).a);
  m.name = open ? "shop glass" : "glass";
  m.colorNode = vec3(dust.mul(0.03).add(0.006));
  m.roughnessNode = dust.mul(0.1).add(0.03);
  m.normalNode = bumpMap(fine, float(open ? 0.12 : 0.35));
  if (open) {
    m.transparent = true;
    m.depthWrite = false;
    Object.assign(m, {
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    m.opacityNode = float(0.16);
  } else m.emissiveNode = mix(behind().mul(room).mul(0.16), vec3(1, 0.62, 0.28).mul(behind().mul(2.4)), lit);
  return m;
};
const glow = (world: World): Stuff => {
  const m = painted(world),
    warm = vec3(1, 0.72, 0.42);
  m.emissiveNode = calm(own())
    .mul(warm)
    .mul(world.night ? 1.3 : 0.12);
  return m;
};

export const houseSkins = async (world: World): Promise<Record<Skin, THREE.Material>> => {
  const [brick, ashlar, rubble, render, boards, slate] = await Promise.all([
    coat(world, { set: "brick", wide: 2.5, from: [0.92, 0.9], bump: 1.1 }),
    coat(world, { set: "ashlar", wide: 2.05, from: [2.5, 2.5], bump: 1.2 }),
    coat(world, { set: "rubble", wide: 2.5, from: [1.9, 1.9], bump: 1.2 }),
    coat(world, { set: "render", wide: 2, from: [2.6, 2.6], bump: 0.8, dirt: 1.15 }),
    coat(world, { set: "boards", wide: 1.57, from: [1.15, 1.15], bump: 0.9, gloss: 0.15 }),
    coat(world, { set: "slate", wide: 3, from: [1.5, 1.6], bump: 1, dirt: 0.8, gloss: 0.12 }),
  ]);
  const seam = painted(world, own(), 0.5);
  seam.normalNode = normalMap(
    texture(
      await new THREE.TextureLoader()
        .loadAsync("/nordic/seam-n.webp")
        .then((t) => Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })),
      uv(),
    ),
    vec2(0.9),
  );
  seam.metalnessNode = float(0.25);
  return {
    brick,
    ashlar,
    rubble,
    render,
    boards,
    slate,
    seam,
    paint: painted(world),
    glass: glass(world, 0, false),
    lit: glass(world, world.night, false),
    shop: glass(world, 0, true),
    glow: glow(world),
  };
};
const trodden = ({ noise }: World, colour: V3, high: F): { colour: V3; rough: F } => {
  const at = positionWorld.xz,
    big = spots(noise, 37, at).r,
    mid = spots(noise, 11, at.yx).g,
    fine = spots(noise, 1.7, at).a,
    dust = smoothstep(0.4, 0.68, mid.mul(0.6).add(big.mul(0.4))).mul(0.3),
    damp = smoothstep(
      0.57,
      0.66,
      big
        .mul(0.55)
        .add(spots(noise, 5, at).g.mul(0.45))
        .add(float(0.5).sub(high).mul(0.09)),
    ),
    gum = smoothstep(0.79, 0.81, spots(noise, 0.75, at).a).mul(0.4);
  const worn = mix(colour, vec3(0.27, 0.245, 0.205), dust).mul(big.mul(0.5).add(fine.mul(0.4)).add(0.55));
  return { colour: mix(mix(worn, worn.mul(vec3(0.58, 0.58, 0.6)), damp), vec3(0.07), gum), rough: damp.mul(-0.36) };
};
const PALE = vec3(0.47, 0.425, 0.35),
  BASALT = vec3(0.085, 0.084, 0.086);
const flat = async (name: string, colour: boolean) => {
  const t = await new THREE.TextureLoader().loadAsync(`/paving/${name}.webp`);
  return Object.assign(t, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    flipY: false,
    anisotropy: 16,
    colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
};
const LAID: Record<Exclude<Pattern, "calcada">, readonly [Name, number, readonly [number, number, number]]> = {
  fans: ["fans", 2.4, [0.3, 0.275, 0.24]],
  herringbone: ["herringbone", 1.98, [0.29, 0.19, 0.145]],
  flags: ["flags", 2.4, [0.36, 0.335, 0.29]],
  cobbles: ["cobbles", 2, [0.29, 0.265, 0.23]],
};
export const pavingSkin = async (world: World, pattern: Pattern): Promise<Stuff> => {
  const m = new Stuff();
  m.name = `paving ${pattern}`;
  let stone: V3, form: { r: F; g: F; b: F }, way: Node;
  if (pattern === "calcada") {
    const [c, n, r, grain] = await Promise.all([
        flat("calcada", true),
        flat("calcada-n", false),
        flat("calcada-r", false),
        scan("asphalt"),
      ]),
      at = uv(),
      lum = evenly(texture(c, at).rgb),
      pale = smoothstep(0.05, 0.13, evenly(texture(c, at).level(float(3)).rgb)),
      tone = pale.greaterThan(0.5).select(lum.div(0.42), lum.div(0.02)).clamp(0.35, 1.7),
      speck = evenly(texture(grain.c, positionWorld.xz.div(0.8)).rgb).div(0.42);
    stone = mix(BASALT, PALE, pale)
      .mul(mix(1, tone, 0.75))
      .mul(mix(1, speck, 0.45));
    form = { r: smoothstep(0.35, 0.85, tone), g: texture(r, at).g, b: tone.mul(0.6) };
    way = normalMap(texture(n, at), vec2(1.3));
  } else {
    const [name, wide, tint] = LAID[pattern],
      s = await scan(name),
      at = positionWorld.xz.div(wide),
      got = texture(s.s, at);
    stone = vec3(...tint).mul(calm(texture(s.c, at).rgb.div(vec3(...(s.mean as [number, number, number]))), 0.9));
    form = got;
    way = normalMap(texture(s.n, at), vec2(1.2));
  }
  const { colour, rough } = trodden(world, stone, form.b);
  m.colorNode = colour.mul(mix(0.5, 1, form.r));
  m.roughnessNode = form.g.add(rough).clamp(0.28, 1);
  m.normalNode = way as never;
  m.aoNode = form.r;
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return m;
};

export interface Plot {
  air: THREE.Texture;
  drive: THREE.Texture;
  pave: THREE.Texture | null;
  kerb: number;
}
export const groundSkin = async (world: World, { air, drive, pave, kerb }: Plot): Promise<Stuff> => {
  const [tar, slab] = await Promise.all([scan("asphalt"), scan("flags")]),
    m = new Stuff(),
    at = uv(),
    xz = positionWorld.xz,
    seen = texture(air, at).rgb,
    soft = texture(air, at).level(float(4)).rgb,
    green = smoothstep(0.004, 0.03, seen.g.sub(max(seen.r, seen.b).mul(0.99)));
  const road = smoothstep(-0.05, 0.05, texture(drive, at).r.sub(0.50196).mul(kerb)),
    walk = pave ? smoothstep(-0.05, 0.05, texture(pave, at).r.sub(0.50196).mul(3.984)) : float(0),
    light = evenly(soft).clamp(0.08, 0.4),
    stone = max(walk, green.oneMinus().mul(road.oneMinus()).mul(0.7));
  const mean = (s: Scan) => vec3(...(s.mean as [number, number, number])),
    black = texture(tar.c, xz.div(3))
      .rgb.div(mean(tar))
      .mul(vec3(0.115, 0.113, 0.11))
      .mul(light.mul(1.6).add(0.75)),
    slabs = texture(slab.c, xz.div(2.4))
      .rgb.div(mean(slab))
      .mul(vec3(0.3, 0.285, 0.26)),
    sod = mix(vec3(0.05, 0.085, 0.022), vec3(0.12, 0.15, 0.05), spots(world.noise, 3, xz).a);
  const form = mix(vec3(0.95, 0.85, 0.5), vec3(0.95, 0.88, 0.5), road),
    { colour, rough } = trodden(world, mix(mix(mix(seen.mul(0.6), sod, green), slabs, stone), black, road), form.b);
  m.name = "ground";
  m.colorNode = colour.mul(mix(0.6, 1, form.r));
  m.roughnessNode = form.g.add(rough).clamp(0.3, 1);
  m.normalNode = normalMap(texture(tar.n, xz.div(3)), vec2(1));
  return m;
};

const CODES = { wood: 1, dyed: 2, cloth: 3, glass: 5, glow: 6, snow: 13 };
export const thingSkin = (world: World): Stuff => {
  const dye = attribute<"vec4">("dye", "vec4"),
    tone = attribute<"vec4">("tone", "vec4"),
    code = varying(
      dye.a
        .mul(255 / 16)
        .add(0.02)
        .floor(),
    ),
    is = (k: number) => abs(code.sub(k)).lessThan(0.5),
    plain = varying(dye.rgb.pow(2.2)),
    tint = varying(tone.rgb),
    painting = is(CODES.wood).or(is(CODES.dyed)).or(is(CODES.cloth));
  const m = painted(world, painting.select(plain.mul(tint), plain) as unknown as V3, 0.5);
  m.name = "things";
  m.opacityNode = is(CODES.snow).select(float(0), float(1)) as unknown as F;
  m.alphaTest = 0.5;
  m.roughnessNode = is(CODES.cloth).select(
    float(0.92),
    is(CODES.glass).select(
      float(0.08),
      is(CODES.wood).select(float(0.75), spots(world.noise, 0.6, across()).a.mul(0.35).add(0.28)),
    ),
  ) as unknown as F;
  m.emissiveNode = is(CODES.glow).select(
    plain.mul(vec3(2.6, 1.75, 0.95)).mul(world.night * 2.2),
    vec3(0),
  ) as unknown as V3;
  return m;
};

export const stallSkin = (world: World): Stuff => {
  const m = painted(world, attribute<"vec4">("color", "vec4").rgb, 0.7);
  m.name = "stalls";
  return m;
};

const STONES: readonly [RegExp, Coat][] = [
  [/brick/, { set: "brick", wide: 2.5 }],
  [/slate|shingle|roof/i, { set: "slate", wide: 3 }],
  [/ashlar|smooth|limestone/, { set: "ashlar", wide: 2.05 }],
  [/sandstone|stone|masonry|shore/, { set: "rubble", wide: 2.5 }],
  [/wood|timber|plank/, { set: "boards", wide: 1.57 }],
  [/^wall|housewall/, { set: "brick", wide: 2.5 }],
  [/concrete|stucco|render|plaster/, { set: "render", wide: 2 }],
];
const made = new Map<string, Promise<THREE.Material>>();
export const pieceSkin = (world: World, key: string, colour: number, rough: number): Promise<THREE.Material> => {
  const old = made.get(key);
  if (old) return old;
  const { r, g, b } = new THREE.Color(colour),
    base = attribute<"vec3">("color", "vec3").rgb.mul(vec3(r, g, b)),
    row = STONES.find(([word]) => word.test(key)),
    fresh: Promise<THREE.Material> = /glass|pane/i.test(key)
      ? Promise.resolve(glass(world, 0, false))
      : row
        ? coat(world, row[1], base)
        : Promise.resolve(painted(world, base, rough));
  made.set(key, fresh);
  return fresh;
};
export const lightsUp = (much: number): void => {
  room.value = much;
};
