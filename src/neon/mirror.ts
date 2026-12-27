import * as THREE from "three";
import { uni } from "../core/core";
import { AIR, neonField, neonWaveUniforms, pond, pondAt } from "./shader";
import { PANES } from "./skyline";
import type { Lamp } from "./tubes";

/** One pixel of the reflection for so many of the picture, each way; how far the walls that stand in it reach. */
const COARSE = 4,
  NEAR = 330,
  NONE = new THREE.Color(0.004, 0.012, 0.014);
const uniforms = { uT: uni.uT, ...neonWaveUniforms };
const noise =
  "float snowH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(snowH(i), snowH(i + vec2(1, 0)), f.x), mix(snowH(i + vec2(0, 1)), snowH(i + vec2(1, 1)), f.x), f.y); }";
/** Today's houses as bare walls: in the reflection they hide what stands behind them, and show their lit windows and shop fronts. */
const walls = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader:
    "attribute vec3 wall; varying vec3 vWall; varying vec3 vAir; void main() { vWall = wall; vAir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform float uT; ${neonField} varying vec3 vWall; varying vec3 vAir; ${noise} ${AIR} ${PANES}
void main() { float strength = neonHere(vec2(vAir.x, -vAir.z)).x; if (strength <= 0.004) discard; vec3 c = neonPanes(vWall.xy, vWall.z, 0.0, 0.5); if (vWall.y < 4.0) { vec2 q = vec2(vWall.x / 4.2, vWall.y / 4.0); c = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.72, 0.42), snowH(floor(q.xx) + vWall.z)) * step(snowH(floor(q.xx) * 1.7 + vWall.z), 0.55) * step(0.12, fract(q.x)) * step(0.12, q.y) * step(q.y, 0.8) * 0.8; } gl_FragColor = vec4((c + vec3(0.003, 0.006, 0.007)) * strength, 1.0); }`,
});
/** Lamps and signs as round lights: what draws the long streaks. */
const lights = new THREE.ShaderMaterial({
  uniforms: { ...neonWaveUniforms, uHigh: { value: 300 } },
  vertexShader:
    "attribute vec4 shine; uniform float uHigh; varying vec3 vShine; varying vec2 vAt; void main() { vAt = vec2(position.x, -position.z); vShine = shine.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); float size = uHigh * shine.a / gl_Position.w; gl_PointSize = clamp(size, 1.6, 40.0); vShine *= min(1.0, size * size / 2.56); }",
  fragmentShader: `${neonField} varying vec3 vShine; varying vec2 vAt; void main() { vec2 q = gl_PointCoord - 0.5; float strength = neonHere(vAt).x; if (dot(q, q) > 0.25 || strength <= 0.004) discard; gl_FragColor = vec4(vShine * strength, 1.0); }`,
});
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
export const lightsOf = (lamps: readonly Lamp[], colours: readonly THREE.Color[]): THREE.Points => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      lamps.flatMap(({ x, y, z }) => [x, z, -y]),
      3,
    ),
  );
  g.setAttribute(
    "shine",
    new THREE.Float32BufferAttribute(
      lamps.flatMap(({ hue, much }) => {
        const c = colours[hue % colours.length];
        return [c.r * 5, c.g * 5, c.b * 5, 0.5 + 0.6 * much];
      }),
      4,
    ),
  );
  return new THREE.Points(g, lights);
};
/** What a wet street shows: the light things of the city once more, upside down under the ground at his feet, drawn small and without the rest of the city. */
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
      lights.uniforms.uHigh.value = h / 2 / Math.tan((eye.fov * Math.PI) / 360);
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
