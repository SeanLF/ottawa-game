import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  batchColor,
  cameraViewMatrix,
  float,
  max,
  mix,
  normalView,
  positionWorld,
  smoothstep,
  step,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Pattern } from "../contracts/paving.ts";
import { CELL } from "../core/core";
import { ACROSS, DOWN, GRATE, STUDS } from "../draw/covers-art";
import { effects } from "./effects";
import type { Told } from "./effects/told";
import { kindOf, type Kind } from "./kinds";
import { Leaf, Paint, Stuff } from "./light";
import { ofObject, ownOf } from "./own";
import { evenly, spots } from "./sets";
import { alive } from "./rest";
import * as shapes from "./shapes";
import { groundSkin, houseSkins, painted, paneSkin, pavingSkin, sortOf, stoneSkin, thingSkin } from "./skins";
import type { World } from "./skins";
import { oldHere } from "./years";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const absent = new Map<string, number>();
const nameOf = (m: THREE.Material, o: THREE.Object3D): string => {
  const key = m.name || m.customProgramCacheKey();
  return key && key.length < 60 && !key.startsWith("onBefore") && !key.startsWith("(")
    ? key
    : `${m.type} ${o.name || o.parent?.name || ""}`;
};
export const missing = (): Record<string, number> => Object.fromEntries(absent);
const four = (name: string) => attribute<"vec4">(name, "vec4"),
  three = (name: string) => attribute<"vec3">(name, "vec3"),
  is = (code: F, k: number): F => step(code.sub(k).abs(), 0.5) as unknown as F;
const unpacked = (packed: F, power: number): V3 =>
  vec3(packed.div(65536).floor().mod(256), packed.mod(65536).div(256).floor(), packed.mod(256)).div(255).pow(power);
type Rgb = readonly [number, number, number];
const among = (code: F, colours: readonly Rgb[]): V3 =>
  colours.reduce<V3>((all, c, k) => mix(all, vec3(...c), is(code, k)) as unknown as V3, vec3(...colours[0]));
const STATES = [
  "side",
  "shadowSide",
  "transparent",
  "opacity",
  "alphaTest",
  "depthWrite",
  "depthTest",
  "colorWrite",
  "polygonOffset",
  "polygonOffsetFactor",
  "polygonOffsetUnits",
  "blending",
  "fog",
  "metalness",
] as const;
const MASONRY = [
    [0.42, 0.39, 0.33],
    [0.44, 0.42, 0.38],
    [0.19, 0.14, 0.09],
    [0.66, 0.65, 0.62],
    [0.12, 0.12, 0.09],
    [0.36, 0.25, 0.15],
    [0.3, 0.26, 0.2],
    [0.13, 0.15, 0.06],
    [0.3, 0.18, 0.1],
    [0.55, 0.4, 0.3],
    [0.09, 0.16, 0.045],
    [0.66, 0.45, 0.48],
    [0.6, 0.44, 0.24],
    [0.4, 0.46, 0.46],
    [0.24, 0.23, 0.2],
    [0.7, 0.74, 0.8],
    [0.28, 0.2, 0.12],
  ] as const,
  PLAIN = [3, 4, 9, 10, 11, 12, 13, 15],
  WOODEN = [2, 5, 8, 16],
  PAINTS = [
    [0.42, 0.075, 0.045],
    [0.42, 0.075, 0.045],
    [0.045, 0.165, 0.235],
    [0.55, 0.33, 0.055],
    [0.075, 0.2, 0.12],
  ] as const,
  TRACK = [
    [0.26, 0.24, 0.21],
    [0.28, 0.26, 0.24],
    [0.02, 0.022, 0.023],
    [0.66, 0.6, 0.43],
    [0.55, 0.48, 0.36],
    [0.1, 0.1, 0.1],
    [0.36, 0.35, 0.33],
  ] as const,
  BRICKS = [
    [0.33, 0.16, 0.11],
    [0.4, 0.24, 0.17],
    [0.46, 0.41, 0.34],
    [0.36, 0.34, 0.32],
    [0.52, 0.48, 0.41],
    [0.29, 0.19, 0.15],
  ] as const;

