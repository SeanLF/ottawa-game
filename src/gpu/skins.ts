import { chanceNode } from "../core/chance.ts";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  abs,
  attribute,
  bumpMap,
  cameraPosition,
  cameraViewMatrix,
  float,
  max,
  min,
  mix,
  normalMap,
  normalView,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  renderGroup,
  step,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  varying,
  select,
  Fn,
  If,
  struct,
} from "three/tsl";
import type { Skin } from "../nordic/soup.ts";
import { family } from "../contracts/material-looks.ts";
import type { Lies } from "../contracts/surfaces.ts";
import type { Pattern } from "../contracts/paving.ts";
import { named } from "../draw/blocks/named.ts";
import { lights, shut } from "../draw/blocks/now.ts";
import { PLANS } from "../design/shops.ts";
import { THEN } from "../old/trades.ts";
import { Glazing, Stuff } from "./light.ts";
import { lying, spots, type World } from "../draw/blocks/weather.ts";
import { evenly, fetched, scan, type Scan, type Name } from "./sets.ts";
import { pictureWide } from "../contracts/textures.ts";
import { LAID, mossy } from "./paving-look.ts";
import { setted, slabbed } from "./slabs.ts";
import { pitched } from "./pitch.ts";
import { aged, copperSkin, patinaOf } from "./copper.ts";
import { stoneWall } from "./stone.ts";
import { knownOf } from "./known.ts";
import { flatRoof } from "./felt.ts";
import { type Finish, FINISHES, SURFACE_DEFAULT, SURFACES } from "./part.ts";
import { carved } from "./carved.ts";
import { LEFT_ON, openings, type Wall } from "./openings.ts";
import { flameHere } from "./years.ts";
import { neonHere, neonPane } from "../neon/tsl.ts";
import { across, type Ledges, weathered } from "./wear.ts";
import window from "./window.json" with { type: "json" };
import { raisedNormal, roomAverage, roomFinish, type RoomView, windowLight } from "./window.ts";

type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
export type { World };
type F = Node<"float">;
interface Coat {
  set: Name;
  wide: number;
  high?: number;
  from?: readonly [number, number];
  bump?: number;
  hue?: number;
  dirt?: number | F;
  gloss?: number;
  ledges?: Ledges;
}

const CALM = 0.88,
  room = uniform(1).setGroup(renderGroup);
export const calm = (c: V3, much = CALM): V3 => mix(vec3(evenly(c)), c, much);
const MORTAR = vec3(0.4, 0.36, 0.31),
  fired = (c: V3): V3 => mix(calm(c, 0.74), MORTAR, 0.16) as unknown as V3;
const sides = () => {
  const n = normalWorldGeometry,
    x = n.x.mul(n.x),
    z = n.z.mul(n.z);
  return { east: x.div(max(x.add(z), 0.0001)), flat: smoothstep(0.72, 0.8, abs(n.y)) };
};
const around = (map: THREE.Texture, wide: number | V2, high = wide): Node<"vec4"> => {
  const { east, flat } = sides(),
    size = typeof wide === "number" ? vec2(wide, high as number) : wide,
    p = positionWorld;
  return mix(
    mix(texture(map, p.xy.div(size)), texture(map, p.zy.div(size)), east),
    texture(map, p.xz.div(size)),
    flat,
  ) as Node<"vec4">;
};
const leaning = (map: THREE.Texture, size: V2, much: F): V3 => {
  const { east, flat } = sides(),
    t = around(map, size).xy.mul(2).sub(1).mul(much),
    wall = vec3(t.x.mul(east.oneMinus()), t.y, t.x.mul(east));
  return normalView
    .add(cameraViewMatrix.mul(vec4(mix(wall, vec3(t.x, 0, t.y), flat), 0)).xyz)
    .normalize() as unknown as V3;
};
const own = (): V3 => attribute<"vec3">("color", "vec3").rgb;

