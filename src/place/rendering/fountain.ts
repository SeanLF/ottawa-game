import {
  atan,
  cameraViewMatrix,
  float,
  fwidth,
  max,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  step,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { family } from "../../base/contracts/material-looks.ts";
import { named } from "../../base/drawing/shader-nodes/material-names.ts";
import { fountainWet, spots } from "../../base/drawing/shader-nodes/weather-shader.ts";
import told from "../street/fountains/fountain.json" with { type: "json" };
import { stoneSkin, type World } from "./city-materials.ts";
import { Stuff } from "./light.ts";
import * as shapes from "./vertex-animation.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const TURN = Math.PI * 2,
  GRANITE = vec3(0.2, 0.197, 0.195),
  FLOOR = vec3(0.19, 0.245, 0.2);

const stone = (world: World): THREE.NodeMaterial => {
  const p = positionGeometry,
    r = vec2(p.x, p.z).length(),
    along = atan(p.z, p.x).div(TURN).mul(told.stones).add(0.5).fract().sub(0.5).abs(),
    off = along.mul(r).mul(TURN / told.stones),
    joint = smoothstep(0.006, fwidth(off).add(0.014), off).oneMinus().mul(step(0.6, r)),
    speck = spots(world.noise, 0.35, vec2(p.x.add(p.y), p.z.sub(p.y.mul(0.7)))).a,
    inside = step(r, told.low.wide),
    basin = inside.mul(step(p.y, told.low.water + 0.04)),
    dish = step(r, told.high.wide).mul(step(1.1, p.y)).mul(step(p.y, told.high.water)),
    floor = max(inside.mul(step(p.y, told.floor + 0.005)), dish),
    base = mix(GRANITE.mul(speck.sub(0.5).mul(0.7).add(1)), FLOOR.mul(speck.add(0.5)), floor),
    m = stoneSkin(
      world,
      "concrete",
      base.mul(joint.mul(0.55).oneMinus()),
      0.7,
      "fountain",
    ) as THREE.MeshStandardNodeMaterial,
    wet = fountainWet({ colour: m.colorNode as V3, rough: m.roughnessNode as F }, basin, shapes.live.season.x);
  m.colorNode = wet.colour;
  m.roughnessNode = wet.rough;
  return m;
};

const rings = (at: Node<"vec2">, time: Node<"float">): { slope: Node<"vec2">; foam: F } => {
  const { count, to } = told.jets,
    each = TURN / count,
    angle = atan(at.y, at.x).div(each).add(0.5).floor().mul(each),
    off = at.sub(vec2(angle.cos(), angle.sin()).mul(to)),
    far = off.length().max(0.001),
    fade = far.mul(-7).exp(),
    wave = far.mul(55).sub(time.mul(11)).cos();
  return { slope: off.div(far).mul(wave.mul(fade).mul(0.28)), foam: smoothstep(0.13, 0.03, far) };
};

const water = (world: World): THREE.NodeMaterial => {
  const m = new Stuff({ side: THREE.DoubleSide, roughness: 0.06, transparent: true, depthWrite: false }),
    t = shapes.live.time,
    p = positionGeometry.xz,
    a = spots(world.noise, 1.6, p.add(vec2(t.mul(0.12), t.mul(0.07)))).ra,
    b = spots(world.noise, 0.55, p.sub(vec2(t.mul(0.09), t.mul(0.14)))).ga,
    low = step(positionGeometry.y, told.low.water + 0.1),
    landing = rings(p, t),
    lean = a.sub(0.5).mul(0.22).add(b.sub(0.5).mul(0.16)).add(landing.slope.mul(low)),
    glance = normalView.dot(positionViewDirection).abs().oneMinus().pow(3),
    foam = landing.foam.mul(low).mul(b.g.mul(1.4));
  m.colorNode = mix(vec3(0.008, 0.016, 0.013), vec3(0.55, 0.6, 0.62), foam);
  m.roughnessNode = mix(float(0.05), float(0.6), foam);
  m.opacityNode = mix(float(0.3), float(0.92), glance).add(foam.mul(0.5)).clamp(0, 1);
  m.normalNode = vec3(lean.x, 1, lean.y).normalize().transformDirection(cameraViewMatrix) as never;
  return m;
};

const falls = (world: World): THREE.NodeMaterial => {
  const m = new Stuff({ side: THREE.DoubleSide, roughness: 0.25, transparent: true, depthWrite: false }),
    time = shapes.live.time,
    id = uv().x.floor(),
    across = uv().x.fract(),
    t = uv().y,
    mist = step(1.5, t),
    seed = id.mul(0.137),
    grain = spots(world.noise, 1, vec2(across.mul(0.22).add(seed), t.mul(0.9).sub(time.mul(1.1)))).r,
    drop = smoothstep(0.35, 0.8, t.mul(t).mul(7).add(t.mul(4)).sub(time.mul(5)).add(id.mul(0.61)).add(grain).fract()),
    edge = across.sub(0.5).abs().mul(2).oneMinus(),
    stream = mix(grain.mul(0.6).add(0.4), drop.mul(grain.add(0.6)), smoothstep(0.3, 0.9, t))
      .mul(edge.sqrt())
      .mul(smoothstep(0, 0.04, t))
      .mul(smoothstep(1, 0.88, t).mul(0.6).add(0.4)),
    rise = t.sub(2),
    spray = spots(world.noise, 1, vec2(across.mul(0.5).add(seed), rise.mul(0.7).sub(time.mul(0.8)))).g,
    cloud = edge
      .mul(rise.oneMinus())
      .mul(rise.oneMinus())
      .mul(smoothstep(0.3, 0.75, spray))
      .mul(0.75);
  m.colorNode = vec3(0.72, 0.78, 0.8);
  m.emissiveNode = vec3(0.05, 0.06, 0.07);
  m.opacityNode = mix(stream.mul(0.8), cloud, mist).clamp(0, 0.85);
  return m;
};

const SKINS = { stone, water, falls };
export const fountainSkin = (world: World, part: keyof typeof SKINS): THREE.NodeMaterial =>
  named(family("fountain", part), SKINS[part](world));
