import * as THREE from "three";
import { uni } from "../core/core";

const MOST = 320,
  FALL = 5.2;
/** Snow thrown up by an edge or by paws: soft grains that fly, fall and fade. */
export const dust = (scene: THREE.Scene, colour = 0xf4f7fb, big = 1) => {
  const at = new Float32Array(MOST * 3),
    way = new Float32Array(MOST * 3),
    born = new Float32Array(MOST * 2).fill(-99),
    g = new THREE.BufferGeometry(),
    sets = (
      [
        ["position", at, 3],
        ["way", way, 3],
        ["born", born, 2],
      ] as const
    ).map(([name, data, size]) => {
      const a = new THREE.BufferAttribute(data, size).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
  const look = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uT: uni.uT,
        uNight: uni.uNight,
        tone: { value: new THREE.Color(colour) },
        fall: { value: FALL / big },
        big: { value: big },
      },
      vertexShader:
        "attribute vec3 way; attribute vec2 born; uniform float uT, fall, big; varying float vLeft; void main() { float t = uT - born.x, k = t / max(born.y, 0.01); vLeft = t < 0.0 || k > 1.0 ? 0.0 : 1.0 - k; vec3 p = position + way * t * (1.0 - 0.3 * k); p.y = max(position.y, p.y - fall * 0.5 * t * t); vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = vLeft > 0.0 ? (0.07 + 0.3 * k) * big * projectionMatrix[1][1] * 500.0 / max(0.4, -v.z) : 0.0; }",
      fragmentShader:
        "uniform vec3 tone; uniform float uNight; varying float vLeft; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tone * mix(1.0, 0.22, uNight), smoothstep(1.0, 0.1, d) * vLeft * 0.62); }",
    }),
    cloud = new THREE.Points(g, look);
  let next = 0,
    last = -99;
  cloud.name = "dust";
  cloud.frustumCulled = false;
  cloud.visible = false;
  scene.add(cloud);
  return {
    /** One grain from a place (x east, y north, z up) with its own speed and life in seconds. */
    throw: (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void => {
      at.set([x, z, -y], next * 3);
      way.set([vx, vz, -vy], next * 3);
      born.set([uni.uT.value, life], next * 2);
      next = (next + 1) % MOST;
      last = Math.max(last, uni.uT.value + life);
      for (const a of sets) a.needsUpdate = true;
    },
    step: (): void => {
      cloud.visible = uni.uT.value < last;
    },
  };
};