export const scans = { on: true };
export const coat = (
  world: World,
  { set, wide, high = wide, from, bump = 1, hue = 0.55, dirt = 1, gloss = 0, ledges }: Coat,
  base: V3,
  as: Lies,
): Stuff => {
  if (!scans.on) {
    const bare = new Stuff({ side: THREE.DoubleSide, roughness: 0.85 });
    bare.colorNode = base;
    return bare;
  }
  const s: Scan = scan(set),
    m = new Stuff({ side: THREE.DoubleSide }),
    at = from ? uv().mul(uniform(new THREE.Vector2(from[0] / wide, from[1] / high))) : null,
    size = uniform(new THREE.Vector2(wide, high)),
    much = uniform(bump),
    seen = (map: THREE.Texture) => (at ? texture(map, at) : around(map, size));
  const cloth = seen(s.c).rgb.div(uniform(new THREE.Vector3(...(s.mean as [number, number, number])))),
    form = seen(s.s),
    tinted = mix(vec3(evenly(cloth)), cloth, uniform(hue)),
    grime = typeof dirt === "number" ? uniform(dirt) : dirt,
    { colour, rough } = weathered(world, calm(base).mul(tinted), grime, true, ledges);
  m.name = `scan ${set}`;
  const top = lying(world, {
    as,
    colour: colour.mul(mix(0.55, 1, form.r)),
    rough: form.g.add(rough).sub(uniform(gloss)).clamp(0.2, 1),
    high: form.b,
    normal: (at ? normalMap(texture(s.n, at), vec2(much)) : leaning(s.n, size, much.mul(0.8))) as unknown as V3,
  });
  m.colorNode = top.colour;
  m.roughnessNode = top.rough;
  m.metalnessNode = float(0);
  m.normalNode = top.normal;
  m.aoNode = form.r;
  return m;
};

export const painted = (world: World, base: V3 = own(), rough = 0.42, as: Lies): Stuff => {
  const m = new Stuff({ side: THREE.DoubleSide }),
    fine = around(world.noise, 1.1).a,
    chips = smoothstep(0.72, 0.76, around(world.noise, 0.24).g),
    { colour, rough: more } = weathered(world, calm(base), 0.55);
  m.name = "paint";
  const top = lying(world, {
    as,
    colour: mix(colour, mix(colour.mul(0.55), vec3(0.2, 0.16, 0.12), 0.25), chips.mul(0.3)),
    rough: uniform(rough).add(fine.sub(0.5).mul(0.16)).add(more).add(chips.mul(0.3)).clamp(0.18, 0.95),
    normal: bumpMap(fine, float(0.003)) as unknown as V3,
  });
  m.colorNode = top.colour;
  m.roughnessNode = top.rough;
  m.normalNode = top.normal;
  return m;
};

export const metal = (world: World, base: V3 = own(), rough = 0.38, share = 0.85): Stuff => {
  const m = new Stuff({ side: THREE.DoubleSide }),
    sheet = around(world.noise, 3.2).r.sub(0.5),
    grain = around(world.noise, 0.09, 1.6).a.sub(0.5),
    { colour, rough: more } = weathered(world, calm(base), 0.3);
  m.name = "metal";
  m.colorNode = colour.mul(sheet.mul(0.12).add(1));
  m.roughnessNode = uniform(rough).add(sheet.mul(0.22)).add(grain.mul(0.12)).add(more).clamp(0.2, 0.9);
  m.metalnessNode = uniform(share);
  return m;
};

const DEEP = 3.4,
  STOREY = 3.1;
