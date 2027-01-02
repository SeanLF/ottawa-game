import * as THREE from "three";
import {
  attribute,
  float,
  mix,
  normalWorld,
  positionWorld,
  reference,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { frameOf, type Lit, SIDE } from "./lightmap.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const BLANK = 32,
  FULL = 2.4,
  LEAST = 0.002;
export const pictureOf = (first: THREE.Texture, now: () => THREE.Texture | null): V4 => {
  const seen = texture(first);
  seen.onObjectUpdate(() => {
    seen.value = now() ?? first;
  });
  return seen as unknown as V4;
};
export const glow = (plan: Lit) => {
  const { x0, y0, wide } = frameOf(plan),
    floors = plan.stories.map((s) => s.floor);
  const fresh = (side: number, painted?: Uint8Array<ArrayBuffer>) => {
      const t = new THREE.DataArrayTexture(
        painted ?? new Uint8Array(side * side * 4 * plan.stories.length).fill(110),
        side,
        side,
        plan.stories.length,
      );
      Object.assign(t, {
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: true,
        needsUpdate: true,
      });
      return t;
    },
    blank = fresh(BLANK);
  const uniforms = {
    uAfterHours: { value: 0 },
    uGlow: { value: blank },
    uGlowBox: { value: new THREE.Vector4(x0, y0, wide, wide) },
    uGlowRise: { value: new THREE.Vector2((floors[1] ?? 1e6) - 0.3, (floors[2] ?? 1e6) - 0.3) },
    uGlowDay: { value: new THREE.Color(0.8, 0.88, 1) },
  };
  const box = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uniforms.uGlowBox.value)),
    rise = uniform(new THREE.Vector2()).onRenderUpdate((_, self) => self.value.copy(uniforms.uGlowRise.value)),
    day = uniform(new THREE.Color()).onRenderUpdate((_, self) => self.value.copy(uniforms.uGlowDay.value)),
    after = reference("value", "float", uniforms.uAfterHours) as unknown as F,
    made = new WeakMap<THREE.Material, Surface>();
  const glowAt = (): V3 => {
      const n = normalWorld as unknown as V3,
        at = positionWorld as unknown as V3,
        layer = step(rise.x, at.y).add(step(rise.y, at.y)).toInt(),
        coord = vec2(at.x, at.z.negate()).add(vec2(n.x, n.z.negate()).mul(0.35)).sub(box.xy).div(box.zw),
        lod = n.y.lessThan(-0.4).select(float(4), float(0)),
        sampled = texture(uniforms.uGlow.value, coord).depth(layer).level(lod);
      sampled.onObjectUpdate(() => {
        sampled.value = uniforms.uGlow.value;
      });
      const seen = sampled as unknown as V4;
      const light = seen.rgb.add(seen.a.mul(day)).mul(FULL),
        normal = n.y
          .lessThan(-0.4)
          .select(
            mix(vec3(1.62, 1.55, 1.44), light, 0.25),
            mix(vec3(1.2, 1.12, 1), light, smoothstep(0.3, 0.8, n.y).mul(0.38).add(0.62)),
          ),
        pool = smoothstep(0.22, 0.65, seen.r);
      return mix(normal, vec3(0.14, 0.13, 0.12).add(pool.mul(vec3(0.34, 0.24, 0.14))), after) as unknown as V3;
    },
    surfaceOf = (m: THREE.MeshStandardMaterial, o: THREE.Mesh): Surface => {
      const surface = new Surface("glow", () => {
        const colour = uniform(new THREE.Color()).onRenderUpdate((_, self) =>
            self.value.copy(m.color),
          ) as unknown as V3,
          seen = m.map ? pictureOf(m.map, () => m.map) : null,
          cut = m.alphaTest > 0 || m.transparent,
          vertex =
            m.vertexColors && o.geometry.hasAttribute("color")
              ? (attribute<"vec3">("color", "vec3") as unknown as V3)
              : null,
          base = (seen ? seen.rgb : vec3(1)).mul(colour).mul(vertex ?? vec3(1)),
          shine = uniform(new THREE.Color()).onRenderUpdate((_, self) => self.value.copy(m.emissive)) as unknown as V3,
          lightMap = m.emissiveMap ? pictureOf(m.emissiveMap, () => m.emissiveMap) : null,
          intensity = uniform(0).onRenderUpdate((_, self) => {
            self.value = m.emissiveIntensity;
          }) as unknown as F,
          kept = float(1).sub(after.mul(0.87)),
          emissive = (lightMap ? shine.mul(lightMap.rgb) : shine).mul(intensity).mul(kept);
        return {
          look: "plastic",
          pixel: base.mul(glowAt()),
          ...(seen && cut && { hole: seen.a.mul(m.opacity) as unknown as F }),
          rough: uniform(m.roughness),
          metal: uniform(m.metalness),
          glow: emissive as unknown as V3,
        };
      });
      Object.assign(surface, {
        name: m.name,
        side: m.side,
        transparent: m.transparent,
        opacity: m.opacity,
        depthTest: m.depthTest,
        depthWrite: m.depthWrite,
        blending: m.blending,
        polygonOffset: m.polygonOffset,
        polygonOffsetFactor: m.polygonOffsetFactor,
        polygonOffsetUnits: m.polygonOffsetUnits,
        toneMapped: m.toneMapped,
        alphaTest: m.alphaTest || LEAST,
      });
      return surface;
    },
    rootOf = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
      let root = m;
      for (
        let p = Object.getPrototypeOf(root);
        p instanceof THREE.MeshStandardMaterial;
        p = Object.getPrototypeOf(root)
      )
        root = p;
      return root;
    },
    dress = (m: THREE.Material, o: THREE.Mesh): THREE.Material => {
      const had = made.get(m);
      if (had) return had;
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      const base = rootOf(m),
        using = made.get(base);
      if (using) {
        made.set(m, using);
        return using;
      }
      const surface = surfaceOf(base, o);
      made.set(base, surface);
      made.set(m, surface);
      return surface;
    };
  const map = (painted: Uint8Array<ArrayBuffer>): THREE.DataArrayTexture => {
    const made = fresh(SIDE, painted);
    made.onUpdate = () => {
      made.image.data = null;
      made.onUpdate = null;
    };
    return made;
  };
  return {
    night: uniforms.uAfterHours,
    map,
    dress,
    show: (map: THREE.DataArrayTexture | null) => {
      uniforms.uGlow.value = map ?? blank;
    },
    day: uniforms.uGlowDay.value,
  };
};
