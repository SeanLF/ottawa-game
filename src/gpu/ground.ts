import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  float,
  max,
  mix,
  normalMap,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { cleared } from "../winter/cleared.ts";
import { Stuff } from "./light.ts";
import { evenly, scan, type Scan, spots } from "./sets.ts";
import { trodden } from "./skins.ts";
import { lying, type World } from "./weather.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type Picture = THREE.TextureNode<"vec4">;
type Seen = THREE.Texture | ((at: V2) => Picture);
const look = (seen: Seen, at: V2): Picture => (typeof seen === "function" ? seen(at) : texture(seen, at)) as Picture;
export interface Plot {
  air: Seen;
  drive: Seen;
  pave: Seen | null;
  mask?: Seen;
  kerb: number | F;
  at?: V2;
}
export const groundSkin = (world: World, { air, drive, pave, mask, kerb, at = uv() }: Plot): Stuff => {
  const [tar, slab] = [scan("asphalt"), scan("flags")],
    m = new Stuff(),
    xz = positionWorld.xz,
    seen = look(air, at).rgb,
    soft = look(air, at).level(float(4)).rgb,
    leafy = smoothstep(0.03, 0.11, seen.g.mul(2).sub(seen.r).sub(seen.b).div(evenly(seen).mul(3).add(0.004)));
  const metres = (v: F): F => v.sub(0.502).mul(15.94) as unknown as F,
    ways = look(drive, at),
    road = smoothstep(-0.05, 0.05, ways.r.sub(0.50196).mul(kerb)),
    lawn = smoothstep(-0.15, 0.15, metres(ways.g as unknown as F)),
    bank = smoothstep(0.8, 0.93, normalWorldGeometry.y).oneMinus(),
    plaza = mask ? smoothstep(-0.05, 0.05, metres(look(mask, at).g as unknown as F)) : float(0),
    walk = pave ? smoothstep(-0.05, 0.05, look(pave, at).r.sub(0.50196).mul(3.984)) : float(0),
    light = evenly(soft).clamp(0.08, 0.4),
    green = max(leafy.mul(plaza.oneMinus()), lawn, bank).mul(walk.oneMinus()),
    stone = max(walk, green.oneMinus().mul(road.oneMinus()).mul(0.85));
  const mean = (s: Scan) => vec3(...(s.mean as [number, number, number])),
    black = texture(tar.c, xz.div(3))
      .rgb.div(mean(tar))
      .mul(vec3(0.078, 0.077, 0.076))
      .mul(light.mul(1.6).add(0.75)),
    slabs = texture(slab.c, xz.div(2.4))
      .rgb.div(mean(slab))
      .mul(vec3(0.3, 0.285, 0.26)),
    sod = mix(vec3(0.05, 0.085, 0.022), vec3(0.12, 0.15, 0.05), spots(world.noise, 3, xz).a);
  const form = mix(vec3(0.95, 0.85, 0.5), vec3(0.95, 0.88, 0.5), road),
    old = world.old?.() ?? float(0),
    earth = mix(vec3(0.15, 0.118, 0.085), vec3(0.285, 0.236, 0.176), spots(world.noise, 6, xz).g),
    laid = mix(mix(mix(seen.mul(0.6), sod, green), slabs, stone), black, road),
    past = mix(mix(sod, earth, smoothstep(0.35, 0.6, spots(world.noise, 19, xz).r)), earth, road),
    whole = mix(laid, past, old) as unknown as V3,
    worn = trodden(world, whole, form.b),
    grown = green.mul(road.oneMinus()),
    colour = mix(worn.colour, whole, grown) as unknown as V3,
    rough = mix(worn.rough, 0.1, grown) as unknown as F;
  m.name = "ground";
  const share = mix(mix(1.15, 0.6, stone), 0.42, road.mul(old.oneMinus().mul(0.8).add(0.2))) as unknown as F,
    { bare, fresh } = cleared(),
    top = lying(world, {
      share: share.mul(bare.oneMinus()) as unknown as F,
      colour: colour.mul(mix(0.6, 1, form.r)),
      rough: form.g.add(rough).clamp(0.3, 1),
      high: mix(texture(slab.s, xz.div(2.4)).b, texture(tar.s, xz.div(3)).b, road) as unknown as F,
      open: true,
      normal: normalMap(texture(tar.n, xz.div(3)), vec2(1)) as unknown as V3,
    }),
    wet = fresh.mul(world.snow ?? 0);
  m.colorNode = top.colour.mul(mix(1, 0.55, wet));
  m.roughnessNode = mix(top.rough, 0.3, wet.mul(0.7));
  m.normalNode = top.normal;
  return m;
};