const behind = (interior?: RoomView): V3 => {
  const look = positionWorld.sub(cameraPosition).normalize(),
    n = normalWorldGeometry,
    side = vec2(n.z, n.x.negate()).normalize(),
    ahead = max(abs(look.dot(n)), 0.08),
    legacyUp = positionWorld.y.div(STOREY).fract().mul(STOREY),
    up = interior ? mix(interior.up, legacyUp, interior.shop) : legacyUp,
    high = interior ? mix(interior.high, STOREY, interior.shop) : float(STOREY),
    along = positionWorld.xz.dot(side);
  const toCeiling = high.sub(up).div(max(look.y, 0.001)),
    toFloor = up.div(max(look.y.negate(), 0.001)),
    toBack = float(DEEP).div(ahead),
    far = min(toBack, min(toCeiling, toFloor)),
    at = along.add(look.xz.dot(side).mul(far)),
    depth = far.mul(ahead);
  const oldWall = vec3(0.3, 0.26, 0.2).mul(at.mul(1.3).sin().mul(0.25).add(0.8)),
    finish = interior ? roomFinish(interior, at as unknown as F, depth as unknown as F) : undefined,
    backWall = finish && interior ? mix(finish.wall, oldWall, interior.shop) : oldWall,
    ceiling = finish?.ceiling ?? vec3(0.42, 0.4, 0.36),
    wall = far.equal(toBack).select(backWall, far.equal(toCeiling).select(ceiling, vec3(0.2, 0.13, 0.08)));
  const colour = wall.mul(float(1).div(depth.mul(depth).mul(0.55).add(1)));
  return interior ? (mix(roomAverage, colour, interior.detail) as unknown as V3) : colour;
};
const roomHere = (): F => {
  const side = vec2(normalWorldGeometry.z, normalWorldGeometry.x.negate()).normalize();
  return chanceNode(vec2(positionWorld.xz.dot(side).div(DEEP).floor(), positionWorld.y.div(STOREY).floor()));
};
type Lit = "never" | "always" | "office" | "room";
const OFFICE = -1.5;
const SOLD = 2,
  STORE = 10;
