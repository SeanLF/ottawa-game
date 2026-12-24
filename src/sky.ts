// @ts-nocheck
import * as THREE from "three";
import { haze, sunWay } from "./core";

export const sky = (renderer, scene) => {
renderer.domElement.style.background = "#000";
scene.fog = new THREE.Fog(haze, 260, 1050);
const skyMaterial = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, fog: false, uniforms: { sun: { value: sunWay }, haze: { value: haze } },
  vertexShader: "varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
  fragmentShader: `varying vec3 d; uniform vec3 sun; uniform vec3 haze;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec3 v = normalize(d); float up = max(v.y, 0.0); vec3 c = mix(haze, vec3(0.20, 0.42, 0.72), pow(up, 0.55));
  float s = max(dot(v, sun), 0.0); c += vec3(1.0, 0.82, 0.55) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.18);
  vec2 q = v.xz / (v.y + 0.12) * 1.6; float f = n(q) * 0.5 + n(q * 2.2) * 0.28 + n(q * 4.7) * 0.15 + n(q * 9.0) * 0.07; c = mix(c, vec3(1.0, 0.98, 0.95), smoothstep(0.52, 0.82, f) * smoothstep(0.02, 0.25, v.y) * 0.75);
  gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
}`.replace("gl_FragColor = vec4(c, 1.0); #include", "gl_FragColor = vec4(c, 1.0);\n#include") });
const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), skyMaterial);
dome.frustumCulled = false;
dome.renderOrder = 9;
const skyScene = new THREE.Scene();
skyScene.add(dome.clone());
skyScene.children[0].material = skyMaterial.clone();
skyScene.children[0].material.fragmentShader = skyMaterial.fragmentShader.replace("gl_FragColor = vec4(c, 1.0);", "c = d.y < 0.0 ? vec3(0.42, 0.38, 0.31) : mix(vec3(dot(c, vec3(0.33))), c, 0.55); gl_FragColor = vec4(c, 1.0);");
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(skyScene, 0, 0.1, 100).texture;
scene.environmentIntensity = 0.42;
scene.add(dome);
const sun = new THREE.DirectionalLight(0xffdfb5, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 520 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.12;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xf3efe6, 0x9a8866, 1.25));
  return { sun };
};
