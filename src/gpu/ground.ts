import { chanceNode } from "../core/chance.ts";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  float,
  max,
  min,
  mix,
  normalMap,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { named } from "../draw/blocks/named.ts";
import { CELL } from "../core/core.ts";
import { ROUNDED } from "../paving/lay.ts";
import { cliff } from "./cliff.ts";
import { floors } from "./floors.ts";
import { mended } from "./mended.ts";
import { lieOf } from "../contracts/surfaces.ts";
import { Stuff } from "./light.ts";
import { evenly, picture } from "./sets.ts";
import { trodden } from "./skins.ts";
import { lying, spots, type World } from "../draw/blocks/weather.ts";
import { dreamAt } from "../draw/blocks/dream.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type Picture = THREE.TextureNode<"vec4">;
type Seen = THREE.Texture | ((at: V2) => Picture);
const look = (seen: Seen, at: V2): Picture => (typeof seen === "function" ? seen(at) : texture(seen, at)) as Picture;
const MOWN = 4.6;
export const sodOf = ({ noise }: World, xz: V2): V3 => {
  const near = spots(noise, 3, xz),
    wide = spots(noise, 23, xz),
    green = mix(vec3(0.062, 0.095, 0.026), vec3(0.098, 0.126, 0.038), near.a),
    dry = smoothstep(0.5, 0.7, wide.r)
      .mul(0.5)
      .add(smoothstep(0.62, 0.8, near.b).mul(0.3))
      .min(0.6),
    across = xz.x.mul(0.83).add(xz.y.mul(0.56)).div(MOWN),
    mown = across
      .mul(Math.PI * 2)
      .sin()
      .mul(3)
      .clamp(-1, 1)
      .mul(smoothstep(0.08, 0.35, across.fwidth()).oneMinus())
      .mul(0.07);
  return mix(green, vec3(0.142, 0.128, 0.056), dry)
    .mul(smoothstep(0.3, 0.7, wide.g).mul(0.34).add(0.83))
    .mul(mown.add(1)) as unknown as V3;
};
export const tufted = (xz: V2): F => {
  const lawnSeen = picture("lawn-c", true),
    blades = evenly(texture(lawnSeen, xz.div(1.7)).rgb).div(LAWN),
    tufts = evenly(texture(lawnSeen, vec2(xz.y, xz.x.negate()).div(7.3)).rgb).div(LAWN);
  return blades.mul(tufts).pow(1.25) as unknown as F;
};
const LAWN = 0.62,
  AROUND = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([x, y]) => vec2(x, y).mul(ROUNDED / CELL));
const rounded = (seen: Seen, at: V2): V4 =>
  AROUND.reduce<V4>((sum, step) => sum.add(look(seen, at.add(step)).mul(0.25)) as unknown as V4, vec4(0));
const SLAB = 1.5,
  JOINT = 0.006,
  TURN = -0.532,
  CONCRETE = vec3(0.2, 0.196, 0.187);
