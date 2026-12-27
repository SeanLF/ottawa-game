import * as THREE from "three";
import { patch, uni } from "../core/core";
import type { Kind } from "./shapes";

/** Farther than this a thing is drawn nearer and smaller by the same share: it covers the same dots, and stays inside the camera's reach. */
const REACH = 24000;
export const pulled = `vec3 pulled(vec3 seen) { return seen * min(1.0, ${REACH.toFixed(1)} / length(seen)); }
float hazed(vec3 at) { vec3 to = at - cameraPosition; float far = length(to); return far * (1.0 - 0.82 * smoothstep(0.015, 0.22, to.y / far)); }`;
const vec = (...v: number[]): string => `vec${v.length}(${v.map((x) => x.toFixed(3)).join(", ")})`;
const rgb = (hex: string): string => vec(...new THREE.Color(hex).toArray());
/** Draws what flies far away inside the camera's reach, and with less haze the higher it is. */
export const aloft = <M extends THREE.Material>(m: M): M => {
  const first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.fragmentShader = `#define FOG_OWN\n${s.fragmentShader}`;
    s.vertexShader = `#define FOG_OWN\n${s.vertexShader}`
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nmvPosition.xyz = pulled(mvPosition.xyz); gl_Position = projectionMatrix * mvPosition;",
      )
      .replace(
        "#include <fog_vertex>",
        "#ifdef USE_FOG\nvFogDepth = hazed((modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz);\n#endif",
      );
  };
  return m;
};
/** White hulls with a painted tail, or the picture a downloaded plane came with. `coat` is the paint, its fourth number says whether the wheels are out (1) and the engines run (2), and then, four times over, which parts have dents, see `PARTS` in taxi.ts. */
export const paint = (
  { row, pitch, nose, tail, long, span, skin, fin = 100, heli }: Kind,
  name: string,
): THREE.MeshStandardMaterial => {
  const m = patch(
    new THREE.MeshStandardMaterial({ map: skin ?? null, roughness: 0.38, metalness: 0.05, side: THREE.DoubleSide }),
    `plane-${name}`,
    `
attribute float part; attribute vec2 hub; attribute vec4 coat;${skin ? " attribute vec3 tint; varying vec3 vTint;" : ""} varying vec3 vIn; varying float vPart; varying vec3 vCoat; varying float vDent; ${pulled}`,
    `
float state = coat.w, wheels = mod(state, 2.0), runs = step(1.5, mod(state, 4.0)), marks = floor(state / 4.0); vIn = position; vPart = part; vCoat = coat.rgb; vDent = 0.0;${skin ? " vTint = tint;" : ""}
if (marks > 0.5) {
  vec4 has = mod(floor(marks / vec4(1.0, 2.0, 4.0, 8.0)), 2.0); float half1 = ${(long / 2).toFixed(1)}, side1 = ${(span / 2).toFixed(1)}, lump = sin(position.x * 2.3 + position.z * 1.7) * cos(position.y * 2.9 + position.z * 1.1);
  float ends = has.x * smoothstep(half1 - 5.0, half1, position.x) + has.w * smoothstep(half1 - 5.0, half1, -position.x), tips = has.y * smoothstep(side1 - 6.0, side1, -position.z) + has.z * smoothstep(side1 - 6.0, side1, position.z);
  transformed -= normal * ends * (0.24 + 0.2 * lump); transformed.x -= sign(position.x) * ends * 0.35; transformed += vec3(-0.7, 0.45, 0.0) * tips * tips; vDent = max(ends, tips);
}
if (part > 2.5 && part < 3.5) { float a = uT * 31.0 * runs, c = cos(a), s = sin(a); vec2 q = position.yz - hub; transformed.yz = hub + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
${
  heli
    ? `float spin1 = uT * 37.0 * runs, c1 = cos(spin1), s1 = sin(spin1);
if (part > 6.5 && part < 7.5) { vec2 q1 = position.xz - hub; transformed.xz = hub + vec2(q1.x * c1 - q1.y * s1, q1.x * s1 + q1.y * c1); }
if (part > 7.5 && part < 8.5) { vec2 q2 = position.xy - hub; float c2 = cos(spin1 * 2.3), s2 = sin(spin1 * 2.3); transformed.xy = hub + vec2(q2.x * c2 - q2.y * s2, q2.x * s2 + q2.y * c2); }
`
    : ""
}if (part > 3.5 && part < 4.5 && wheels < 0.5) transformed = vec3(0.0, ${row[0].toFixed(2)}, 0.0);`,
    `varying vec3 vIn; varying float vPart; varying vec3 vCoat; varying float vDent; float lit1 = 0.0;${skin ? " varying vec3 vTint;" : ""}`,
    {
      color_fragment: `float w = max(fwidth(vIn.x), 0.0001), hull = ${skin ? "0.0" : "1.0 - step(0.5, vPart)"}; vec3 white = vec3(0.86, 0.87, 0.86), dark = vec3(0.035, 0.045, 0.06);
vec3 c = vPart < 0.5 ? white : vPart < 1.5 ? vCoat : vPart < 2.5 ? vec3(0.16, 0.17, 0.18) : vPart < 3.5 ? vec3(0.10) : vPart < 4.5 ? vec3(0.07) : vPart < 5.5 ? vec3(0.68, 0.70, 0.72) : vec3(0.70, 0.06, 0.07);${
        skin
          ? ` float shade = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); c = diffuseColor.rgb * vTint; c = mix(c, vCoat * (0.2 + shade), smoothstep(-w, w, vIn.y - ${fin.toFixed(2)}) * step(vIn.x, ${tail.toFixed(2)}));
lit1 = (1.0 - smoothstep(0.03, 0.12, shade)) * step(abs(vIn.y - ${row[0].toFixed(2)}), ${row[1].toFixed(2)}) * step(${row[2].toFixed(2)}, vIn.x) * step(vIn.x, ${row[3].toFixed(2)}) * (1.0 - step(0.5, vPart));${heli ? ` vec3 own1 = ${rgb(heli.coat)}; if (vPart > 0.5 && vPart < 1.5) { c = mix(own1, vec3(0.86), vTint.r); lit1 = 0.0; } else if (vPart > 4.5 && vPart < 5.5) { c = ${rgb(heli.hull)}; lit1 = 0.0; } else if (vPart > 8.5) { c = mix(vec3(0.9), own1, smoothstep(0.25, 0.75, shade)); lit1 = 0.0; }` : ""}`
          : ""
      }
if (hull > 0.5) {
  float sweep = vIn.x - ${tail.toFixed(2)} + (vIn.y - ${row[0].toFixed(2)}) * 0.9, line = smoothstep(${(row[1] * 0.7).toFixed(3)}, 0.0, abs(vIn.y - ${(row[0] - row[1] * 3.1).toFixed(3)}));
  c = mix(c, vCoat, max(1.0 - smoothstep(-w, w, sweep), line * 0.9)); c = mix(c, vec3(0.55, 0.57, 0.60), smoothstep(0.0, 0.3, ${(row[0] - row[1] * 7).toFixed(3)} - vIn.y));
  float along = abs(fract(vIn.x / ${pitch.toFixed(3)}) - 0.5) * 2.0, share = mix(1.0 - smoothstep(0.42 - w, 0.58 + w, along), 0.5, smoothstep(0.25, 0.7, w)), pane = share * (1.0 - smoothstep(${(row[1] * 0.8).toFixed(3)}, ${(row[1] * 1.2).toFixed(3)}, abs(vIn.y - ${row[0].toFixed(2)}))) * step(${row[2].toFixed(2)}, vIn.x) * step(vIn.x, ${row[3].toFixed(2)});
  float glass = smoothstep(${nose[0].toFixed(2)} - w, ${nose[0].toFixed(2)} + w, vIn.x) * smoothstep(${(nose[1] - row[1] * 1.2).toFixed(2)}, ${(nose[1] - row[1]).toFixed(2)}, vIn.y) * (1.0 - smoothstep(${(nose[1] + row[1] * 1.6).toFixed(2)}, ${(nose[1] + row[1] * 1.9).toFixed(2)}, vIn.y));
  c = mix(c, dark, max(pane, glass)); lit1 = pane;
}
if (vDent > 0.02) { float scrape = 0.5 + 0.5 * sin(vIn.x * 1.3 + sin(vIn.z * 0.9) * 1.6) * sin(vIn.z * 1.1 + vIn.y * 1.7); c = mix(c, vec3(0.20, 0.20, 0.21), smoothstep(0.35, 0.9, vDent * (0.45 + 0.75 * scrape)) * 0.8); }
diffuseColor.rgb = c;`,
      emissivemap_fragment: "totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * lit1 * uNight * 0.9;",
    },
  );
  return aloft(m);
};
/** What a canopy is made of. */
export const clear = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: 0x8fa6b4,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
/** Red on the left, green on the right, white behind, a red beat on top, and the two landing lights that shine ahead. `who`: kind, wheels out, lights on, its own beat. */
export const LAMPS = 6;
export const lamps = (all: readonly Kind[]): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uNight: uni.uNight, uT: uni.uT },
    vertexShader: `uniform float uT; uniform float uNight; attribute float lamp; attribute vec4 who; varying vec2 p; varying vec3 glow; ${pulled}
const vec3 AT[${all.length * LAMPS}] = vec3[](${all.flatMap((k) => k.lamps.map((l) => vec(...l))).join(", ")});
void main() {
  p = position.xy * 2.0; int k = int(lamp + 0.5); vec4 at = modelMatrix * instanceMatrix * vec4(AT[int(who.x + 0.5) * ${LAMPS} + k], 1.0); vec3 eye = cameraPosition - at.xyz; float far = length(eye), beat = fract(uT * 0.85 + who.w), wide = 0.5, much = 0.0;
  vec3 ahead = normalize((instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz); float face = dot(ahead, eye / max(far, 0.1));
  if (k < 2) { float flash = step(beat, 0.045); glow = mix(k == 0 ? vec3(1.0, 0.06, 0.03) : vec3(0.05, 1.0, 0.28), vec3(1.0), flash); much = (0.5 + 1.6 * flash) * step(-0.35, face) * mix(0.12, 1.0, uNight) + flash * 0.35; wide = 0.7 + flash; }
  else if (k == 2) { glow = vec3(1.0, 0.96, 0.9); much = 0.6 * step(face, 0.3) * mix(0.05, 1.0, uNight); }
  else if (k == 3) { glow = vec3(1.0, 0.05, 0.02); much = 1.7 * smoothstep(0.86, 0.90, beat) * (1.0 - smoothstep(0.94, 0.99, beat)) * mix(0.3, 1.0, uNight); wide = 1.1; }
  else { glow = vec3(1.0, 0.97, 0.88); much = who.y * (pow(max(face, 0.0), 14.0) + 0.45 * smoothstep(0.1, 0.8, face)) * mix(1.3, 2.4, uNight); wide = 1.3 + 1.5 * uNight; }
  much *= who.z * exp(-far / 45000.0); vec4 v = viewMatrix * at; float size = wide + far * mix(0.003, 0.0075, uNight) * min(1.0, 0.45 + 0.4 * much); v.xyz = pulled(v.xyz) * (0.98 - 0.4 / far); v.xy += position.xy * size * min(1.0, ${REACH.toFixed(1)} / far); glow *= much;
  gl_Position = much < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`,
    fragmentShader:
      "varying vec2 p; varying vec3 glow; void main() { float r = max(0.0, 1.0 - length(p)); gl_FragColor = vec4(glow * (r * r * 0.5 + pow(r, 5.0) * 1.6), 1.0); }",
  });
