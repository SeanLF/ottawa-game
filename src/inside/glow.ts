import * as THREE from "three";
import type { Node } from "three/webgpu";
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
import { Surface } from "../draw/blocks/surface.ts";
import type { Ceiling } from "./lamps.ts";
import { on, type Plan, type Plate, type Point, type Segment } from "./plan.ts";
import type { Work } from "./ready.ts";
import { blocks } from "./department.ts";
import { lookOf, type Style } from "./style.ts";
import type { Tint } from "./shell.ts";

interface Lit {
  outline: Plan["outline"];
  stories: readonly Pick<Plan["stories"][number], "floor" | "level">[];
}
type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const SIDE = 768,
  BLANK = 32,
  ROWS = 96,
  FULL = 2.4,
  GRID = 3,
  SHOP = 0.46,
  UNDER = 0.24,
  MANY = 24;
const css = (t: Tint, a: number) => `rgba(${t.map((v) => Math.round(v * 255)).join(",")},${a})`;
const LEAST = 0.002;
export const pictureOf = (first: THREE.Texture, now: () => THREE.Texture | null): V4 => {
  const seen = texture(first);
  seen.onObjectUpdate(() => {
    seen.value = now() ?? first;
  });
  return seen as unknown as V4;
};
export const glow = (plan: Lit) => {
  const xs = plan.outline.flat().map((p) => p[0]),
    ys = plan.outline.flat().map((p) => p[1]),
    x0 = Math.min(...xs) - 6,
    y0 = Math.min(...ys) - 6,
    wide = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) + 6,
    px = SIDE / wide,
    floors = plan.stories.map((s) => s.floor);
  const fresh = (side: number) => {
      const t = new THREE.DataArrayTexture(
        new Uint8Array(side * side * 4 * plan.stories.length).fill(110),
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
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = c.height = SIDE;
    const g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    g.setTransform(px, 0, 0, px, -x0 * px, -y0 * px);
    g.lineCap = "round";
    g.lineJoin = "round";
    return g;
  };
  const shape = (g: CanvasRenderingContext2D, plates: Plate[]) => {
    g.beginPath();
    for (const p of plates)
      for (const r of [p.outer, ...p.holes]) {
        r.forEach(([x, y], k) => {
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.closePath();
      }
  };
  const lines = (g: CanvasRenderingContext2D, all: Segment[]) => {
    g.beginPath();
    for (const [ax, ay, bx, by] of all) {
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
    }
  };
  const pool = (g: CanvasRenderingContext2D, [x, y]: Point, r: number, t: Tint, a: number) => {
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, css(t, a));
    s.addColorStop(0.45, css(t, a * 0.55));
    s.addColorStop(1, css(t, 0));
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const soft = (g: CanvasRenderingContext2D, widths: number[], t: Tint, a: number) => {
    g.strokeStyle = css(t, a);
    for (const w of widths) {
      g.lineWidth = w;
      g.stroke();
    }
  };
  const dried = (g: CanvasRenderingContext2D): void => {
    g.getImageData(0, 0, 1, 1);
  };
  const paint = function* (
    plan: Plan,
    style: Style,
    ceilings: Map<number, Ceiling>,
    ready: (map: THREE.DataArrayTexture) => void,
  ): Work {
    const map = fresh(SIDE),
      data = map.image.data as Uint8Array;
    const lit = canvas(),
      sun = canvas(),
      white: Tint = [1, 1, 1],
      black: Tint = [0, 0, 0],
      top = Math.max(...plan.stories.map((s) => s.level));
    for (const [layer, s] of plan.stories.entries()) {
      for (const [g, v] of [
        [lit, style.hall.lamp.map((c) => c * style.hall.base) as Tint],
        [sun, black],
      ] as const) {
        g.globalCompositeOperation = "source-over";
        g.fillStyle = css(v, 1);
        g.fillRect(x0, y0, wide, wide);
        g.globalCompositeOperation = "lighter";
      }
      yield "more";
      for (const [k, lamp] of (ceilings.get(s.level)?.lamps ?? []).entries()) {
        pool(lit, lamp, 5.4, style.hall.lamp, 0.26);
        if (k % MANY === MANY - 1) {
          dried(lit);
          yield "more";
        }
      }
      dried(lit);
      yield "more";
      for (const [k, o] of (ceilings.get(s.level)?.slats ?? []).entries()) {
        if (o.open) pool(lit, [o.x, o.y], 3.2, style.hall.lamp, 0.035);
        if (k % MANY === MANY - 1) {
          dried(lit);
          yield "more";
        }
      }
      dried(lit);
      yield "more";
      for (const r of s.rooms) {
        if (r.shut) continue;
        const { light } = lookOf(style, r),
          rows = blocks(r);
        yield "more";
        lines(lit, r.front);
        soft(lit, [9, 6, 3.5, 1.8], light, 0.05);
        dried(lit);
        yield "more";
        lit.save();
        shape(lit, r.floor);
        lit.clip("evenodd");
        lit.globalCompositeOperation = "source-over";
        lit.fillStyle = css(light.map((c) => c * SHOP) as Tint, 1);
        lit.fillRect(x0, y0, wide, wide);
        lit.globalCompositeOperation = "lighter";
        const at = r.floor.flatMap((p) => p.outer),
          lo = [0, 1].map((k) => Math.floor(Math.min(...at.map((p) => p[k])) / GRID)),
          hi = [0, 1].map((k) => Math.ceil(Math.max(...at.map((p) => p[k])) / GRID));
        let many = 0;
        for (let i = lo[0]; i < hi[0]; i += 1)
          for (let j = lo[1]; j < hi[1]; j += 1) {
            const p: Point = [(i + 0.5) * GRID, (j + 0.5) * GRID];
            if (!on(r.floor, ...p)) continue;
            pool(lit, p, 2.4, light, 0.34);
            many += 1;
            if (many % MANY === 0) {
              dried(lit);
              yield "more";
            }
          }
        for (const b of rows) {
          pool(lit, b.at, 7, light, 0.22);
          many += 3;
          if (many % MANY < 3) {
            dried(lit);
            yield "more";
          }
        }
        lit.restore();
        dried(lit);
        yield "more";
      }
      for (const d of plan.doors) if (d.level === s.level) pool(sun, d.at, 13, white, 0.55);
      const above = plan.stories.find((o) => o.level === Math.min(top, s.level + 1));
      shape(lit, above?.holes ?? []);
      lit.fillStyle = css(style.hall.lamp, UNDER);
      lit.fill("evenodd");
      shape(sun, above?.holes ?? []);
      sun.fillStyle = css(white, style.hall.sun - 0.05 * (top - s.level));
      sun.fill("evenodd");
      soft(sun, [9, 6, 3.5, 1.5], white, 0.05);
      for (const g of [lit, sun]) dried(g);
      yield "more";
      for (const g of [lit, sun]) {
        g.globalCompositeOperation = "source-over";
        lines(g, [...s.walls, ...s.rooms.flatMap((r) => [...r.solid, ...(r.shut ? r.front : [])])]);
        for (const w of [2.2, 1.3, 0.6]) {
          soft(g, [w], black, 0.17);
          dried(g);
          yield "more";
        }
      }
      for (let row = 0; row < SIDE; row += ROWS) {
        const a = lit.getImageData(0, row, SIDE, ROWS).data,
          b = sun.getImageData(0, row, SIDE, ROWS).data;
        for (let k = 0; k < a.length; k += 4) a[k + 3] = b[k];
        data.set(a, (layer * SIDE + row) * SIDE * 4);
        yield "more";
      }
      yield "frame";
    }
    map.needsUpdate = true;
    map.onUpdate = () => {
      map.image.data = null;
      map.onUpdate = null;
    };
    ready(map);
    yield "frame";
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
          rough: uniform(m.roughness) as unknown as F,
          metal: uniform(m.metalness) as unknown as F,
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
  return {
    night: uniforms.uAfterHours,
    paint,
    dress,
    show: (map: THREE.DataArrayTexture | null) => {
      uniforms.uGlow.value = map ?? blank;
    },
    day: uniforms.uGlowDay.value,
  };
};
