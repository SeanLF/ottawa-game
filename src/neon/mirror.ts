import * as THREE from "three";
import { NodeMaterial } from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraProjectionMatrix,
  Discard,
  dot,
  float,
  Fn,
  fwidth,
  mix,
  modelViewMatrix,
  positionGeometry,
  screenSize,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { blend } from "../draw/wave";
import { neonWaveUniforms, pond, pondAt } from "./shader";
import type { Lamp } from "./tubes";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const COARSE = 4,
  NEAR = 330,
  NONE = new THREE.Color(0.004, 0.012, 0.014),
  { uFront, uNeon, uNeonEnds, uNeonFull } = neonWaveUniforms,
  frontEdge = uniform(uFront.value) as unknown as V4,
  flat = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
    self.value.set(uNeon.value.x, uNeon.value.y, uNeon.value.z, uNeon.value.w);
  }) as unknown as V4,
  ends = uniform(uNeonEnds.value) as unknown as V2,
  full = uniform(uNeonFull.value) as unknown as V4,
  high = uniform(300),
  snowH = (p: V2): F => dot(p, vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as F,
  cityMix = (p: V2, strengths: V3): F => {
    const near = smoothstep(0, blend, frontEdge.z.sub(p.sub(frontEdge.xy as V2).length())) as F,
      changed = mix(strengths.y, strengths.z, near) as F,
      same = strengths.y.equal(strengths.z).select(strengths.y, changed) as F;
    return frontEdge.w.equal(0).select(strengths.x, same) as F;
  },
  neonHere = (p: V2): V4 => {
    const wave = full.mul(cityMix(p, vec3(0, ends.x, ends.y))) as V4;
    return frontEdge.w.equal(0).select(flat, wave) as V4;
  },
  panes = (wall: V2, own: F, kind: F, lit: F): V3 => {
    const cell = wall.div(
        kind.lessThan(0.5).select(vec2(2.3, 3.2), kind.lessThan(1.5).select(vec2(7.0, 3.2), vec2(1.9, 6.4))) as V2,
      ) as V2,
      px = fwidth(cell).max(vec2(1e-4, 1e-4)) as V2,
      mid = cell.fract().sub(vec2(0.5, 0.5)) as V2,
      gap = kind
        .lessThan(0.5)
        .select(vec2(0.31, 0.27), kind.lessThan(1.5).select(vec2(0.47, 0.2), vec2(0.27, 0.44))) as V2,
      cover = gap.sub(mid.abs()).div(px).add(0.5).clamp(vec2(0, 0), vec2(1, 1)) as V2,
      id = cell.floor() as V2,
      big = cell.div(vec2(5, 4)).floor() as V2,
      far = smoothstep(0.35, 0.95, px.x.max(px.y)) as F,
      mean = float(4).mul(gap.x).mul(gap.y) as F,
      own91 = vec2(own.mul(91), own.mul(91)) as V2,
      own173 = vec2(own.mul(173), own.mul(173)) as V2,
      own57 = vec2(own.mul(57), own.mul(57)) as V2,
      own31 = vec2(own.mul(31), own.mul(31)) as V2,
      area = vec2(own, own) as V2,
      zone = snowH(big.add(own91)) as F,
      share = lit.mul(mix(0.35, 1.9, zone.mul(zone))).add(float(0.9).mul(step(0.965, snowH(vec2(id.y, own57.x))))) as F,
      on = step(snowH(id.add(own173)), share).mul(
        float(0.45).add(float(0.9).mul(snowH(id.yx.add(vec2(7.7, 7.7))))),
      ) as F,
      dim = share
        .clamp(0, 1)
        .mul(0.8)
        .mul(float(0.6).add(float(0.8).mul(snowH(big.yx.add(area))))) as F,
      cold = step(0.9, snowH(id.mul(1.7).add(own31))).mul(step(0.6, zone)) as F,
      warm = mix(vec3(1, 0.42, 0.1), vec3(1, 0.66, 0.32), snowH(id.add(vec2(3.1, 3.1)))) as V3;
    return mix(
      mix(warm, vec3(0.42, 0.92, 0.95), cold)
        .mul(on)
        .mul(cover.x)
        .mul(cover.y),
      vec3(1, 0.52, 0.19).mul(dim).mul(mean),
      far,
    ).mul(1.15) as V3;
  };
const wallsOfMaterial = (): NodeMaterial => {
  const wall = attribute<"vec3">("wall", "vec3"),
    vWall = varying(wall) as unknown as V3,
    vAir = varying(positionGeometry) as unknown as V3,
    clip = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionGeometry, 1))) as unknown as V4,
    strength = neonHere(vec2(vAir.x, vAir.z.negate())) as V4,
    base = panes(vWall.xy as V2, vWall.z, float(0), float(0.5)) as V3,
    q = vec2(vWall.x.div(4.2), vWall.y.div(4)) as V2,
    fx = q.x.floor() as F,
    shifted = vec2(fx.add(vWall.z), fx.add(vWall.z)) as V2,
    shifted2 = vec2(fx.mul(1.7).add(vWall.z), fx.mul(1.7).add(vWall.z)) as V2,
    strip = mix(vec3(1, 0.5, 0.17), vec3(1, 0.72, 0.42), snowH(shifted)) as V3,
    door = strip
      .mul(step(snowH(shifted2), 0.55))
      .mul(step(0.12, q.x.fract()))
      .mul(step(0.12, q.y))
      .mul(step(q.y, 0.8))
      .mul(0.8) as V3,
    color = vWall.y.lessThan(4).select(door, base) as V3,
    final = color.add(vec3(0.003, 0.006, 0.007)).mul(strength.x) as V3,
    fragment = Fn(() => {
      Discard(strength.x.lessThanEqual(0.004));
      return vec4(final, 1);
    })();
  return Object.assign(new NodeMaterial(), {
    side: THREE.DoubleSide,
    fog: false,
    vertexNode: clip,
    fragmentNode: fragment,
  });
};
const lightsOfMaterial = (): NodeMaterial => {
  const point = attribute<"vec3">("point", "vec3"),
    shine = attribute<"vec4">("shine", "vec4"),
    center = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(point, 1))) as unknown as V4,
    raw = high.mul(shine.w).div(center.w) as F,
    size = raw.clamp(1.6, 40) as F,
    dim = raw.mul(raw).div(2.56).min(1) as F,
    vShine = varying(shine.xyz.mul(dim) as unknown as V3) as V3,
    vAt = varying(vec2(point.x, point.z.negate()) as unknown as V2) as V2,
    vQuad = varying(positionGeometry.xy) as V2,
    offset = positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(center.w) as V2,
    clip = vec4(center.xy.add(offset), center.z, center.w) as V4,
    strength = neonHere(vAt) as V4,
    fragment = Fn(() => {
      Discard(dot(vQuad, vQuad).greaterThan(0.25).or(strength.x.lessThanEqual(0.004)));
      return vec4(vShine.mul(strength.x), 1);
    })();
  return Object.assign(new NodeMaterial(), {
    side: THREE.DoubleSide,
    fog: false,
    vertexNode: clip,
    fragmentNode: fragment,
  });
};
const walls = wallsOfMaterial(),
  lights = lightsOfMaterial();
