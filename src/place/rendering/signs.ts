import { attribute, float, mix, step, uv, varying, vec2, vec3 } from "three/tsl";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { GRID, LETTERS } from "../street/furniture/lettering.ts";
import { LENSES, lampOf } from "../street/furniture/look.ts";
import { walkSign } from "../street/furniture/walk-signals.ts";
import type { World } from "./city-materials.ts";
import { ofObject } from "./object-colour.ts";
import { evenly } from "./texture-sets.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const PLATE = 11,
  FIRST_LENS = 7,
  WALKS = [10, 15] as const;
export const signed = (world: World, m: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial => {
  const dye = attribute<"vec4">("dye", "vec4"),
    tone = varying(attribute<"vec4">("tone", "vec4")),
    coded = varying(
      vec2(
        dye.a
          .mul(255 / 16)
          .add(0.02)
          .floor(),
        dye.a.mul(255).round().mod(16),
      ),
    ),
    code = coded.x,
    mark = coded.y,
    is = (k: number): F => step(code.sub(k).abs(), 0.5),
    own = varying(dye.rgb.pow(2.2)),
    slot = tone.x.add(0.5).floor(),
    cell = vec2(
      slot.mod(GRID.x).add(uv().x.clamp(0.004, 0.996)).div(GRID.x),
      slot.div(GRID.x).floor().add(uv().y.oneMinus().clamp(0.02, 0.98)).mul(GRID.y),
    ),
    written = ofObject.picture("uInk", cell).r.mul(step(-0.5, slot)).mul(is(PLATE)),
    ink = mix(vec3(...LETTERS.pale), vec3(...LETTERS.dark), step(LETTERS.from, evenly(own))),
    road = ofObject.picture("uSigns", uv()),
    atlas = is(PLATE).mul(step(mark, 0.5)),
    signs = mix(vec3(0.66, 0.68, 0.68), road.rgb, road.a),
    plate = is(PLATE),
    lamp = lampOf(tone),
    lens = LENSES.reduce<F>((all, _, k) => all.add(is(FIRST_LENS + k)), float(0)),
    hue = LENSES.reduce<V3>((all, c, k) => all.add(vec3(...c).mul(is(FIRST_LENS + k))), vec3(0)),
    lit = step(lamp.sub(code.sub(FIRST_LENS)).abs(), 0.5),
    face = mix(mix(own, ink, written), signs, atlas),
    walks = WALKS.map(is),
    screen = walks[0].add(walks[1]);
  m.colorNode = mix(
    mix(mix(m.colorNode as V3, face, plate), hue.mul(mix(float(0.05), float(0.3), lit)), lens),
    vec3(0.012),
    screen,
  );
  m.emissiveNode = (m.emissiveNode as V3)
    .add(hue.mul(lit).mul(world.night.mul(1.2).add(0.62)))
    .add(walkSign(tone, uv(), walks[0], walks[1]).mul(world.night.mul(0.7).add(1.15)));
  return m;
};
