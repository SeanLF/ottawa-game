import * as THREE from "three";
import { me, onChip, uni } from "../core/core";
import { sounds } from "../games/sounds.ts";
import table from "./fireworks.json";
import { inAir, KINDS, type Shell, shines, WATER } from "./fireworks";
import { FAR } from "./hearing.ts";
import { SLOTS, STARS } from "./slots.ts";
import type { Spot } from "./shows";
import { whole } from "./whole";

/** Everybody looks at the site nearer to the visitor. */
const SITES: readonly Spot[] = Object.values(table.sites).map((site) => (([x, y]) => ({ x, y }))(site[2])),
  over = (): Spot =>
    SITES.reduce((a, b) => (Math.hypot(a.x - me.x, a.y - me.y) < Math.hypot(b.x - me.x, b.y - me.y) ? a : b));
const SPEED = 343,
  SWARM = SLOTS * STARS,
  LEAF = [
    [0, -0.5],
    [0.015, -0.21],
    [0.29, -0.25],
    [0.25, -0.14],
    [0.46, 0.04],
    [0.4, 0.07],
    [0.45, 0.24],
    [0.29, 0.2],
    [0.26, 0.27],
    [0.13, 0.12],
    [0.19, 0.4],
    [0.1, 0.35],
    [0, 0.5],
  ];
const f = (v: number): string => v.toFixed(4),
  kinds = Object.values(table.kinds),
  index = (name: string): string =>
    `(kind > ${f(KINDS.indexOf(name as Shell["kind"]) - 0.5)} && kind < ${f(KINDS.indexOf(name as Shell["kind"]) + 0.5)})`;