export const wallsOf = (whole: ArrayLike<number>): THREE.Mesh => {
  const at: number[] = [],
    wall: number[] = [],
    index: number[] = [];
  for (let k = 0; k + 7 < whole.length; k += 8) {
    const [ax, ay, bx, by, from, to, base, house] = Array.from({ length: 8 }, (_, n) => whole[k + n]),
      long = Math.hypot(bx - ax, by - ay),
      o = at.length / 3,
      along = ((ax + ay) % 50) + 60;
    if (long < 0.5) continue;
    at.push(ax, base + from, -ay, bx, base + from, -by, bx, base + to, -by, ax, base + to, -ay);
    wall.push(
      along,
      from,
      house * 0.173,
      along + long,
      from,
      house * 0.173,
      along + long,
      to,
      house * 0.173,
      along,
      to,
      house * 0.173,
    );
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("wall", new THREE.Float32BufferAttribute(wall, 3));
  g.setIndex(index);
  return new THREE.Mesh(g, walls);
};
export const lightsOf = (lamps: readonly Lamp[], colours: readonly THREE.Color[]): THREE.Mesh => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position);
  g.setAttribute(
    "point",
    new THREE.InstancedBufferAttribute(Float32Array.from(lamps.flatMap(({ x, y, z }) => [x, z, -y])), 3),
  );
  g.setAttribute(
    "shine",
    new THREE.InstancedBufferAttribute(
      Float32Array.from(
        lamps.flatMap(({ hue, much }) => {
          const c = colours[hue % colours.length];
          return [c.r * 5, c.g * 5, c.b * 5, 0.5 + 0.6 * much];
        }),
      ),
      4,
    ),
  );
  g.instanceCount = lamps.length;
  return new THREE.Mesh(g, lights);
};
export const mirror = (renderer: THREE.WebGLRenderer) => {
  const all = new THREE.Group(),
    near = new THREE.Group(),
    size = new THREE.Vector2(),
    was = new THREE.Color(),
    target = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  all.add(near);
  all.scale.y = -1;
  pond.value = target.texture;
  return {
    all,
    near,
    draw: (eye: THREE.PerspectiveCamera, ground: number): void => {
      renderer.getDrawingBufferSize(size);
      const w = Math.max(4, Math.round(size.x / COARSE)),
        h = Math.max(4, Math.round(size.y / COARSE));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      high.value = h / 2 / Math.tan((eye.fov * Math.PI) / 360);
      Object.assign(pondAt.value, { x: 1 / size.x, y: 1 / size.y, z: 1 });
      all.position.y = 2 * ground;
      for (const o of near.children)
        o.visible = (o.userData.far as (x: number, z: number) => number)(eye.position.x, eye.position.z) < NEAR;
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(was);
      renderer.setClearColor(NONE, 1);
      renderer.setRenderTarget(target);
      renderer.render(all as unknown as THREE.Scene, eye);
      renderer.setRenderTarget(null);
      renderer.setClearColor(was, alpha);
    },
    off: (): void => {
      pondAt.value.z = 0;
    },
  };
};