const poured = ({ noise }: World, xz: V2): V3 => {
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)],
    at = vec2(xz.x.mul(c).sub(xz.y.mul(s)), xz.x.mul(s).add(xz.y.mul(c))).div(SLAB),
    cell = at.fract().sub(0.5).abs().oneMinus().sub(0.5),
    soft = at.fwidth().length().add(0.002),
    line = smoothstep(JOINT, soft.add(JOINT), min(cell.x, cell.y))
      .oneMinus()
      .mul(smoothstep(0.4, 0.08, soft)),
    speck = evenly(floors.road.c.sample(xz.div(1.1)).rgb).div(evenly(floors.road.mean)),
    each = chanceNode(at.floor()).mul(0.14).add(0.93),
    stain = spots(noise, 5, xz).r.sub(0.5).mul(0.35).add(1);
  return CONCRETE.mul(mix(1, speck, 0.3))
    .mul(each)
    .mul(stain)
    .mul(line.mul(0.5).oneMinus()) as unknown as V3;
};
const tarred = (world: World, xz: V2, grid: V2): V3 => {
  const { road, share } = floors;
  return road.c
    .sample(xz.div(road.wide))
    .rgb.div(road.mean)
    .mul(road.tint)
    .mul(mix(mended(world, xz, grid), 1, share)) as unknown as V3;
};
export interface Plot {
  air: Seen;
  drive: Seen;
  pave: Seen | null;
  mask?: Seen;
  kerb: number | F;
  at?: V2;
  drop?: F;
}
export const groundSkin = (world: World, { air, drive, pave, mask, kerb, at = uv(), drop }: Plot): Stuff => {
  const { road: way, walk: flagged, share: city } = floors,
    m = new Stuff(),
    xz = positionWorld.xz,
    seen = look(air, at).rgb,
    soft = look(air, at).level(float(4)).rgb,
    leafy = smoothstep(0.03, 0.11, seen.g.mul(2).sub(seen.r).sub(seen.b).div(evenly(seen).mul(3).add(0.004)));
  const metres = (v: F): F => v.sub(0.502).mul(15.94) as unknown as F,
    ways = look(drive, at),
    ragged = spots(world.noise, 1.3, xz).a.sub(0.5).mul(0.9),
    edge = (v: Node): F => smoothstep(-0.12, 0.12, (v as F).add(ragged)),
    maskAt = mask ? rounded(mask, at) : null,
    dream = dreamAt(vec2(positionWorld.x, positionWorld.z.negate()) as unknown as Node<"vec2">) as unknown as F,
    gone = dream.oneMinus(),
    wayDream = maskAt ? smoothstep(-0.05, 0.05, metres(maskAt.r as unknown as F)) : float(0),
    apronDream = maskAt ? smoothstep(-0.05, 0.05, metres(maskAt.g as unknown as F)) : float(0),
    stoneDream = max(wayDream, apronDream),
    wetd = maskAt ? metres(maskAt.b as unknown as F) : float(-100),
    dreamLawn = dream.mul(stoneDream.oneMinus()),
    dreamDamp = dreamLawn.mul(smoothstep(-2.6, -0.3, wetd)),
    dreamGreen = dreamLawn.mul(dreamDamp.oneMinus()),
    road = smoothstep(-0.05, 0.05, ways.r.sub(0.50196).mul(kerb)).mul(gone),
    lawn = edge(metres(ways.g as unknown as F)),
    bank = smoothstep(0.8, 0.93, normalWorldGeometry.y).oneMinus(),
    plaza = maskAt ? smoothstep(-0.05, 0.05, metres(maskAt.g as unknown as F)) : float(0),
    walk = pave ? edge(rounded(pave, at).r.sub(0.50196).mul(3.984)) : float(0),
    light = evenly(soft).clamp(0.08, 0.4),
    green = max(max(leafy.mul(plaza.oneMinus()), lawn, bank).mul(walk.oneMinus()), dreamGreen),
    stone = max(walk, green.oneMinus().mul(road.oneMinus()).mul(0.85)).mul(gone);
  const lit = mix(light.mul(1.6).add(0.75), 0.95, city),
    [cos, sin] = [Math.cos(TURN), Math.sin(TURN)],
    grid = vec2(xz.x.mul(cos).sub(xz.y.mul(sin)), xz.x.mul(sin).add(xz.y.mul(cos))),
    askew = grid.div(flagged.wide),
    black = tarred(world, xz, grid).mul(lit),
    flags = flagged.c.sample(askew).rgb.div(flagged.mean).mul(flagged.tint).mul(0.95),
    slabs = mix(poured(world, xz), flags, city),
    shaded = smoothstep(0.02, 0.11, evenly(seen)).mul(0.3).add(0.7),
    sod = sodOf(world, xz).mul(tufted(xz)).mul(light.mul(1.8).add(0.62)).mul(shaded);
  const form = mix(vec3(0.95, 0.85, 0.5), vec3(0.95, 0.88, 0.5), road),
    old = world.old?.() ?? float(0),
    earth = mix(vec3(0.15, 0.118, 0.085), vec3(0.285, 0.236, 0.176), spots(world.noise, 6, xz).g),
    turf = mix(sod, earth, dreamDamp),
    laid = mix(mix(mix(seen.mul(0.6), turf, green), slabs, stone), black, road),
    rock = drop ? cliff(world, drop) : null,
    past = mix(mix(sod, earth, smoothstep(0.35, 0.6, spots(world.noise, 19, xz).r)), earth, road),
    turned = mix(laid, past, old) as unknown as V3,
    whole = (rock ? mix(turned, rock.colour, rock.share) : turned) as unknown as V3,
    worn = trodden(world, whole, form.b),
    grown = green.mul(road.oneMinus()),
    colour = mix(worn.colour, whole, grown) as unknown as V3,
    rough = mix(worn.rough, 0.1, grown) as unknown as F;
  named("ground", m);
  const share = mix(
      mix(lieOf("lawn").snow, lieOf("walk").snow, stone),
      lieOf("road").snow,
      road.mul(old.oneMinus().mul(0.8).add(0.2)),
    ) as unknown as F,
    top = lying(world, {
      as: "road",
      share,
      colour: colour.mul(mix(0.6, 1, form.r)),
      rough: form.g.add(rough).clamp(0.3, 1),
      high: mix(
        form.b,
        evenly(way.c.sample(xz.div(way.wide)).rgb)
          .div(evenly(way.mean))
          .mul(0.5)
          .clamp(0, 1),
        road,
      ) as unknown as F,
      normal: normalMap(
        mix(way.n.sample(xz.div(way.wide)), flagged.n.sample(askew), city.mul(stone)),
        vec2(mix(grown.oneMinus().mul(0.8).add(0.2), 1.7, road)),
      ) as unknown as V3,
    });
  m.colorNode = top.colour;
  m.roughnessNode = max(top.rough, grown.mul(0.85));
  m.normalNode = rock ? top.normal.add(rock.lean.mul(rock.share)).normalize() : top.normal;
  return m;
};
