import * as THREE from "three";
import type { Ceiling } from "./lamps.ts";
import { on, type Plan, type Plate, type Point, type Segment } from "./plan.ts";
import type { Work } from "./ready.ts";
import { blocks } from "./department.ts";
import { lookOf, type Style } from "./style.ts";
import type { Tint } from "./shell.ts";

const SIDE = 768,
  /** Rows of a picture that are read in one bite. */ ROWS = 96,
  FULL = 2.4,
  GRID = 3,
  SHOP = 0.46,
  UNDER = 0.24,
  /** So many pools are painted in one bite. */ MANY = 24;
const css = (t: Tint, a: number) => `rgba(${t.map((v) => Math.round(v * 255)).join(",")},${a})`;
const read = `
uniform highp sampler2DArray uGlow; uniform vec4 uGlowBox; uniform vec2 uGlowRise; uniform vec3 uGlowDay; uniform float uAfterHours;
vec3 glowAt(vec3 at, vec3 n) {
  float layer = step(uGlowRise.x, at.y) + step(uGlowRise.y, at.y);
  vec4 g = textureLod(uGlow, vec3((vec2(at.x, -at.z) + vec2(n.x, -n.z) * 0.35 - uGlowBox.xy) / uGlowBox.zw, layer), n.y < -0.4 ? 4.0 : 0.0);
  vec3 light = (g.rgb + g.a * uGlowDay) * ${FULL.toFixed(1)};
  vec3 normal = n.y < -0.4 ? mix(vec3(1.62, 1.55, 1.44), light, 0.25) : mix(vec3(1.2, 1.12, 1.0), light, 0.62 + 0.38 * smoothstep(0.3, 0.8, n.y));
  float pool = smoothstep(0.22, 0.65, g.r);
  return mix(normal, vec3(0.14, 0.13, 0.12) + pool * vec3(0.34, 0.24, 0.14), uAfterHours);
}`;
/** The light of the halls, painted once per floor: pools under the lamps, light from the shop windows, daylight under the skylights, darker edges. */
export const glow = (plan: Plan) => {
  const xs = plan.outline.flat().map((p) => p[0]),
    ys = plan.outline.flat().map((p) => p[1]),
    x0 = Math.min(...xs) - 6,
    y0 = Math.min(...ys) - 6,
    wide = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) + 6,
    px = SIDE / wide,
    floors = plan.stories.map((s) => s.floor);
  const fresh = () => {
      const t = new THREE.DataArrayTexture(
        new Uint8Array(SIDE * SIDE * 4 * plan.stories.length).fill(110),
        SIDE,
        SIDE,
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
    blank = fresh(),
    done = new WeakSet<THREE.Material>();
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
  /** A canvas draws only when it is read, and then all at once. */
  const dried = (g: CanvasRenderingContext2D): void => {
    g.getImageData(0, 0, 1, 1);
  };
  const paint = function* (
    plan: Plan,
    style: Style,
    ceilings: Map<number, Ceiling>,
    ready: (map: THREE.DataArrayTexture) => void,
  ): Work {
    const map = fresh(),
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
    ready(map);
    yield "frame";
  };
  const dress = (m: THREE.Material): void => {
    if (!(m instanceof THREE.MeshStandardMaterial) || done.has(m) || done.has(Object.getPrototypeOf(m))) return;
    done.add(m);
    const was = m.onBeforeCompile,
      key = `${m.customProgramCacheKey()}glow`;
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (shader, renderer) => {
      was.call(m, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${read}\nvoid main() {`)
        .replace(
          "#include <aomap_fragment>",
          "#include <aomap_fragment>\nvec3 pool1 = glowAt(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, inverseTransformDirection(normal, viewMatrix)); totalEmissiveRadiance *= mix(1.0, 0.13, uAfterHours); reflectedLight.directDiffuse *= pool1; reflectedLight.indirectDiffuse *= pool1; reflectedLight.directSpecular *= pool1; reflectedLight.indirectSpecular *= pool1;",
        );
    };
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
