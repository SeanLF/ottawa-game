import * as THREE from "three";
import { me, uni } from "../core/core";
import { smoke as look } from "./look.json";
import type { Home } from "./town";

const { most: MOST, reach: REACH, share, long, wide, wind } = look,
  ROWS = 8,
  MOVED = 25,
  PAUSE = 500;
/** Coal smoke over the chimneys near him: one strip for each, which turns to him, bends with the wind and thins out. The shader moves it, so a frame costs one draw and no work here. */
export const smoke = (scene: THREE.Scene, blocks: ReadonlyMap<string, { readonly homes: readonly Home[] }>) => {
  const spots = new Float32Array(MOST * 4),
    spot = new THREE.InstancedBufferAttribute(spots, 4).setUsage(THREE.DynamicDrawUsage),
    strip = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(2, 1, 1, ROWS).translate(0, 0.5, 0);
  strip.index = sheet.index;
  strip.setAttribute("position", sheet.attributes.position);
  strip.setAttribute("spot", spot);
  strip.instanceCount = 0;
  const mesh = new THREE.Mesh(
    strip,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uT: uni.uT, uNight: uni.uNight },
      vertexShader: `attribute vec4 spot; uniform float uT; varying vec2 p; varying float weak; varying float own;
vec3 path(float t) { float far = mix(${long[0].toFixed(1)}, ${long[1].toFixed(1)}, fract(own * 7.3)), gust = 1.0 + 0.35 * sin(uT * 0.13 + spot.x * 0.011 + spot.z * 0.017);
  return spot.xyz + vec3(0.0, far * 0.55 * (1.0 - exp(-2.4 * t)) / gust, 0.0) + vec3(${wind[0].toFixed(3)}, 0.0, ${(-wind[1]).toFixed(3)}) * far * gust * t * (0.35 + 0.65 * t) + vec3(sin(t * 5.0 - uT * 0.8 + own * 40.0), 0.6 * sin(t * 7.0 - uT * 1.1 + own * 23.0), cos(t * 4.0 - uT * 0.7 + own * 31.0)) * 0.55 * t; }
void main() { own = spot.w; float t = position.y; vec3 at = path(t), eye = cameraPosition - at, side = cross(path(t + 0.03) - at, eye); float away = length(eye); p = vec2(position.x, t);
  weak = (1.0 - smoothstep(${(REACH * 0.6).toFixed(1)}, ${REACH.toFixed(1)}, away)) * smoothstep(1.0, 5.0, away);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side / max(length(side), 1e-4) * position.x * mix(${wide[0].toFixed(2)}, ${wide[1].toFixed(2)}, pow(t, 0.8)), 1.0); }`,
      fragmentShader: `uniform float uT; uniform float uNight; varying vec2 p; varying float weak; varying float own;
float h(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 q = vec2(p.x * (0.8 + 1.4 * p.y) + own * 91.0, p.y * 9.0 - uT * 0.75); float puff = n(q) * 0.6 + n(q * 2.3 + 5.0) * 0.4, edge = 1.0 - p.x * p.x, body = smoothstep(0.18 + 0.30 * p.y, 0.75, puff * (0.55 + 0.75 * edge)) * edge;
  float a = body * smoothstep(0.0, 0.05, p.y) * pow(1.0 - p.y, 1.3) * weak * ${look.thick.toFixed(2)};
  gl_FragColor = vec4(mix(mix(vec3(0.23, 0.21, 0.20), vec3(0.52, 0.49, 0.46), clamp(p.y * 1.3 + 0.35 * puff, 0.0, 1.0)), vec3(0.055, 0.058, 0.075), uNight), a); }`,
    }),
  );
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 14, name: "coal smoke" });
  scene.add(mesh);
  let due = 0,
    x = Infinity,
    y = Infinity,
    had = -1,
    cold = -1;
  return {
    /** Cheap in most frames: it looks for chimneys only when he has walked on, a block has come or gone, or it is colder. */
    step: (now: number): void => {
      if (now < due) return;
      due = now + PAUSE;
      const snow = Math.round(uni.uSeason.value.x * 10) / 10;
      if (had === blocks.size && cold === snow && Math.hypot(me.x - x, me.y - y) < MOVED) return;
      had = blocks.size;
      cold = snow;
      x = me.x;
      y = me.y;
      const lit = share[0] + (share[1] - share[0]) * snow,
        near: { away: number; at: readonly [number, number, number, number] }[] = [];
      for (const { homes } of blocks.values())
        for (const { a, b, base, seed, stacks } of homes) {
          if (Math.hypot(a[0] - x, a[1] - y) > REACH) continue;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
            dx = (b[0] - a[0]) / l,
            dy = (b[1] - a[1]) / l;
          stacks.forEach(([along, behind, top], k) => {
            const own = Math.abs(Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1;
            if (own > lit) return;
            const u = a[0] + dx * along - dy * behind,
              v = a[1] + dy * along + dx * behind;
            near.push({ away: Math.hypot(u - x, v - y), at: [u, base + top, -v, own / lit] });
          });
        }
      near.sort((p, q) => p.away - q.away);
      const count = Math.min(MOST, near.length);
      for (let k = 0; k < count; k += 1) spots.set(near[k].at, k * 4);
      strip.instanceCount = count;
      spot.needsUpdate = true;
      mesh.visible = count > 0;
    },
    clear: (): void => {
      mesh.visible = false;
      had = -1;
    },
  };
};