/** Every star is one quad along the way it has just flown. The last star of a shell is its flash. Mirrored, the same stars lie in the river: they are drawn at the depth of the water in which they are seen, so only water shows them. */
const stars = (mirrored: boolean, shared: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: shared,
    defines: mirrored ? { MIRROR: 1 } : {},
    vertexShader: `uniform float uShow; uniform float uDot; attribute vec4 spot; attribute vec4 look; attribute vec3 from; attribute vec3 to; varying vec2 vAt; varying vec3 vGlow; varying float vFlash;
const vec4 WAYS[${kinds.length}] = vec4[](${kinds.map((k) => `vec4(${[k.brakes, k.falls, k.trail, k.burns].map(f).join()})`).join()});
const vec2 LOOKS[${kinds.length}] = vec2[](${kinds.map((k) => `vec2(${[k.opens, k.wide].map(f).join()})`).join()});
const vec2 LEAF[${LEAF.length}] = vec2[](${LEAF.map(([x, y]) => `vec2(${f(x)},${f(y)})`).join()});
float own(float n) { return fract(sin(n * 91.345 + 3.1) * 47453.5453); }
vec3 flown(vec3 way, vec4 how, float age) { float a = max(0.0, age), slow = 1.0 - exp(-how.x * a); return way * slow - vec3(0.0, how.y * (a - slow / how.x) / how.x * 1.9, 0.0); }
void main() {
  float k = float(gl_InstanceID % ${STARS}), age = uShow - spot.w, kind = look.x, seed = look.z * 517.0 + k, r1 = own(seed), r2 = own(seed + 0.37), r3 = own(seed + 0.71); int n = int(kind + 0.5); vec4 how = WAYS[n]; float wide = LOOKS[n].y, reach = LOOKS[n].x * look.y, much = 0.0, lasts = how.w; vec3 a = spot.xyz, b = spot.xyz, tint = from;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vFlash = 0.0; vAt = position.xy * 2.0;
  if (age < 0.0) {
    float left = k * 0.045 * (0.6 + 0.8 * r1), u = 1.0 + (age - left) / look.w, v = 1.0 + (age - left - 0.10) / look.w; if (k > 44.0 || v < 0.0) return;
    float up = spot.y - ${f(WATER)}; a.y = ${f(WATER)} + up * (1.0 - (1.0 - u) * (1.0 - u)); b.y = ${f(WATER)} + up * (1.0 - (1.0 - v) * (1.0 - v)); vec3 off = (vec3(r1, r2, r3) - 0.5) * left * 3.0 - vec3(0.0, left * left * 3.0, 0.0); a += off; b += off;
    much = (k < 1.0 ? 1.6 : 0.5 * (1.0 - left / 2.4)) * smoothstep(0.0, 0.08, u); tint = vec3(1.0, 0.62, 0.28); wide = k < 1.0 ? 0.8 : 0.35;
  } else {
    if (age > lasts) return;
    if (k > ${f(STARS - 1.5)}) { vFlash = 1.0; much = exp(-age * 6.0) * 0.55 + 0.05 * max(0.0, 1.0 - age / 1.8); wide = reach * (1.25 + 0.3 * age); }
    else {
      float y1 = 1.0 - 2.0 * (k + 0.5) / ${f(STARS - 1)}, turn = k * 2.399963 + look.z * 6.283, flat1 = sqrt(max(0.0, 1.0 - y1 * y1)), even = 0.94 + 0.12 * r1; vec3 way = vec3(flat1 * cos(turn), y1, flat1 * sin(turn)) * even;
      if ${index("ring")} { float t1 = k / ${f(STARS * 0.6)} * 6.28318, lean = look.z * 2.4 - 1.2; if (t1 < 6.2831) { way = vec3(cos(t1), sin(t1) * sin(lean), sin(t1) * cos(lean)); } else { way *= 0.42; tint = to; } }
      if ${index("palm")} { float arm = mod(k, 15.0), part = floor(k / 15.0) / 16.0, y2 = 1.0 - 1.25 * (arm + 0.5) / 15.0, t2 = arm * 2.399963 + look.z * 6.283; way = vec3(sqrt(1.0 - y2 * y2) * cos(t2), y2, sqrt(1.0 - y2 * y2) * sin(t2)) * (1.0 - 0.42 * part) + (vec3(r1, r2, r3) - 0.5) * 0.07; wide *= 1.0 - 0.6 * part; }
      if ${index("leaf")} { float at1 = k / ${f(STARS - 1)} * ${f((LEAF.length - 1) * 2)}, side = at1 > ${f(LEAF.length - 1)} ? -1.0 : 1.0, on = side > 0.0 ? at1 : ${f((LEAF.length - 1) * 2)} - at1; int m = min(int(on), ${LEAF.length - 2}); vec2 q = mix(LEAF[m], LEAF[m + 1], on - float(m)) * 2.0; vec3 off = spot.xyz - cameraPosition, right = normalize(vec3(-off.z, 0.0, off.x)); way = right * q.x * side + vec3(0.0, q.y, 0.0); }
      a += flown(way * reach, how, age); b += flown(way * reach, how, age - how.z * min(1.0, 0.25 + age));
      float left = age / (lasts * (0.8 + 0.2 * r2)); much = (1.0 - smoothstep(0.45, 1.0, left)) * (0.75 + 0.9 * exp(-age * 3.0)); tint = mix(tint, to, smoothstep(0.3, 0.5, left)); tint = mix(tint, vec3(1.0), 0.75 * exp(-age * 9.0));
      if ${index("crackle")} { float late = smoothstep(0.42, 0.55, left); tint = mix(tint, vec3(1.0, 0.95, 0.85), late); much *= mix(1.0, step(0.72, own(seed + floor(uShow * 14.0) * 1.7)) * 3.2, late); }
      if ${index("willow")} much *= 0.62 + 0.38 * step(0.35, own(seed + floor(uShow * 9.0) * 2.3));
    }
  }
  if (much < 0.004) return;
#ifdef MIRROR
  a.y = ${f(2 * WATER)} - a.y; b.y = ${f(2 * WATER)} - b.y; float s = (cameraPosition.y - ${f(WATER)}) / max(0.01, cameraPosition.y - a.y); if (cameraPosition.y < ${f(WATER + 0.3)}) return; vec3 lies = mix(cameraPosition, a, s); lies.y += 0.12;
  float wave = sin(lies.x * 0.31 + uShow * 2.1) + sin(lies.z * 0.43 - uShow * 1.7 + k), low = (cameraPosition.y - ${f(WATER)}) / distance(cameraPosition, lies); vec3 aside = normalize(cross(a - cameraPosition, vec3(0.0, 1.0, 0.0))); a += aside * wave * 2.2; b += aside * wave * 2.2 - vec3(0.0, vFlash > 0.5 ? 0.0 : 7.0, 0.0); much *= 0.5 * (0.12 + 0.88 * pow(1.0 - min(1.0, low), 4.0)); wide *= vFlash > 0.5 ? 1.0 : 1.7;
#endif
  vec4 va = viewMatrix * vec4(a, 1.0), vb = viewMatrix * vec4(b, 1.0); if (va.z > -1.0 || vb.z > -1.0) return;
  vec2 along = va.xy / -va.z - vb.xy / -vb.z; float far = length(va.xyz), fine = far * uDot * 1.15, thick = max(wide, fine), run = length(along); vec2 to1 = run > 0.00001 ? along / run : vec2(0.0, 1.0), across = vec2(to1.y, -to1.x);
  vec4 v = position.y > 0.0 ? va : vb; v.xy += (across * position.x * 2.0 + to1 * (position.y > 0.0 ? 1.0 : -1.0)) * thick * (vFlash > 0.5 ? 1.0 : 1.4); gl_Position = projectionMatrix * v;
#ifdef MIRROR
  vec4 on1 = projectionMatrix * viewMatrix * vec4(lies, 1.0); gl_Position.z = on1.z / on1.w * gl_Position.w;
#endif
  vGlow = tint * much * min(1.0, 0.55 + 0.45 * wide / fine);
}`,
    fragmentShader: `varying vec2 vAt; varying vec3 vGlow; varying float vFlash;
void main() { float d = abs(vAt.x), side = max(0.0, 1.0 - d), round1 = max(0.0, 1.0 - dot(vAt, vAt)), s = vAt.y * 0.5 + 0.5, trail = side * side * mix(0.12, 1.0, s * s) * (1.0 - smoothstep(0.86, 1.0, s)) * smoothstep(0.0, 0.1, s); float r4 = round1 * round1 * round1 * round1; vec3 c = vGlow * mix(trail * 2.2, r4 * 0.45, vFlash); float a = (1.0 - vFlash) * min(1.0, max(c.r, max(c.g, c.b)) * 2.5); if (a + vFlash * r4 < 0.002) discard; gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
  gl_FragColor.a = a;
}`,
  });
