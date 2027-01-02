import {
  attribute,
  cameraViewMatrix,
  float,
  mix,
  mod,
  reference,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { uRoads, uRoadsAt } from "../../../base/core/road-texture-uniforms.ts";
import { uni } from "../../../base/core/runtime-globals.ts";
import { billboard, each, pieces } from "../../../base/drawing/shader-nodes/billboard.ts";
import { dreamAt } from "../../../base/drawing/shader-nodes/dream-height-shader.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import rules from "./winter.json" with { type: "json" };

type F = Node<"float">;
type V2 = Node<"vec2">;
const { puffs, box, rises, lasts, share } = rules.steam,
  middle = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uRoadsAt.value));
const warmAt = (at: V2): F => {
  const q = at.sub(middle.xy).mul(middle.z),
    within = q.x.abs().max(q.y.abs()).lessThan(0.49).and(middle.z.greaterThan(1e-6)),
    said = texture(uRoads.value, vec2(q.x.add(0.5), q.y.oneMinus().sub(0.5))).onRenderUpdate(() => uRoads.value),
    many = said.a.div(4).floor(),
    street = said.r
      .lessThan(0.5)
      .select(float(1), float(1).sub(smoothstep(0.45, 0.9, said.r.sub(4).sub(many.mul(0.5)).abs()))),
    cell = smoothstep(1, 2, said.g).max(step(1.5, said.a.sub(many.mul(4))).mul(street));
  return cell.mul(within.select(float(1), float(0)));
};
const steam = () => {
  const seed = attribute<"vec3">("seed", "vec3"),
    mine = uniform(uni.uMe.value),
    eye = vec2(mine.x, mine.y),
    time = reference("value", "float", uni.uT),
    floor = reference("value", "float", uni.uFloor),
    own = seed.z,
    cell = vec2(
      eye.x.add(mod(seed.x.mul(box).sub(eye.x), box)).sub(box / 2),
      eye.y.add(mod(seed.y.mul(box).sub(eye.y), box)).sub(box / 2),
    ),
    t = time.div(lasts).add(own.mul(7)).fract(),
    at = cell.add(
      vec2(time.mul(0.4).add(own.mul(30)).sin(), time.mul(0.3).add(own.mul(50)).cos())
        .mul(0.25)
        .mul(t),
    ),
    place = vec3(at.x.add(t.mul(0.35)), floor.add(0.1).add(t.mul(rises)), at.y.negate()),
    depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate(),
    fade = mix(float(0.37), float(0.23), now.night),
    damp = step(own, share)
      .mul(smoothstep(0.75, 0.95, warmAt(cell)))
      .mul(smoothstep(0.7, 1, dreamAt(cell)))
      .mul(smoothstep(0.2, 0.6, now.snow))
      .mul(t.mul(Math.PI).sin())
      .mul(float(1).sub(smoothstep(18, box / 2, cell.sub(eye).length())))
      .mul(fade),
    shows = damp.mul(smoothstep(1.2, 3, depth)).mul(step(0.002, damp));
  return billboard("steam", {
    place,
    size: t.mul(3).add(1.2),
    turn: own.mul(37).add(t),
    shows,
  });
};
export const warmth = (scene: THREE.Scene) => {
  const look = steam(),
    m = new THREE.Mesh(pieces(puffs, { seed: each(new Float32Array(puffs * 3).map(Math.random), 3) }));
  Object.assign(m, look, { frustumCulled: false, renderOrder: 21, visible: false });
  scene.add(m);
  return (snow: number) => {
    m.visible = snow > rules.least && uni.uWave.value.z > 1;
  };
};