const paneOn = (world: World, m: THREE.MeshStandardNodeMaterial, how: V4, seed: F): void => {
  const long = how.y.max(1),
    top = how.z,
    at = vec2(
      how.x.mul(long.div(2.7).round().max(1)).div(long),
      how.w.mul(top.div(3.4).floor().max(1)).div(top.max(1)),
    ),
    cell = at.floor(),
    f = at.fract(),
    soft = at.fwidth().max(0.002),
    edge = (v: F, a: number, b: number, w: F) => smoothstep(a, w.add(a), v).mul(smoothstep(b, w.add(b), v).oneMinus()),
    pane = edge(f.x, 0.28, 0.72, soft.x)
      .mul(edge(f.y, 0.26, 0.76, soft.y))
      .mul(step(how.w, top.sub(0.6))),
    one = shapes.chance(cell.add(seed.floor())),
    lit = step(0.55, one).mul(world.night);
  m.colorNode = mix(m.colorNode as V3, vec3(0.02, 0.025, 0.03).add(one.mul(0.03)), pane);
  m.roughnessNode = mix(m.roughnessNode as F, float(0.08), pane);
  m.emissiveNode = vec3(1, 0.62, 0.28).mul(lit).mul(pane).mul(0.9);
};
const holes = new WeakMap<THREE.Material, F>();
const makers = (world: World) => {
  const coats = houseSkins(world);
  return {
    ground: () => {
      const at = vec2(positionWorld.x, positionWorld.z.negate()).sub(ofObject.pair("corner")).div(CELL),
        m = groundSkin(world, {
          at,
          air: (p) => ofObject.picture("air", p) as never,
          drive: (p) => ofObject.picture("drive", p) as never,
          pave: (p) => ofObject.picture("pave", p) as never,
          kerb: ofObject.number("kerb"),
        });
      m.colorNode = vec4(m.colorNode as V3, step(ofObject.picture("mask", at).b, 0.512));
      m.alphaTest = 0.5;
      return m;
    },
    road: (key: string) => {
      const tar = vec3(0.15, 0.147, 0.142),
        slab = vec3(0.33, 0.315, 0.29),
        base =
          key === "deck"
            ? mix(slab, tar, step(2.5, attribute<"float">("rim", "float")))
            : key === "track"
              ? among(three("way").z, TRACK)
              : tar;
      return stoneSkin(world, "asphalt", mix(base, vec3(0.215, 0.176, 0.13), oldHere()) as unknown as V3, 0.9);
    },
    paving: (key: string) => pavingSkin(world, key.slice("paving ".length) as Pattern),
    house: (key: string) => {
      const name = key.slice("nordic ".length);
      return coats[(name === "shop glass" ? "shop" : name) as keyof typeof coats] ?? coats.paint;
    },
    piece: (key: string) => stoneSkin(world, key, three("color").rgb.mul(ofObject.color()), 0.7),
    masonry: (key: string) => {
      const sort = four("look").z,
        base = varying(among(sort.floor(), MASONRY)) as unknown as V3,
        skin = (name: string, tone: V3) => stoneSkin(world, name, tone, 0.9) as THREE.MeshStandardNodeMaterial,
        m = skin("masonry", base);
      if (key === "shore") {
        const kind = varying(sort),
          made = (kinds: readonly number[]) =>
            varying(kinds.reduce<F>((sum, k) => sum.add(is(sort.floor(), k)) as unknown as F, float(0))),
          dye = varying(among(sort.fract().mul(10).round(), PAINTS)) as unknown as V3,
          tone = mix(base, dye, made([8])) as unknown as V3,
          wood = skin("wood", tone),
          plain = made(PLAIN),
          wooden = made(WOODEN),
          either = <T extends V3 | F>(stone: unknown, board: unknown, flat: unknown): T =>
            mix(mix(stone as V3, board as V3, wooden), flat as V3, plain) as unknown as T;
        m.colorNode = either<V3>(m.colorNode, wood.colorNode, tone);
        m.normalNode = either<V3>(m.normalNode, wood.normalNode, normalView).normalize();
        m.roughnessNode = either<F>(m.roughnessNode, wood.roughnessNode, float(0.85));
        m.aoNode = either<F>(m.aoNode, wood.aoNode, float(1));
        m.positionNode = shapes.told();
        m.emissiveNode = vec3(1, 0.56, 0.22).mul(step(11.5, kind)).mul(step(kind, 12.5)).mul(world.night.mul(2.6));
      }
      return m;
    },
    brick: () => {
      const who = four("who"),
        how = four("how"),
        dyed = step(who.w, -0.5),
        seed = who.x.abs().mul(7.31).floor().mod(BRICKS.length),
        m = stoneSkin(
          world,
          "brick",
          varying(mix(among(seed, BRICKS), unpacked(who.w.negate().sub(1).max(0), 2.2), dyed)) as unknown as V3,
          0.85,
        ) as THREE.MeshStandardNodeMaterial;
      paneOn(world, m, varying(how) as unknown as V4, varying(who.x));
      m.positionNode = shapes.lifted();
      return m;
    },
    roof: () => {
      const at = vec2(positionWorld.x, positionWorld.z.negate()).sub(ofObject.pair("corner")).div(CELL),
        seen = ofObject.picture("air", at.clamp(0.002, 0.998)) as unknown as V4,
        m = painted(world, mix(vec3(0.2, 0.195, 0.19), seen.rgb.mul(0.65), 0.6) as unknown as V3, 0.9);
      m.positionNode = shapes.lifted();
      return m;
    },
    thing: () => thingSkin(world),
    placed: () => {
      const ink = varying(four("color")),
        code = ink.a.mul(10).add(0.5).floor(),
        m = painted(world, ink.rgb as unknown as V3, 0.75);
      m.emissiveNode = ink.rgb
        .mul(is(code, 5))
        .mul(vec3(1, 0.78, 0.48))
        .mul(world.night.mul(0.3));
      m.positionNode = shapes.unsnowed();
      return m;
    },
    car: () => {
      const ink = four("color"),
        kind = varying(ink.a),
        code = batchColor.x,
        worn = step(code, -0.0001),
        paint = varying(unpacked(mix(code, code.negate().sub(1), worn), 2)),
        body = step(kind.sub(0.5).abs(), 0.1),
        pane = step(kind.sub(0.25).abs(), 0.1),
        m = new Paint({ side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.06 });
      m.colorNode = varying(ink.rgb).mul(mix(vec3(1), paint, body));
      m.roughnessNode = mix(mix(float(0.6), float(0.38), body), float(0.04), pane);
      m.clearcoatNode = body;
      m.emissiveNode = step(0.95, kind)
        .mul(vec3(1, 0.03, 0.02))
        .mul(world.night.mul(0.4).add(batchColor.w.clamp(0, 1).mul(1.3)))
        .add(
          step(0.68, kind)
            .mul(step(kind, 0.95))
            .mul(vec3(1, 0.92, 0.78))
            .mul(world.night.mul(2.6).add(0.15)),
        );
      m.positionNode = shapes.rolling();
      return m;
    },
    folk: (key: string) => {
      const him = key.startsWith("self"),
        garb = attribute<"float">("garb", "float").add(0.5).floor(),
        wear = him ? ofObject.four("wear") : four("wear"),
        dye = (v: F) => unpacked(v.max(0), 2.2),
        upper = dye(wear.x),
        lower = dye(wear.y),
        shoes = dye(wear.z),
        coat = mix(
          mix(mix(upper, vec3(0.42, 0.33, 0.24), is(garb, 4)), lower, step(4.5, garb)),
          shoes,
          step(7.5, garb),
        ),
        cloth = varying(step(0.5, garb)),
        seen = ofObject.map(uv()) as unknown as V4,
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.85 });
      m.colorNode = mix(seen.rgb, varying(coat), cloth);
      m.roughnessNode = mix(float(0.6), float(0.92), cloth);
      m.positionNode = him ? shapes.himself() : shapes.walking();
      return m;
    },
    beast: () => {
      const ink = four("color"),
        coat = four("coat"),
        m = new Stuff({ roughness: 0.95 });
      m.colorNode = varying(mix(ink.rgb, coat.rgb, ink.a));
      m.positionNode = shapes.walking();
      return m;
    },
    leaf: () => {
      const seen = ofObject.map(uv()) as unknown as V4,
        tone = varying(shapes.treeTone()),
        fall = shapes.live.season.y.mul(1.6).sub(tone.mul(0.5)).clamp(0, 1),
        green = mix(vec3(evenly(seen.rgb)), seen.rgb, 0.8).mul(mix(vec3(0.62, 0.7, 0.5), vec3(0.82, 0.78, 0.52), tone)),
        gold = vec3(evenly(seen.rgb)).mul(mix(vec3(1.7, 0.5, 0.18), vec3(1.9, 1.35, 0.3), tone)),
        own = mix(green, gold, fall) as unknown as V3,
        m = new Leaf({ side: THREE.DoubleSide, roughness: 0.55, alphaTest: 0.42 });
      m.colorNode = vec4(own, seen.a);
      holes.set(m, seen.a);
      m.thicknessColorNode = own.mul(vec3(1.5, 1.7, 0.5)) as never;
      Object.assign(m, {
        thicknessDistortionNode: float(0.25),
        thicknessAmbientNode: float(0.12),
        thicknessAttenuationNode: float(0.5),
        thicknessPowerNode: float(3),
        thicknessScaleNode: float(1.4),
      });
      m.positionNode = shapes.tree(true);
      return m;
    },
    bark: () => {
      const m = new Stuff({ roughness: 0.95 });
      m.colorNode = (ofObject.map(uv().mul(vec2(2, 1))) as unknown as V4).rgb.mul(0.7);
      m.positionNode = shapes.tree(false);
      return m;
    },
    shrub: () => {
      const part = four("part"),
        tone = varying(shapes.treeTone()),
        leaf = varying(step(0.5, part.x).mul(step(part.x, 1.5).add(step(2.5, part.x)))),
        stick = varying(step(1.5, part.x).mul(step(part.x, 2.5))),
        open = varying(part.y),
        p = uv().sub(0.5).mul(2),
        round = step(p.x.mul(p.x).mul(2.2).add(p.y.mul(p.y)), 0.9),
        m = new Leaf({ side: THREE.DoubleSide, roughness: 0.6, alphaTest: 0.4 });
      const speck = spots(world.noise, 1.4, positionWorld.xz.add(positionWorld.y)).a,
        green = mix(vec3(0.045, 0.085, 0.02), vec3(0.12, 0.17, 0.05), tone.mul(0.5).add(speck.mul(0.5))).mul(
          open.mul(0.75).add(0.35),
        );
      const whole = mix(float(1), round, leaf) as unknown as F;
      m.colorNode = vec4(mix(green, vec3(0.16, 0.12, 0.09), stick), whole);
      holes.set(m, whole);
      m.thicknessColorNode = green.mul(vec3(1.5, 1.7, 0.5)) as never;
      m.positionNode = shapes.shrub();
      return m;
    },
    glass: (key: string) => paneSkin(world, key === "clearpane"),
    water: () => {
      const m = new Stuff({ roughness: 0.06 }),
        t = shapes.live.time,
        a = spots(world.noise, 7, positionWorld.xz.add(vec2(t.mul(0.35), t.mul(0.2)))).ra,
        b = spots(world.noise, 2.3, positionWorld.xz.sub(vec2(t.mul(0.2), t.mul(0.31)))).ga,
        lean = a.sub(0.5).mul(0.1).add(b.sub(0.5).mul(0.07));
      m.colorNode = mix(vec3(0.018, 0.03, 0.026), vec3(0.6, 0.66, 0.7), smoothstep(0.5, 0.8, shapes.live.season.x));
      m.roughnessNode = mix(float(0.07), float(0.4), shapes.live.season.x);
      m.normalNode = vec3(lean.x, 1, lean.y).normalize().transformDirection(cameraViewMatrix) as never;
      return m;
    },
    line: (key: string) => {
      const m = painted(world, vec3(0.62, 0.61, 0.58), 0.75);
      Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
      if (key === "line") {
        m.colorNode = vec4(m.colorNode as V3, step(oldHere(), 0.5));
        m.alphaTest = 0.5;
        return m;
      }
      const v = varying(four("mark")),
        kind = v.w.add(0.5).floor().mod(8),
        long = is(kind, 2).mul(step(0.333, v.z.div(9).fract())),
        short = is(kind, 5).mul(step(0.5, v.z.div(1.2).fract())),
        ink = step(v.x.abs(), v.y).mul(long.add(short).oneMinus()).mul(step(kind, 6.5));
      m.colorNode = vec4(m.colorNode as V3, ink.mul(step(oldHere(), 0.5)));
      m.alphaTest = 0.5;
      return m;
    },
    cover: () => {
      const row = varying(four("mark")),
        stud = step(3.5, row.z),
        drain = step(0.5, row.z.mod(2)).mul(stud.oneMinus()),
        on = uv()
          .sub(0.5)
          .mul(2)
          .mul(mix(float(2.6), float(1), stud)),
        flat = vec2(on.x, on.y.negate()),
        slot = mix(mix(row.x, float(GRATE), drain), float(STUDS), stud)
          .add(0.5)
          .floor(),
        spot = flat.mul(0.5).add(0.5).clamp(0.004, 0.996),
        at = vec2(slot.mod(ACROSS), slot.div(ACROSS).floor()).add(vec2(spot.x, spot.y.oneMinus())),
        seen = ofObject.picture("uCovers", vec2(at.x.div(ACROSS), at.y.div(DOWN).oneMinus())) as unknown as V4,
        from = mix(mix(on.length(), max(on.x.abs(), on.y.abs().mul(1.32)), drain), float(0), stud),
        m = new Stuff({ roughness: 0.6, alphaTest: 0.5 });
      m.colorNode = vec4(seen.rgb, step(from, 1).mul(step(oldHere(), 0.5)));
      Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
      return m;
    },
    sign: () => {
      const cell = varying(three("cell")),
        ink = (ofObject.picture("names", cell.xy) as unknown as V4).r.mul(step(0.5, cell.z)),
        shown = mix(varying(three("board")), varying(three("ink")), ink),
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.55 });
      m.colorNode = shown;
      m.emissiveNode = shown.mul(ink).mul(world.night);
      return m;
    },
    glow: () => coats.glow,
  } satisfies Partial<Record<Kind, (key: string) => THREE.NodeMaterial>>;
};
type Coloured = THREE.Material &
  Partial<Pick<THREE.MeshStandardMaterial, "color" | "map" | "roughness" | "metalness" | "emissiveMap">>;
