import { spots, waterFreeze } from "../draw/blocks/weather.ts";
import { groundSkin, sodOf } from "./ground.ts";
import { grassed } from "./grassed.ts";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraViewMatrix,
  faceDirection,
  float,
  max,
  mix,
  normalView,
  positionWorld,
  step,
  transformNormalToView,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { materialLook, optionsOf } from "../contracts/material-looks.ts";
import { CELL } from "../core/core";
import { ACROSS, DOWN, GRATE, STUDS } from "../draw/covers-art";
import sheet from "../embassies/atlas.json";
import { effects } from "./effects";
import { fountainSkin } from "./fountain.ts";
import { cityWall, partWall } from "./openings.ts";
import type { Told } from "./effects/told";
import { kindOf, type Kind } from "./kinds";
import { Leaf, Stuff } from "./light";
import { ofObject, ownOf } from "./own";
import { evenly } from "./sets.ts";
import { alive } from "./rest";
import * as shapes from "./shapes";
import { sortOf } from "./known.ts";
import { crowned } from "./crown.ts";
import { shrubSkin, unseen } from "./shrub.ts";
import { flatRoof } from "./felt.ts";
import { thingSkin } from "./thing";
import { houseSkins, painted, paneSkin, wallSkin, pavingSkin, stoneSkin } from "./skins";
import type { World } from "./skins";
import { walked } from "./deck";
import { signed } from "./signs";
import { Surface } from "../draw/blocks/surface.ts";
import { declaredLook } from "../draw/blocks/named.ts";
import { surfaced } from "./surfaces";
import { roadLines } from "./lines";
import { laneSkin } from "./lanes.ts";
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
const TONES = [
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
  SHORE = { tones: TONES, plain: [3, 4, 9, 10, 11, 12, 13, 15], wooden: [2, 5, 8, 16], dyed: [8] },
  WORKS = {
    tones: [
      [0.42, 0.39, 0.33],
      [0.47, 0.46, 0.43],
      [0.3, 0.19, 0.1],
      [0.72, 0.71, 0.68],
      [0.15, 0.14, 0.07],
    ],
    plain: [1, 3, 4],
    wooden: [2],
    dyed: [],
  } as const,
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
  ] as const;

