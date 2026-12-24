import * as THREE from "three";
import { sunWay } from "../core";
import { uSeason } from "../season";

export const ROW = 8;
export const year = uSeason;
export const world = { uRay: { value: sunWay } };
export const hash = (x: number, y: number) => { let a = (x * 0.1031) % 1, b = (y * 0.1031) % 1, c = a; if (a < 0) a += 1, c += 1; if (b < 0) b += 1; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; const v = ((a + b) * c) % 1; return v < 0 ? v + 1 : v; };
export const smooth = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const thinned = `float kept() { return min(1.0 - smoothstep(FADE_OUT.x, FADE_OUT.y, vFar), smoothstep(FADE_IN.x, FADE_IN.y, vFar)); }`;
export const parted = `uniform vec4 uClear;
float cleared(vec3 p) { if (uClear.w < 0.01) return 1.0; vec3 h = (viewMatrix * vec4(uClear.xyz, 1.0)).xyz; return smoothstep(0.5, 1.0, distance(p, h * clamp(dot(p, h) / max(dot(h, h), 0.0001), 0.0, 1.0)) / uClear.w); }`;
export const parting = "if (cleared(-vViewPosition) < hash2(floor(gl_FragCoord.xy)) * 0.98 + 0.01) discard;";
export const season = `void dust(inout vec3 c, vec3 n, float much, float open, vec2 at) { float up = dot(n, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), grain = noise2(at) * 0.6 + noise2(at * 2.7) * 0.4; c = mix(c, vec3(0.60, 0.65, 0.72), uSeason.x * much * smoothstep(0.42, 0.78, open * 0.62 + up * 0.22 + (grain - 0.5) * 0.9)); }`;
export const shine = (dim: string, through = "1.0") => `
{ float back = saturate(dot(-normal, directLight.direction)) * 0.55 + 0.14, glow = pow(saturate(dot(-geometryViewDir, directLight.direction)), 4.0) * 0.6; vec3 pass = mix(directLight.color, directionalLights[0].color, 0.45); reflectedLight.directDiffuse *= ${dim}; reflectedLight.indirectDiffuse += diffuseColor.rgb * hemisphereLights[0].skyColor * vec3(0.155, 0.185, 0.20); reflectedLight.directDiffuse += pass * diffuseColor.rgb * mix(vec3(1.1, 1.1, 0.5), vec3(0.5), uSeason.x) * (back + glow) * 0.36 * ${dim} * (${through}); }`;
export const range = (from: number[] | null, to: number[] | null) => ({ FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)", FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)" });

export const plain = (o: THREE.Mesh) => {
  const g = new THREE.BufferGeometry(), from = o.geometry as THREE.BufferGeometry, v = new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  for (const name of ["position", "normal", "uv", "color"]) {
    const a = from.attributes[name];
    if (!a) continue;
    if (name !== "position") { g.setAttribute(name, a); continue; }
    const at = new Float32Array(a.count * 3);
    for (let k = 0; k < a.count; k += 1) v.fromBufferAttribute(a, k).applyMatrix4(o.matrixWorld).toArray(at, k * 3);
    g.setAttribute(name, new THREE.BufferAttribute(at, 3));
  }
  return g.setIndex(from.index);
};

export class Bed {
  data: Float32Array; count = 0; buffer: THREE.InstancedInterleavedBuffer; geometries: THREE.InstancedBufferGeometry[] = [];
  constructor(scene: THREE.Scene, private room: number, parts: [THREE.BufferGeometry, THREE.Material, THREE.Material | null][], how: "seen" | "shadow", receive: boolean) {
    this.data = new Float32Array(room * ROW);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, ROW, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    for (const [shape, material, depth] of parts) {
      const g = new THREE.InstancedBufferGeometry(), m = new THREE.Mesh(g, material);
      m.name = "plant";
      g.index = shape.index;
      Object.assign(g.attributes, shape.attributes);
      g.setAttribute("tree", new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
      g.setAttribute("kind", new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
      g.instanceCount = 0;
      m.frustumCulled = false;
      m.receiveShadow = receive;
      m.renderOrder = 1;
      if (how === "shadow") {
        m.castShadow = true;
        m.customDepthMaterial = depth!;
        m.onBeforeShadow = () => { g.instanceCount = this.count; };
        m.onBeforeRender = () => { g.instanceCount = 0; };
      } else this.geometries.push(g);
      scene.add(m);
    }
  }
  add(rows: Float32Array, k: number, wide: number, lift = 0) {
    if (this.count >= this.room) return;
    const o = this.count * ROW, s = k * ROW, d = this.data;
    d[o] = rows[s]; d[o + 1] = rows[s + 1]; d[o + 2] = rows[s + 2]; d[o + 3] = rows[s + 3]; d[o + 4] = wide; d[o + 5] = rows[s + 5]; d[o + 6] = Math.floor(rows[s + 6]) + lift / 4; d[o + 7] = rows[s + 7];
    this.count += 1;
  }
  close() {
    for (const g of this.geometries) g.instanceCount = this.count;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * ROW);
    this.buffer.needsUpdate = true;
  }
}