const plain = (m: Coloured, inked: boolean): THREE.NodeMaterial => {
  const next = new Stuff();
  for (const name of STATES) if (name in m) Object.assign(next, { [name]: m[name as keyof THREE.Material] });
  const seen = ofObject.map(uv()) as unknown as V4,
    base = inked && m.vertexColors ? ofObject.color().mul(three("color").rgb) : ofObject.color();
  next.colorNode = m.map ? vec4(base.mul(seen.rgb), seen.a) : base;
  if (m.map && m.alphaTest > 0) holes.set(next, seen.a);
  next.roughnessNode = ofObject.number("rough");
  if (m.emissiveMap) next.emissiveNode = (ofObject.shine(uv()) as unknown as V4).rgb.mul(ofObject.shines());
  return next;
};
const SHARED = new Set<Kind>(["piece", "glass", "folk"]),
  MOVING = new Set<Kind>(["folk", "beast", "car"]);
export const dresser = (world: World) => {
  const make = makers(world),
    shared = new Map<string, THREE.NodeMaterial>(),
    chosen = new WeakMap<THREE.Material, THREE.NodeMaterial | null>();
  const choose = (m: Coloured, o: THREE.Mesh | THREE.LineSegments): THREE.NodeMaterial | null => {
    const effect = effects[m.name];
    if (effect && "uniforms" in m) return effect((m as unknown as { uniforms: Told }).uniforms);
    const key = nameOf(m, o),
      has = (name: string) => o.geometry.hasAttribute(name),
      kind = kindOf({ key, type: m.type, has });
    if (kind === "none") {
      absent.set(key, (absent.get(key) ?? 0) + 1);
      return null;
    }
    const states = STATES.map((name) => m[name as keyof THREE.Material]).join(),
      sort =
        kind === "plain"
          ? `plain ${states} ${Boolean(m.map)} ${Boolean(m.emissiveMap)} ${m.vertexColors && has("color")}`
          : kind === "leaf" || kind === "bark" || kind === "shrub"
            ? `${kind} ${m.colorWrite} ${has("color")}`
            : `${kind} ${kind === "piece" ? sortOf(key) : SHARED.has(kind) ? key.slice(0, 5) : key}`,
      had = shared.get(sort);
    if (had) return had;
    const fresh =
      kind === "plain" ? plain(m, has("color")) : kind === "leaf" && !has("color") ? make.bark() : make[kind](key);
    if (!m.colorWrite) Object.assign(fresh, { colorWrite: false, depthWrite: false });
    fresh.name ||= sort;
    if (MOVING.has(kind)) alive.add(fresh);
    shared.set(sort, fresh);
    return fresh;
  };
  const casters = new Map<string, THREE.NodeMaterial>(),
    cast = (m: THREE.NodeMaterial): THREE.NodeMaterial => {
      const seen = holes.get(m),
        key = [m.side, m.shadowSide, m.positionNode?.id ?? 0, seen?.id ?? 0].join(),
        had = casters.get(key);
      if (had) return had;
      const fresh = new THREE.MeshBasicNodeMaterial({ side: m.side, shadowSide: m.shadowSide });
      fresh.positionNode = m.positionNode;
      if (seen) {
        fresh.colorNode = vec4(0, 0, 0, seen);
        fresh.alphaTest = m.alphaTest;
      }
      casters.set(key, fresh);
      return fresh;
    };
  const dress = (m: THREE.Material, o: THREE.Object3D): THREE.NodeMaterial | null => {
    if ("isNodeMaterial" in m) return m as THREE.NodeMaterial;
    let mine = chosen.get(m);
    if (mine === undefined) {
      mine = o instanceof THREE.Mesh || o instanceof THREE.LineSegments ? choose(m, o) : null;
      chosen.set(m, mine);
    }
    if (mine) {
      const own = ownOf(m);
      if (o.userData.gpu !== own) o.userData.gpu = own;
    }
    return mine;
  };
  return (m: THREE.Material, o: THREE.Object3D, casts: boolean): THREE.NodeMaterial | null => {
    const mine = dress(m, o);
    return mine && casts ? cast(mine) : mine;
  };
};