const litRoom = (): F => {
  const code = attribute<"vec4">("room", "vec4").z as unknown as F,
    sort = code
      .greaterThan(THEN - 0.5)
      .select(STORE, code.add(0.5).div(PLANS).floor().clamp(0, 11))
      .toInt(),
    open = smoothstep(-0.04, 0.04, shut.element(sort) as unknown as F),
    kept = lights.element(step(OFFICE, code).toInt()) as unknown as F,
    told = varying(code.greaterThan(-0.5).select(mix(LEFT_ON, 1, open).add(SOLD), kept)) as unknown as F;
  return told.greaterThan(SOLD - 0.5).select(told.sub(SOLD), step(roomHere(), told)) as unknown as F;
};
const litShare = (world: World, when: Lit): F => {
  if (when === "never") return float(0) as unknown as F;
  if (when === "always") return world.night as unknown as F;
  const on = when === "room" ? litRoom() : step(roomHere(), lights.element(0) as unknown as F);
  return on.mul(world.night) as unknown as F;
};
const glass = (world: World, lit: Lit, open: boolean): Glazing => {
  const m = new Glazing({ side: THREE.DoubleSide, roughness: 0.03, metalness: 0, ior: open ? 1.6 : 1.85 }),
    fine = spots(world.noise, 6, across()).g,
    dust = smoothstep(0.45, 1, spots(world.noise, 12, across()).a);
  const top = open ? float(0) : step(0.98, normalWorldGeometry.y),
    grit = spots(world.noise, 0.7, positionWorld.xz).a;
  m.name = open ? "shop glass" : "glass";
  m.colorNode = mix(vec3(dust.mul(0.004).add(0.008)), vec3(0.2, 0.195, 0.185).mul(grit.mul(0.4).add(0.8)), top);
  m.roughnessNode = mix(dust.mul(0.03).add(0.03), 0.95, top);
  m.normalNode = bumpMap(fine, float(open ? 0.002 : 0.004));
  if (open) {
    m.transparent = true;
    m.depthWrite = false;
    Object.assign(m, {
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    m.opacityNode = float(0.16);
  } else {
    const at = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2,
      strength = neonHere(at).x as unknown as F,
      glassGlow = mix(
        behind().mul(room).mul(0.16),
        vec3(1, 0.62, 0.28).mul(behind().mul(2.4)),
        litShare(world, lit),
      ).mul(top.oneMinus()) as unknown as V3;
    m.emissiveNode = flameHere(neonPane(glassGlow, roomHere(), strength));
  }
  return m;
};
const glow = (world: World): Stuff => {
  const m = painted(world, own(), 0.42, "thing"),
    warm = vec3(1, 0.72, 0.42);
  m.emissiveNode = calm(own()).mul(warm).mul(world.night.mul(1.2).add(0.12));
  return m;
};

const DRESSED = vec3(0.5, 0.47, 0.41),
  PANEL = vec3(0.09, 0.1, 0.105);
const Look = struct({ colour: "vec3", rough: "float", metal: "float", ao: "float" });
type StructNode = ReturnType<typeof Look>;
interface Faceted {
  get: ((name: "colour") => V3) & ((name: "rough" | "metal" | "ao") => F);
}
const facets = (from: Stuff) =>
  Object.entries({ colour: from.colorNode, rough: from.roughnessNode, metal: from.metalnessNode, ao: from.aoNode });
const lookOf = (finish: F, sources: Record<Finish, Stuff>): Faceted =>
  Fn(() => {
    const out = (Look(vec3(0), float(0.8), float(0), float(1)) as unknown as { toVar: () => StructNode }).toVar(),
      take = (from: Stuff) => () => {
        for (const [name, node] of facets(from)) if (node) out.get(name).assign(node as never);
      },
      [first, ...others] = FINISHES;
    others.reduce(
      (chain, name, k) => chain.ElseIf(finish.lessThan(k + 1.5), take(sources[name])),
      If(finish.lessThan(0.5), take(sources[first])),
    );
    return out;
  })() as unknown as Faceted;
const surfaceValue = (id: Wall["id"], key: keyof typeof SURFACE_DEFAULT): F =>
  [...SURFACES].reduce<F>((amount, [look, options]) => {
    const value = options[key];
    return value === undefined ? amount : (select(id.equal(look), float(value), amount) as F);
  }, float(SURFACE_DEFAULT[key]));

export const wallSkin = (world: World, from: Wall, side: THREE.Side = THREE.DoubleSide): THREE.NodeMaterial => {
  const seen = openings(from),
    dirt = surfaceValue(from.id, "wear"),
    { ledges } = seen,
    dressed = mix(calm(seen.tone).mul(1.3), DRESSED, 0.3),
    slope = pitched(seen.tone as unknown as V3),
    tone = mix(
      mix(mix(seen.tone, dressed, seen.trim), PANEL, seen.panel),
      slope.colour,
      slope.roof.mul(seen.hole.oneMinus()),
    ) as unknown as V3,
    sources: Record<Finish, Stuff> = {
      paint: painted(world, tone, 0.72, "thing"),
      metal: metal(world, tone),
      boards: coat(world, { set: "boards", wide: 1.57, bump: 0.9, gloss: 0.15, ledges }, tone, "thing"),
      ashlar: coat(world, { set: "ashlar", wide: 2.05, bump: 1.2, dirt, ledges }, tone, "thing"),
      brick: coat(world, { set: "brick", wide: 2.5, bump: 1.1, hue: 0.3, ledges }, fired(tone), "thing"),
      copper: copperSkin(world, patinaOf(tone)),
    };
  const look = lookOf(seen.finish, sources),
    normal = FINISHES.reduceRight<V3>(
      (rest, finish, k) =>
        select(seen.finish.lessThan(k + 0.5), sources[finish].normalNode ?? normalView, rest) as unknown as V3,
      normalView as unknown as V3,
    );
  const part = new Stuff({ side }),
    { hole, pane, bar, frame, lit, stone, cover, interior } = seen,
    flat = max(pane, hole.mul(0.6)),
    clear = pane.sub(bar).max(0),
    wall = mix(look.get("colour"), vec3(...(window.stone.colour as [number, number, number])), stone.face)
      .mul(hole.sub(pane).clamp(0, 1).mul(seen.reveal.oneMinus()).oneMinus())
      .mul(seen.shade)
      .mul(mix(1, window.stone.shade, stone.shadow));
  part.name = "part";
  part.colorNode = wall
    .mul(pane.oneMinus())
    .add(mix(vec3(0.012), cover.colour, cover.mask).mul(clear))
    .add(frame.mul(bar));
  part.normalNode = mix(mix(normal, raisedNormal(stone.height), stone.face), normalView, flat).normalize();
  part.roughnessNode = mix(mix(look.get("rough"), window.stone.roughness, stone.face), float(0.05), pane).add(
    bar.mul(0.55),
  );
  part.aoNode = mix(look.get("ao"), float(1), pane);
  part.metalnessNode = look.get("metal").mul(max(pane, stone.face).oneMinus());
  const paneGlow = windowLight(behind(interior), world.night as unknown as F, room, lit, interior)
      .mul(clear)
      .mul(mix(1, window.room.coverTransmission, cover.mask)) as unknown as V3,
    neonAt = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2;
  const paneTint = flameHere(neonPane(paneGlow, seen.own, neonHere(neonAt).x as unknown as F, interior.detail));
  part.emissiveNode = seen.shop.greaterThan(0.5).select(paneGlow, paneTint);
  return carved(flatRoof(world, part, surfaceValue(from.id, "roofLight")));
};
export const houseSkins = (world: World): Record<Skin, THREE.NodeMaterial> => {
  const [brick, ashlar, rubble, render, boards, slate] = [
    coat(world, { set: "brick", wide: 2.5, from: [0.92, 0.9], bump: 1.1, hue: 0.3 }, fired(own()), "thing"),
    coat(world, { set: "ashlar", wide: 2.05, from: [2.5, 2.5], bump: 1.2 }, own(), "thing"),
    coat(world, { set: "rubble", wide: 2.5, from: [1.9, 1.9], bump: 1.2 }, own(), "thing"),
    coat(world, { set: "render", wide: 2, bump: 0.8, dirt: 1.15 }, own(), "thing"),
    coat(world, { set: "boards", wide: 1.57, from: [1.15, 1.15], bump: 0.9, gloss: 0.15 }, own(), "thing"),
    coat(world, { set: "slate", wide: 3, from: [1.5, 1.6], bump: 1, dirt: 0.8, gloss: 0.12 }, own(), "thing"),
  ];
  const seam = painted(world, own(), 0.5, "thing");
  seam.normalNode = normalMap(texture(fetched("/nordic/seam-n.webp", {}), uv()), vec2(0.9));
  seam.metalnessNode = float(0.25);
  return {
    brick,
    ashlar,
    rubble,
    render,
    boards,
    slate,
    seam,
    copper: copperSkin(world, aged(30)),
    paint: painted(world, own(), 0.42, "thing"),
    glass: glass(world, "never", false),
    lit: glass(world, "always", false),
    shop: glass(world, "never", true),
    glow: glow(world),
  };
};
export const trodden = ({ noise }: World, colour: V3, high: F): { colour: V3; rough: F } => {
  const worn = spots(noise, 41);
  return { colour: colour.mul(worn.g.mul(0.16).add(0.92)), rough: high.sub(0.5).mul(0.08) };
};
const PALE = vec3(0.47, 0.425, 0.35),
  BASALT = vec3(0.085, 0.084, 0.086);
const flat = (name: string, colour: boolean): THREE.Texture =>
  fetched(`/paving/${name}.webp`, {
    flipY: false,
    anisotropy: 16,
    colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
const SETTS = 10;
export const pavingSkin = (world: World, pattern: Pattern, from?: V2): Stuff => {
  const m = named(family("paving", pattern), new Stuff());
  let stone: V3, form: { r: F; g: F; b: F }, way: Node;
  if (pattern === "calcada") {
    const [c, n, r, grain] = [
        flat("calcada", true),
        flat("calcada-n", false),
        flat("calcada-r", false),
        scan("render"),
      ],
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
  } else if (pattern === "slab" || pattern === "stone") {
    const name = pattern,
      wide = pictureWide(name),
      c = flat(name, true),
      r = flat(`${name}-r`, false),
      n = flat(`${name}-n`, false),
      at = positionWorld.xz.div(wide),
      pic = texture(c, at).rgb.mul(2),
      built = pattern === "slab" ? slabbed(world, pic, positionWorld.xz) : setted(world, pic, positionWorld.xz),
      rough = texture(r, at).g.mul(0.5).add(0.75);
    stone = built.stone;
    form = {
      r: built.form.r,
      g: built.form.g.mul(rough).clamp(0.25, 1),
      b: built.form.b,
    };
    way = normalMap(texture(n, at), vec2(0.85));
  } else if (pattern === "kerb") {
    const grain = scan("render"),
      cell = uv().mul(SETTS),
      f = cell.fract().sub(0.5).abs(),
      edge = max(f.x, f.y),
      one = chanceNode(cell.floor()),
      worn = around(world.noise, 0.4).a.mul(0.05),
      block = smoothstep(0.43, 0.475, edge.add(worn)).oneMinus(),
      speck = evenly(texture(grain.c, positionWorld.xz.div(0.8)).rgb).div(0.42);
    stone = mix(vec3(0.035, 0.032, 0.028), vec3(0.105, 0.106, 0.112).mul(one.mul(0.5).add(0.75)).mul(speck), block);
    form = { r: mix(0.4, 1, block), g: mix(0.95, 0.68, block), b: block };
    way = bumpMap(smoothstep(0.36, 0.5, edge.add(worn)).oneMinus(), float(0.5));
  } else {
    const [name, wide, tint] = LAID[pattern],
      s = scan(name),
      at = positionWorld.xz.div(wide),
      got = texture(s.s, at);
    stone = vec3(...tint).mul(calm(texture(s.c, at).rgb.div(vec3(...(s.mean as [number, number, number]))), 0.9));
    form = got;
    stone = mossy(world, stone, form.b, pattern);
    way = normalMap(texture(s.n, at), vec2(1.2));
  }
  const { colour, rough } = trodden(world, stone, form.b);
  const walk = pattern === "slab" || pattern === "stone",
    top = lying(world, {
      as: walk ? "walk" : "square",
      colour: colour.mul(mix(0.5, 1, form.r)),
      rough: form.g.add(rough).clamp(0.28, 1),
      high: form.b,
      normal: way as unknown as V3,
    });
  m.colorNode = top.colour;
  m.roughnessNode = top.rough;
  m.normalNode = top.normal;
  m.aoNode = form.r;
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return m;
};

export const stallSkin = (world: World): Stuff => {
  const m = painted(world, attribute<"vec4">("color", "vec4").rgb, 0.7, "thing");
  m.name = "stalls";
  return m;
};

const DEEPEST = 0.4;
const quarried = (c: V3): V3 => {
  const lum = evenly(c).max(0.004);
  return calm(c, 0.8).mul(lum.div(-0.3).exp().oneMinus().mul(DEEPEST).add(0.035).div(lum)) as unknown as V3;
};
const sheeted = (world: World, key: string, base: V3, age?: number): Stuff => {
  if (age !== undefined) return copperSkin(world, aged(age));
  const m = painted(world, base, 0.62, "thing"),
    { colour, roof } = pitched(m.colorNode as unknown as V3, /copper|tin|seam|corrugated/.test(key));
  m.name = "sheet metal";
  m.colorNode = mix((m.colorNode as unknown as V3).mul(0.8), colour, roof);
  return m;
};
const made = new Map<string, THREE.NodeMaterial>();
export const stoneSkin = (world: World, key: string, base: V3, rough: number, as: Lies): THREE.NodeMaterial => {
  const row = knownOf(key);
  if (row?.as === "stone") return stoneWall(world, base, as, row.dressed);
  if (row?.as === "coat") return coat(world, row, row.quarried ? quarried(base) : base, as);
  if (row?.as === "sheet") return sheeted(world, key, base, row.age);
  if (row?.as === "metal") return metal(world, base, row.rough, row.share);
  return painted(world, base, row?.rough ?? rough, as);
};
export const paneSkin = (world: World, open = false, lit: Lit = "never"): THREE.NodeMaterial => glass(world, lit, open);
export const pieceSkin = (world: World, key: string, colour: number, rough: number): THREE.NodeMaterial => {
  const old = made.get(key);
  if (old) return old;
  const { r, g, b } = new THREE.Color(colour),
    fresh = /glass|pane/i.test(key) ? paneSkin(world) : stoneSkin(world, key, own().mul(vec3(r, g, b)), rough, "thing");
  made.set(key, fresh);
  return fresh;
};
export const lightsUp = (much: number): void => {
  room.value = much;
};
