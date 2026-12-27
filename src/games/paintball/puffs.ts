import * as THREE from "three";
import { uni } from "../../core/core";

const COUNT = 96,
  LASTS = 0.55;
export const puffs = (scene: THREE.Scene) => {
  const g = new THREE.BufferGeometry(),
    from = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3),
    goes = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3),
    tone = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3),
    born = new THREE.BufferAttribute(new Float32Array(COUNT * 2).fill(-9), 2),
    high = { value: 1 };
  for (const [name, a] of [
    ["position", from],
    ["goes", goes],
    ["tone", tone],
    ["born", born],
  ] as const)
    g.setAttribute(name, a);
  const cloud = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: uni.uT, uNight: uni.uNight, high },
      vertexShader: `uniform float uT; uniform float high; attribute vec3 goes; attribute vec3 tone; attribute vec2 born; varying vec4 vTone;
void main() { float age = (uT - born.x) / ${LASTS}, slow = 1.0 - exp(-4.0 * age); vec4 seen = viewMatrix * vec4(position + goes * slow, 1.0); gl_Position = projectionMatrix * seen; vTone = vec4(tone, (1.0 - age) * (1.0 - age) * 0.75);
gl_PointSize = age < 0.0 || age > 1.0 ? 0.0 : born.y * (0.35 + slow) * high * projectionMatrix[1][1] / max(0.1, -seen.z); if (age < 0.0 || age > 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform float uNight; varying vec4 vTone; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(vTone.rgb * mix(1.0, 0.3, uNight), vTone.a * (1.0 - r * r)); }`,
    }),
  );
  let next = 0,
    last = -9;
  cloud.frustumCulled = false;
  cloud.renderOrder = 19;
  cloud.visible = false;
  scene.add(cloud);
  return {
    all: [cloud],
    burst: (
      x: number,
      y: number,
      z: number,
      [r, green, b]: readonly [number, number, number],
      many: number,
      wide: number,
    ): void => {
      last = uni.uT.value;
      for (let k = 0; k < many; k += 1) {
        const a = Math.random() * Math.PI * 2,
          out = wide * (0.4 + Math.random());
        from.setXYZ(next, x, z, -y);
        goes.setXYZ(next, Math.cos(a) * out, (Math.random() * 1.1 + 0.1) * wide, Math.sin(a) * out);
        tone.setXYZ(next, r, green, b);
        born.setXY(next, last, wide * (0.5 + Math.random() * 0.6));
        next = (next + 1) % COUNT;
      }
      for (const a of [from, goes, tone, born]) a.needsUpdate = true;
    },
    step: (): void => {
      cloud.visible = uni.uT.value - last < LASTS;
      high.value = (innerHeight * devicePixelRatio) / 2;
    },
    stow: (): void => {
      scene.remove(cloud);
      g.dispose();
      cloud.material.dispose();
    },
  };
};
