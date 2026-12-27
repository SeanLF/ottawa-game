import * as THREE from "three";
import { uni } from "../core/core";
import look from "./look.json";
import { AIR, neonField, neonWaveUniforms } from "./shader";

const noise =
  "float snowH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(snowH(i), snowH(i + vec2(1, 0)), f.x), mix(snowH(i + vec2(0, 1)), snowH(i + vec2(1, 1)), f.x), f.y); }";
/** Pictures of light as large as a house, that hang between towers and move slowly: two moons, a fish, rain on water. Each has its word under it. */
const material = (says: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uT: uni.uT, ...neonWaveUniforms, says: { value: says } },
    vertexShader:
      "attribute vec4 cell; attribute vec4 cut; varying vec4 vCell; varying vec4 vCut; varying vec3 vAir; void main() { vCell = cell; vCut = cut; vAir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uT; ${neonField} uniform sampler2D says; varying vec4 vCell; varying vec4 vCut; varying vec3 vAir; ${noise} ${AIR}
float ball(vec2 p, float r, vec2 sun, float e) { float d = length(p); if (d > r + e) return 0.0; float z = sqrt(max(r * r - d * d, 0.0)); vec3 n = vec3(p, z) / r; float l = max(dot(n, normalize(vec3(sun, 0.35))), 0.0), marks = 0.55 + 0.45 * snowN(n.xy * 5.0 / (0.6 + n.z) + r * 40.0 + uT * 0.02); return (l * marks + 0.10 + 0.5 * smoothstep(r * 0.86, r, d)) * smoothstep(r + e, r - e, d); }
void main() {
  vec2 q = vCell.xy; if (!gl_FrontFacing) q.x = -q.x; float t = uT, e = fwidth(q.y) * 1.2 + 0.002, kind = vCell.z; vec3 a = vec3(1.0, 0.56, 0.20), b = vec3(0.20, 0.88, 0.86), c = vec3(0.0); vec2 p = q - vec2(0.0, 0.22);
  if (kind < 0.5) { float s = t * 0.16, side = cos(s); vec2 o = vec2(side * 0.52, sin(s * 1.0) * 0.10); c = a * ball(p + o * 0.35, 0.42, vec2(0.8, 0.5), e) + b * ball(p - o * 1.25, 0.17, vec2(-0.7, 0.4), e) * (sin(s) > 0.0 || abs(side) > 0.62 ? 1.0 : 0.0); float ring = abs(length(p * vec2(1.0, 4.2)) - 0.72); c += b * 0.35 * smoothstep(0.03 + e * 2.0, 0.0, ring); }
  else if (kind < 1.5) { p.x += 0.06 * sin(t * 0.5); float bend = 0.10 * sin(p.x * 4.0 - t * 1.6) * smoothstep(0.5, -0.8, p.x); p.y -= bend; float body = length(p * vec2(1.0, 2.9)) - 0.56, tail = max(abs(p.y) - 0.42 * (-p.x - 0.42), max(p.x + 0.42, -p.x - 0.86)), d = min(body, tail); float scale = 0.55 + 0.45 * smoothstep(0.35, 0.5, length(fract(vec2(p.x * 9.0 + 0.5 * mod(floor(p.y * 14.0), 2.0), p.y * 14.0)) - 0.5)); c = mix(a, b, smoothstep(-0.5, 0.6, p.x + 0.3 * sin(t * 0.3))) * (smoothstep(e, -e, d) * scale * 0.55 + smoothstep(0.035, 0.0, abs(d)) * 0.9); c *= 1.0 - smoothstep(0.05, 0.03, length(p - vec2(0.36, 0.045))); }
  else { for (int k = 0; k < 4; k++) { float w = fract(t * 0.11 + float(k) * 0.25); vec2 m = vec2(sin(float(k) * 2.4) * 0.35, cos(float(k) * 1.7) * 0.10); c += mix(b, a, step(2.5, float(k))) * smoothstep(0.03 + e, 0.0, abs(length((p - m) * vec2(1.0, 2.6)) - w * 0.85)) * (1.0 - w) * 1.2; } }
  vec2 u = vec2((q.x + 0.86) / 1.72, (q.y + 0.86) / vCell.w); if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { vec2 s = vCut.xy + vec2(u.x, 1.0 - u.y) * vCut.zw; c += a * (texture2D(says, s).r * 1.5 + textureLod(says, s, 3.0).r * 0.4); }
  float line = 0.72 + 0.28 * sin(vAir.y * 9.0 - t * 5.0) * (1.0 - smoothstep(0.25, 0.7, fwidth(vAir.y) * 1.5)), slip = step(0.985, snowH(vec2(floor(t * 7.0), kind))) * 0.5, edge = smoothstep(1.0, 0.86, max(abs(q.x), abs(q.y)));
  c *= line * (1.0 - slip) * edge * (0.85 + 0.15 * sin(t * 1.3 + kind * 2.0)); c = max(neonAir(c, vAir) - neonAir(vec3(0.0), vAir), 0.0);
  gl_FragColor = vec4(c * 1.05 * neonHere(vec2(vAir.x, -vAir.z)).x, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
export const projections = (
  says: THREE.Texture,
  cuts: readonly number[][],
  shapeOf: (word: number) => number,
): THREE.Mesh => {
  const at: number[] = [],
    cell: number[] = [],
    cut: number[] = [],
    index: number[] = [];
  for (const { x, y, z, wide, turn, kind, word } of look.projections) {
    const n = look.says.findIndex(([w]) => w === word),
      o = at.length / 3,
      ux = (Math.cos(turn) * wide) / 2,
      uy = (Math.sin(turn) * wide) / 2;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      at.push(x + ux * a, z + (wide / 2) * b, -(y + uy * a));
      cell.push(a, b, kind, 1.72 / shapeOf(n));
      cut.push(...cuts[n]);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("cell", new THREE.Float32BufferAttribute(cell, 4));
  g.setAttribute("cut", new THREE.Float32BufferAttribute(cut, 4));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material(says));
  m.renderOrder = 11;
  m.frustumCulled = false;
  return m;
};
