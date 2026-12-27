import * as THREE from "three";
import { type Ground, lay } from "../player/disc";

export interface Hit {
  x: number;
  y: number;
  z: number;
  kind: "ground" | "wall" | "roof";
  normal: [number, number, number];
  far: number;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const FINE = 20,
  WIDE = 1.3;
const vertexShader = `varying vec2 p; void main() { p = (uv * 2.0 - 1.0) * ${WIDE.toFixed(2)}; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const fragmentShader = `
varying vec2 p; uniform float frame; uniform float pulse; uniform float fade; uniform float ghost; uniform float marks;
float stroke(float d, float w) { float a = fwidth(d) * 0.8 + 0.001; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
float soft(float d, float w) { return 1.0 - smoothstep(0.0, w, abs(d)); }
float line(vec2 q, vec2 a, vec2 b) { vec2 e = b - a, w = q - a; return length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)); }
void main() {
  float r = length(p), tip = line(vec2(abs(p.x), p.y), vec2(0.0, 0.27), vec2(0.30, -0.05));
  float disc = max(max(stroke(r - 0.80, 0.045), stroke(tip, 0.07)), 0.2 * (1.0 - smoothstep(0.78, 0.80, r))), under = max(soft(r - 0.80, 0.17), soft(tip, 0.17)) * 0.34;
  vec2 b = abs(p) - vec2(0.78, 0.55) + 0.12; float edge = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.12, corner = smoothstep(0.40, 0.46, abs(p.x)) * smoothstep(0.20, 0.26, abs(p.y));
  float box = max(max(stroke(edge, 0.032) * corner, stroke(r, 0.05)), 0.12 * (1.0 - smoothstep(-0.01, 0.0, edge))), underBox = max(soft(edge, 0.14) * corner, soft(r, 0.12)) * 0.34;
  float light = mix(disc, box, frame), dark = mix(under, underBox, frame), wave = pulse < 1.0 ? stroke(r - 0.35 - 0.9 * pulse, 0.03) * (1.0 - pulse) : 0.0;
  if (marks > 0.5) {
    float ring = stroke(r - 0.80, 0.055), core = 1.0 - smoothstep(0.20, 0.20 + fwidth(r), r), rim = max(max(stroke(r - 0.80, 0.11), 1.0 - smoothstep(0.27, 0.27 + fwidth(r), r)), wave), shade = max(soft(r - 0.80, 0.22), 1.0 - smoothstep(0.27, 0.42, r)) * 0.3, tone = max(ring, core), all = max(rim, shade);
    if (all < 0.004) discard;
    gl_FragColor = vec4(mix(vec3(rim / max(all, 0.001)), vec3(1.0, 0.584, 0.0), tone), max(all, tone) * fade * ghost);
    return;
  }
  light = max(light, wave); float a = max(light, dark); if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(light / max(a, light + dark * (1.0 - light))), (light + dark * (1.0 - light)) * fade * ghost);
}`;
/** `marks`: it does not say "go here" but holds the place of a report, in orange. */
export const cursor = (scene: THREE.Scene, camera: THREE.Camera, ground: Ground, marks = false) => {
  const state = { frame: { value: 0 }, pulse: { value: 1 }, fade: { value: 0 } },
    group = new THREE.Group(),
    sheet = new THREE.PlaneGeometry(2, 2, FINE, FINE),
    spots = sheet.attributes.position as THREE.BufferAttribute,
    uv = sheet.attributes.uv;
  spots.setUsage(THREE.DynamicDrawUsage);
  for (const [ghost, depthTest] of [
    [0.3, false],
    [1, true],
  ] as const) {
    const m = new THREE.Mesh(
      sheet,
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -12,
        uniforms: { ...state, ghost: { value: ghost }, marks: { value: Number(marks) } },
      }),
    );
    m.renderOrder = 6 + ghost;
    m.frustumCulled = false;
    group.add(m);
  }
  group.visible = false;
  scene.add(group);
  const goal = new THREE.Vector3(),
    at = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    out = new THREE.Vector3(0, 1, 0),
    way = new THREE.Vector3(),
    side = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    spot = new THREE.Vector3(),
    flat = new Float32Array(spots.count * 3);
  let size = 1,
    fresh = true;
  return {
    own: group,
    press: () => {
      if (!calm.matches) state.pulse.value = 0;
    },
    show: (dt: number, target: Hit | null, strength = 1) => {
      state.pulse.value = Math.min(1, state.pulse.value + dt * 2.4);
      state.fade.value += ((target ? strength : 0) - state.fade.value) * Math.min(1, dt * 14);
      group.visible = state.fade.value > 0.01;
      if (!target) {
        fresh ||= !group.visible;
        return;
      }
      const wall = target.kind === "wall",
        quick = fresh ? 1 : 1 - Math.exp(-dt * 30);
      goal.set(target.x, target.z, -target.y);
      const far = eye.copy(camera.position).sub(goal).length();
      eye.divideScalar(far);
      at.lerp(goal, at.distanceTo(goal) < far * 0.6 ? quick : 1);
      aim.set(...target.normal);
      if (aim.dot(out) < 0.2) out.copy(aim);
      else out.lerp(aim, quick).normalize();
      size +=
        (THREE.MathUtils.clamp(far * (wall ? 0.08 : 0.07) * (marks ? 0.45 : 1), marks ? 0.2 : 0.45, 16) - size) * quick;
      if (wall) way.set(0, 1, 0);
      else way.copy(eye).negate();
      way.addScaledVector(out, -way.dot(out)).normalize();
      side.crossVectors(way, out).normalize();
      const off = 0.03 + far * 0.0012,
        laid = target.kind === "ground";
      for (let k = 0; k < spots.count; k += 1) {
        spot
          .copy(at)
          .addScaledVector(side, (uv.getX(k) * 2 - 1) * WIDE * size)
          .addScaledVector(way, (uv.getY(k) * 2 - 1) * WIDE * size);
        flat.set([spot.x, -spot.z, spot.y], k * 3);
      }
      const bent = laid ? lay(ground, flat, FINE + 1, WIDE * size) : null;
      for (let k = 0; k < spots.count; k += 1)
        spots.setXYZ(
          k,
          flat[k * 3] + out.x * off,
          flat[k * 3 + 2] + out.y * off + (bent?.[k] ?? 0),
          -flat[k * 3 + 1] + out.z * off,
        );
      spots.needsUpdate = true;
      state.frame.value += ((wall ? 1 : 0) - state.frame.value) * (fresh ? 1 : Math.min(1, dt * 18));
      fresh = false;
    },
  };
};
