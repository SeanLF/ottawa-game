import * as THREE from "three";
import { sunWay } from "../core/core";
import { quality, spare, tablet } from "../detail/settings";
import { type Light, strip } from "./light";

const uniforms = {
  sun: { value: sunWay },
  top: { value: new THREE.Color() },
  haze: { value: new THREE.Color() },
  tint: { value: new THREE.Color() },
  night: { value: 0 },
  cover: { value: 0 },
  uT: { value: 0 },
  plain: { value: 0 },
};
const paint = `varying vec3 d; uniform vec3 sun; uniform vec3 top; uniform vec3 haze; uniform vec3 tint; uniform float night; uniform float uT; uniform float plain; uniform float cover;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 v = normalize(d); float up = max(v.y, 0.0), s = max(dot(v, sun), 0.0), day = 1.0 - night; vec3 c = mix(haze, top, pow(up, 0.55));
  c += tint * day * (1.0 - cover) * (pow(s, 24.0) * 0.18 + pow(s, 5.0) * 0.16 * (1.0 - smoothstep(0.05, 0.5, sun.y)) * (1.0 - up));
  vec2 q = v.xz / (v.y + 0.12) * 1.6 + uT * 0.0012; float f = n(q) * 0.5 + n(q * 2.2) * 0.28 + n(q * 4.7) * 0.15 + n(q * 9.0) * 0.07, cloud = smoothstep(mix(0.52, -0.1, cover), mix(0.82, 0.5, cover), f) * smoothstep(0.02, mix(0.25, 0.06, cover), v.y) * mix(0.75, 0.94, cover);
  if (night > 0.02) { vec3 a = abs(v); vec2 g = (a.y > a.x && a.y > a.z ? v.xz / a.y : a.x > a.z ? v.yz / a.x : v.xy / a.z) * 140.0, id = floor(g); float one = h(id + 0.7), spark = step(0.986, one) * smoothstep(0.32, 0.0, length(fract(g) - 0.5)) * (0.35 + 5.0 * pow(fract(one * 91.7), 6.0)); c += vec3(0.85, 0.9, 1.0) * spark * night * night * smoothstep(0.0, 0.35, v.y) * (1.0 - cloud) * 0.8; }
  vec3 fair = vec3(1.0, 0.98, 0.95) * mix(vec3(1.0), tint * 1.15 + 0.1, 1.0 - smoothstep(0.1, 0.45, sun.y)), dull = mix(vec3(0.40, 0.44, 0.50), vec3(0.66, 0.70, 0.75), clamp(f * 1.5 - 0.25, 0.0, 1.0)) * mix(0.55, 1.0, smoothstep(-0.02, 0.35, sun.y));
  c = mix(c, mix(mix(fair, dull, cover), haze * 0.75 + 0.012, night), cloud);
  c += mix(tint * pow(s, 900.0) * 6.0 * (1.0 - cover), vec3(0.92, 0.94, 0.9) * smoothstep(0.99965, 0.99975, s) * (0.75 + 0.3 * n(v.xy * 90.0)) + vec3(0.10, 0.12, 0.17) * pow(s, 90.0), step(0.5, night));
  if (plain > 0.5) c = d.y < 0.0 ? mix(vec3(0.42, 0.38, 0.31), haze * 0.5, night) : mix(vec3(dot(c, vec3(0.33))), c, 0.55);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
/** The shadow map as three would make it, but with half the depth bits and a colour side of one byte a dot, which nobody reads. The steps of the depth are 8 mm at 519 m, the bias is 20 cm. */
const shades = (side: number): THREE.WebGLRenderTarget => {
  const map = new THREE.WebGLRenderTarget(side, side, {
    format: THREE.RedFormat,
    depthTexture: new THREE.DepthTexture(side, side, THREE.UnsignedShortType),
  });
  return (
    Object.assign(map.depthTexture as THREE.DepthTexture, {
      name: "shadowMap",
      format: THREE.DepthFormat,
      compareFunction: THREE.LessEqualCompare,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    }),
    map
  );
};
export const sky = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
  renderer.domElement.style.background = "#000";
  const make = (plain: number) =>
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      fog: false,
      uniforms: { ...uniforms, plain: { value: plain } },
      vertexShader: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: paint,
    });
  const ball = new THREE.SphereGeometry(10, 32, 20),
    dome = new THREE.Mesh(ball, make(0)),
    room = new THREE.Scene(),
    maker = new THREE.PMREMGenerator(renderer),
    sun = new THREE.DirectionalLight(0xffffff, 3.4),
    fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25),
    fog = new THREE.Fog(0xffffff, 260, 1050);
  dome.frustumCulled = false;
  dome.renderOrder = 9;
  room.add(new THREE.Mesh(ball, make(1)));
  scene.fog = fog;
  sun.castShadow = true;
  const { shadows: levelShadows } = quality(),
    shadowSize = spare ? Math.min(levelShadows, tablet.shadows) : levelShadows;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 520 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.12;
  sun.shadow.camera.updateProjectionMatrix();
  const shadows = shades(sun.shadow.mapSize.x);
  sun.shadow.map = shadows;
  renderer.initRenderTarget(shadows);
  scene.add(dome, sun, sun.target, fill);
  let mirror: THREE.WebGLRenderTarget | null = null;
  const reflect = () => {
    const old = mirror;
    mirror = maker.fromScene(room, 0, 0.1, 100);
    scene.environment = mirror.texture;
    old?.dispose();
  };
  const apply = (l: Light, milky: number, cloud: number) => {
    uniforms.cover.value = cloud;
    sunWay.set(...l.way);
    uniforms.top.value.setRGB(...l.top);
    uniforms.haze.value.setRGB(...l.haze);
    uniforms.tint.value.setRGB(...l.sun);
    uniforms.night.value = l.night;
    fog.color.setRGB(...l.haze);
    fog.near = 260 - 150 * milky;
    fog.far = 1050 - 330 * milky;
    sun.color.setRGB(...l.sun);
    sun.intensity = l.power;
    fill.color.setRGB(...l.sky);
    fill.groundColor.setRGB(...l.ground);
    fill.intensity = l.fill;
    scene.environmentIntensity = l.mirror;
    renderer.toneMappingExposure = l.exposure;
    document.documentElement.style.setProperty("--strip", strip(l));
  };
  return {
    sun,
    apply,
    reflect,
    tick: (t: number) => {
      uniforms.uT.value = t;
    },
  };
};