/** The hemisphere light of the city, brighter by a flash. Whatever else sets it in the meantime is the new ground on which the flash is laid. */
const lights = (scene: THREE.Object3D) => {
  const fill = whole(scene).getObjectByProperty("isHemisphereLight", true) as THREE.HemisphereLight | undefined,
    base = new THREE.Color(),
    low = new THREE.Color(),
    laid = new THREE.Color(-1, -1, -1),
    sum = new THREE.Color();
  return (flash: THREE.Color): void => {
    if (!fill) return;
    if (!fill.color.equals(laid)) {
      base.copy(fill.color);
      low.copy(fill.groundColor);
    }
    const much = 1 / Math.max(0.05, fill.intensity);
    fill.color.copy(base).add(sum.copy(flash).multiplyScalar(much));
    fill.groundColor.copy(low).add(sum.multiplyScalar(0.35));
    laid.copy(fill.color);
  };
};
/** A shell is heard three seconds later for every kilometre: the thump when it leaves, the bang when it opens, and its echo from the city. */
const booms = () => {
  const own = sounds(),
    heard = new Set<string>(),
    { play, tone, rush } = own;
  const from = (s: Shell, high: number): { left: number; far: number; reach: number } => {
    const { x, y, z } = uni.uMe.value;
    return {
      left: Math.sin(Math.atan2(s.y - y, s.x - x) - me.look),
      far: Math.hypot(s.x - x, s.y - y, high - z),
      reach: 520,
    };
  };
  const once = (key: string, job: () => void): void => {
    if (!heard.has(key)) {
      heard.add(key);
      job();
    }
  };
  return {
    begins: (): void => {
      heard.clear();
    },
    hears: (s: Shell, t: number): void => {
      once(`${s.leaves} ${s.x}`, () => {
        const way = from(s, WATER),
          late = way.far / SPEED;
        if (way.far < FAR && t - s.leaves < 0.5)
          play((c) => {
            tone(c, 0.5, 0.25, 90, 42, "sine", way, late);
            rush(c, 0.3, 0.22, 700, 160, way, late);
          });
      });
      if (t < s.opens) return;
      once(`${s.opens} ${s.x}`, () => {
        const way = from(s, s.high),
          late = way.far / SPEED;
        if (way.far > FAR * 2 || t - s.opens > 0.5) return;
        play((c) => {
          tone(c, 1.2 * s.size, 0.9, 74, 26, "sine", way, late);
          rush(c, 1.3 * s.size, 0.75, 1500, 70, way, late);
          rush(c, 0.4 * s.size, 1.6, 320, 50, way, late + 0.42 + s.seed * 0.3);
          if (s.kind === "crackle")
            for (let k = 0; k < 16; k += 1)
              rush(c, 0.22, 0.05, 7000, 2600, way, late + 1.3 + ((k * 0.618 + s.seed) % 1) * 1.5);
        });
      });
    },
  };
};
export const fireworks = async (scene: THREE.Object3D) => {
  const g = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    row = (name: string, size: number): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * size), size, false, STARS).setUsage(
        THREE.DynamicDrawUsage,
      );
      g.setAttribute(name, a);
      return a;
    };
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position);
  const spot = row("spot", 4),
    look = row("look", 4),
    from = row("from", 3),
    to = row("to", 3),
    shared = { uShow: { value: 0 }, uDot: { value: 0.0017 } },
    above = new THREE.Mesh(g, stars(false, shared)),
    below = new THREE.Mesh(g, stars(true, shared)),
    flash = new THREE.Color(),
    tint = new THREE.Color(),
    lit = lights(scene),
    sound = booms();
  Object.assign(above, { frustumCulled: false, visible: false, renderOrder: 9.8, name: "fireworks" });
  Object.assign(below, { frustumCulled: false, visible: false, renderOrder: 9.7, name: "fireworks in the water" });
  g.instanceCount = SWARM;
  await onChip()?.compileAsync(new THREE.Group().add(above, below), new THREE.PerspectiveCamera(), whole(scene));
  scene.add(above, below);
  let on = false;
  return (t: number | null): Spot | null => {
    const all = t === null ? [] : inAir(t).slice(0, SLOTS);
    above.visible = below.visible = all.length > 0;
    flash.setRGB(0, 0, 0);
    if (t !== null && !on) sound.begins();
    all.forEach((s, k) => {
      spot.setXYZW(k, s.x, s.high, -s.y, s.opens);
      look.setXYZW(k, KINDS.indexOf(s.kind), s.size, s.seed, s.opens - s.leaves);
      from.setXYZ(k, ...s.from);
      to.setXYZ(k, ...s.to);
      const far = Math.hypot(s.x - uni.uMe.value.x, s.y - uni.uMe.value.y);
      flash.add(tint.setRGB(...s.from).multiplyScalar((0.9 * shines(s, t!)) / (1 + (far / 900) ** 2)));
      sound.hears(s, t!);
    });
    if (t !== null || on) lit(flash.multiplyScalar(1 / (1 + 0.5 * Math.max(flash.r, flash.g, flash.b))));
    on = t !== null;
    if (!all.length) return t === null ? null : over();
    shared.uShow.value = t!;
    shared.uDot.value = 1.349 / innerHeight;
    g.instanceCount = all.length * STARS;
    for (const a of [spot, look, from, to]) a.needsUpdate = true;
    return over();
  };
};