const holes = new WeakMap<THREE.Material, F>();
const makers = (world: World) => {
  const coats = houseSkins(world);
  const parts = new Map<THREE.Side, THREE.NodeMaterial>();
  return {
    ground: () => {
      const at = vec2(positionWorld.x, positionWorld.z.negate()).sub(ofObject.pair("corner")).div(CELL),
        m = groundSkin(world, {
          at,
          air: (p) => ofObject.picture("air", p) as never,
          drive: (p) => ofObject.picture("drive", p) as never,
          pave: (p) => ofObject.picture("pave", p) as never,
          mask: (p) => ofObject.picture("mask", p) as never,
          kerb: ofObject.number("kerb"),
          drop: varying(attribute<"float">("drop", "float")),
        });
      m.colorNode = vec4(m.colorNode as V3, step(ofObject.picture("mask", at).b, 0.512));
      m.alphaTest = 0.5;
      return m;
    },
    road: (key: string) => {
      const { road } = optionsOf(key, "road");
      if (road === "lane") return laneSkin(world);
      const tar = vec3(0.15, 0.147, 0.142),
        base = road === "track" ? among(three("way").z, TRACK) : tar,
        skin = stoneSkin(
          world,
          "asphalt",
          mix(base, vec3(0.215, 0.176, 0.13), oldHere()) as unknown as V3,
          0.9,
          "road",
        );
      return road === "deck" ? walked(world, skin, oldHere()) : skin;
    },
    paving: (key: string) => pavingSkin(world, optionsOf(key, "paving").pattern),
    house: (key: string) => coats[optionsOf(key, "house").coat],
    piece: (key: string, side?: THREE.Side) => {
      const look = materialLook(key);
      if (look?.kind === "piece") {
        const facing = side ?? (look.side === "front" ? THREE.FrontSide : THREE.DoubleSide),
          old = parts.get(facing);
        if (old) return old;
        const skin = grassed(world, wallSkin(world, partWall(), facing));
        parts.set(facing, skin);
        return skin;
      }
      const skin = stoneSkin(world, key, three("color").rgb.mul(ofObject.color()), 0.7, "thing");
      if (side !== undefined) skin.side = side;
      return skin;
    },
    masonry: (key: string) => {
      const { shore } = optionsOf(key, "masonry"),
        works = shore ? SHORE : WORKS,
        sort = four("look").z,
        base = varying(among(sort.floor(), works.tones)) as unknown as V3,
        skin = (name: string, tone: V3) => stoneSkin(world, name, tone, 0.9, "thing") as THREE.MeshStandardNodeMaterial,
        m = skin("masonry", base),
        made = (kinds: readonly number[]) =>
          varying(kinds.reduce<F>((sum, k) => sum.add(is(sort.floor(), k)) as unknown as F, float(0))),
        dye = varying(among(sort.fract().mul(10).round(), PAINTS)) as unknown as V3,
        tone = mix(base, dye, made(works.dyed)) as unknown as V3,
        wood = skin("wood", tone),
        even = painted(world, tone, 0.85, "thing"),
        plain = made(works.plain),
        wooden = made(works.wooden),
        either = <T extends V3 | F>(stone: unknown, board: unknown, flat: unknown): T =>
          mix(mix(stone as V3, board as V3, wooden), flat as V3, plain) as unknown as T;
      m.colorNode = either<V3>(m.colorNode, wood.colorNode, even.colorNode);
      m.normalNode = either<V3>(m.normalNode, wood.normalNode, normalView).normalize();
      m.roughnessNode = either<F>(m.roughnessNode, wood.roughnessNode, even.roughnessNode);
      m.aoNode = either<F>(m.aoNode, wood.aoNode, float(1));
      if (shore) {
        const kind = varying(sort);
        shapes.place(m, shapes.told());
        m.emissiveNode = vec3(1, 0.56, 0.22).mul(step(11.5, kind)).mul(step(kind, 12.5)).mul(world.night.mul(2.6));
      }
      return m;
    },
    brick: () => {
      const m = wallSkin(world, cityWall(unpacked));
      shapes.place(m, shapes.lifted());
      return m;
    },
    roof: () => {
      const at = vec2(positionWorld.x, positionWorld.z.negate()).sub(ofObject.pair("corner")).div(CELL),
        seen = ofObject.picture("air", at.clamp(0.002, 0.998)) as unknown as V4,
        m = flatRoof(
          world,
          painted(world, mix(vec3(0.2, 0.195, 0.19), seen.rgb.mul(0.65), 0.45) as unknown as V3, 0.9, "thing"),
        );
      shapes.place(m, shapes.lifted());
      return m;
    },
    flag: () => {
      const one = varying(attribute<"float">("flag", "float")).add(0.5).floor(),
        { across, wide, high, edge } = sheet.cell,
        at = vec2(
          one
            .mod(across)
            .mul(wide)
            .add(edge)
            .add(uv().x.mul(wide - 2 * edge))
            .div(sheet.width),
          one
            .div(across)
            .floor()
            .mul(high)
            .add(edge)
            .add(
              uv()
                .y.oneMinus()
                .mul(high - 2 * edge),
            )
            .div(sheet.height)
            .oneMinus(),
        ),
        seen = ofObject.map(at) as unknown as V4,
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.5 });
      m.colorNode = seen;
      holes.set(m, seen.a);
      shapes.place(m, shapes.flying());
      return m;
    },
    thing: () => signed(world, thingSkin(world)),
    placed: () => {
      const ink = varying(four("color")),
        code = ink.a.mul(10).add(0.5).floor(),
        m = painted(world, ink.rgb as unknown as V3, 0.75, "thing");
      m.emissiveNode = ink.rgb
        .mul(is(code, 5))
        .mul(vec3(1, 0.78, 0.48))
        .mul(world.night.mul(0.3));
      shapes.place(m, shapes.unsnowed());
      return m;
    },
    leaf: () => {
      const ink = attribute<"vec3">("color", "vec3"),
        ever = step(1.01, ink.b),
        seen = ofObject.map(uv()) as unknown as V4,
        tone = varying(shapes.treeTone()),
        fall = shapes.live.season.y.mul(1.6).sub(tone.mul(0.5)).clamp(0, 1),
        each = ink.b.sub(ever.mul(1.2)),
        green = mix(vec3(evenly(seen.rgb)), seen.rgb, 0.66)
          .mul(mix(vec3(0.72, 0.78, 0.7), vec3(1.02, 0.94, 0.78), tone.mul(0.5).add(each.mul(0.5))))
          .mul(varying(ink.r).mul(0.8).add(0.2)),
        gold = vec3(evenly(seen.rgb)).mul(mix(vec3(1.7, 0.5, 0.18), vec3(1.9, 1.35, 0.3), tone)),
        own = mix(green, gold, fall.mul(ever.oneMinus())).mul(crowned()) as unknown as V3,
        m = new Leaf({ side: THREE.DoubleSide, roughness: 1, specularIntensity: 0.15, alphaTest: 0.42 });
      m.colorNode = vec4(own, seen.a);
      m.alphaToCoverage = true;
      m.normalNode = normalView.mul(faceDirection);
      holes.set(m, seen.a);
      m.thicknessColorNode = own.mul(vec3(1.15, 1.28, 0.7)) as never;
      Object.assign(m, {
        thicknessDistortionNode: float(0.25),
        thicknessAmbientNode: float(0.12),
        thicknessAttenuationNode: float(0.5),
        thicknessPowerNode: float(3),
        thicknessScaleNode: float(0.75),
      });
      shapes.place(m, shapes.tree(true));
      return m;
    },
    bark: () => {
      const m = new Stuff({ roughness: 0.95 });
      m.colorNode = (ofObject.map(uv()) as unknown as V4).rgb.mul(0.7);
      shapes.place(m, shapes.tree(false));
      return m;
    },
    blade: (key: string) => {
      const open = varying(attribute<"vec3">("color", "vec3").r),
        seen = ofObject.map(uv()) as unknown as V4,
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.8, alphaTest: 0.4 });
      m.colorNode = vec4(
        sodOf(world, positionWorld.xz).mul(evenly(seen.rgb).mul(4).add(0.5)).mul(open.add(0.35)),
        seen.a,
      );
      holes.set(m, seen.a);
      m.normalNode = transformNormalToView(vec3(0, 1, 0));
      shapes.place(m, shapes.blade(optionsOf(key, "blade").height));
      return m;
    },
    glass: (key: string) => {
      const { clear, lit } = optionsOf(key, "glass");
      return paneSkin(world, clear, lit);
    },
    fountain: (key: string) => fountainSkin(world, optionsOf(key, "fountain").part),
    water: () => {
      const m = new Stuff({ roughness: 0.06 }),
        t = shapes.live.time,
        a = spots(world.noise, 7, positionWorld.xz.add(vec2(t.mul(0.35), t.mul(0.2)))).ra,
        b = spots(world.noise, 2.3, positionWorld.xz.sub(vec2(t.mul(0.2), t.mul(0.31)))).ga,
        lean = a.sub(0.5).mul(0.1).add(b.sub(0.5).mul(0.07)),
        frozen = waterFreeze(shapes.live.season.x);
      m.colorNode = frozen.colour;
      m.roughnessNode = frozen.rough;
      m.normalNode = vec3(lean.x, 1, lean.y).normalize().transformDirection(cameraViewMatrix) as never;
      return m;
    },
    line: (key: string) => {
      const m = painted(world, vec3(0.62, 0.61, 0.58), 0.75, "thing");
      Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
      if (optionsOf(key, "line").bridge) {
        m.colorNode = vec4(m.colorNode as V3, step(oldHere(), 0.5));
        m.alphaTest = 0.5;
        return m;
      }
      m.colorNode = roadLines(world, m.colorNode as V3);
      m.transparent = true;
      m.depthWrite = false;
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
        face = step(0.5, cell.z),
        ink = (ofObject.picture("names", cell.xy) as unknown as V4).r.mul(face),
        shown = mix(varying(three("board")), varying(three("ink")), ink),
        m = new Stuff({ side: THREE.DoubleSide, roughness: 0.55, alphaTest: 0.25 });
      m.colorNode = vec4(shown, mix(float(1), ink, face));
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
  next.emissiveNode = m.emissiveMap
    ? (ofObject.shine(uv()) as unknown as V4).rgb.mul(ofObject.shines())
    : ofObject.shines();
  return next;
};
const SHARED = new Set<Kind>(["piece", "glass"]);
export const dresser = (world: World) => {
  const make = makers(world),
    shared = new Map<string, THREE.NodeMaterial>(),
    chosen = new WeakMap<THREE.Material, THREE.NodeMaterial | null>();
  const choose = (m: Coloured, o: THREE.Mesh | THREE.LineSegments): THREE.NodeMaterial | null => {
    if (m instanceof Surface) {
      const { made, hole } = surfaced(world, m);
      if (hole) holes.set(made, hole);
      alive.add(made);
      return made;
    }
    const effect = effects[m.name];
    if (effect && "uniforms" in m) return effect((m as unknown as { uniforms: Told }).uniforms);
    const key = declaredLook(m) ?? nameOf(m, o),
      has = (name: string) => o.geometry.hasAttribute(name),
      kind = kindOf({ key, type: m.type, picture: Boolean(m.map), has });
    if (kind === "none") {
      absent.set(key, (absent.get(key) ?? 0) + 1);
      return null;
    }
    const states = STATES.map((name) => m[name as keyof THREE.Material]).join(),
      landmarkSide = m.userData.dressed === true ? m.side : undefined,
      sort =
        kind === "plain"
          ? `plain ${states} ${Boolean(m.map)} ${Boolean(m.emissiveMap)} ${m.vertexColors && has("color")}`
          : kind === "leaf" || kind === "bark" || kind === "shrub"
            ? `${kind} ${m.colorWrite} ${has("color")}`
            : `${kind} ${kind === "piece" ? `${sortOf(key)} ${landmarkSide ?? ""}` : SHARED.has(kind) ? key.slice(0, 5) : key}`,
      had = shared.get(sort);
    if (had) return had;
    const fresh =
      kind === "plain"
        ? plain(m, has("color"))
        : kind === "shrub"
          ? shrubbed(m)
          : kind === "leaf" && !has("color")
            ? make.bark()
            : kind === "piece"
              ? make.piece(key, landmarkSide)
              : make[kind](key);
    if (!m.colorWrite) Object.assign(fresh, { colorWrite: false, depthWrite: false });
    fresh.name ||= sort;
    shared.set(sort, fresh);
    return fresh;
  };
  const shrubbed = (m: THREE.Material): THREE.NodeMaterial => {
    const leaves = ownOf(m).told.leaves?.value as THREE.Texture | undefined;
    if (!leaves) return unseen();
    const { skin, alpha } = shrubSkin(leaves);
    holes.set(skin, alpha);
    return skin;
  };
  const casters = new Map<string, THREE.NodeMaterial>(),
    cast = (m: THREE.NodeMaterial): THREE.NodeMaterial => {
      const seen = holes.get(m),
        key = [m.side, m.shadowSide, m.positionNode?.id ?? 0, seen?.id ?? 0].join(),
        had = casters.get(key);
      if (had) return had;
      const fresh = new THREE.MeshBasicNodeMaterial({
        name: `shadow of ${m.name}`,
        side: m.side,
        shadowSide: m.shadowSide,
      });
      fresh.positionNode = m.positionNode;
      if (Object.hasOwn(m, "setupPosition")) fresh.setupPosition = m.setupPosition;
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