/** The white line behind a plane that flies high enough for its breath to freeze: `tip` is its place and the length of the line, `back` the way it came. */
export const trail = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uNight: uni.uNight },
    vertexShader: `attribute vec4 tip; attribute vec3 back; varying vec2 q; varying float seed; varying float thin; ${pulled}
void main() {
  float s = position.x, wide = mix(26.0, 210.0, sqrt(s)); q = vec2(s, position.y * 2.0); seed = tip.w; vec3 at = tip.xyz + back * (30.0 + s * tip.w), to = cameraPosition - at, side = normalize(cross(back, to));
  thin = smoothstep(0.02, 0.16, -to.y / length(to)); gl_Position = projectionMatrix * vec4(pulled((viewMatrix * vec4(at + side * position.y * wide, 1.0)).xyz), 1.0);
}`,
    fragmentShader: `uniform float uNight; varying vec2 q; varying float seed; varying float thin;
float h(float n) { return fract(sin(n * 12.9898) * 43758.5453); } float n1(float x) { float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
void main() { float s = q.x * seed / 90.0, puff = 0.6 + 0.4 * n1(s) * n1(s * 2.7 + 9.0) * 2.0, twin = mix(smoothstep(0.55, 0.15, abs(abs(q.y) - 0.42)), 1.0 - smoothstep(0.1, 1.0, abs(q.y)), smoothstep(0.0, 0.12, q.x)), a = twin * puff * pow(1.0 - q.x, 0.8) * thin; gl_FragColor = vec4(vec3(mix(0.97, 0.16, uNight)), a * mix(0.75, 0.22, uNight));
#include <colorspace_fragment>
}`,
  });
/** The soft dark under a plane that stands or rolls. */
export const under = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    uniforms: { uNight: uni.uNight },
    vertexShader:
      "varying vec2 p; void main() { p = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader:
      "uniform float uNight; varying vec2 p; void main() { float hull = (1.0 - smoothstep(0.03, 0.17, abs(p.y))) * (1.0 - smoothstep(0.82, 1.0, abs(p.x))), wing = (1.0 - smoothstep(0.04, 0.26, abs(p.x - 0.05 + abs(p.y) * 0.42))) * (1.0 - smoothstep(0.8, 1.0, abs(p.y))), rear = (1.0 - smoothstep(0.02, 0.14, abs(p.x + 0.88))) * (1.0 - smoothstep(0.2, 0.4, abs(p.y))); gl_FragColor = vec4(0.02, 0.03, 0.04, max(hull, max(wing, rear)) * mix(0.42, 0.2, uNight)); }",
  });
