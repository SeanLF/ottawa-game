import * as THREE from "three";
import { onChip, uni } from "../core/core";
import { clouds } from "../traffic/plume";
import { pulled } from "../planes/look";
import { roar } from "./roar";
import { FADES, LASTS, placeOf, PLANES } from "./snowbirds";
import { livery, TAIL, tutor } from "./tutor";
import type { Spot } from "./shows";
import { whole } from "./whole";

/** One puff every so many seconds, and the show laid down every so many. */
const PUFF = 0.025,
  STEP = 0.2,
  MANY = Math.round(FADES / PUFF),
  WIDE = Math.ceil(LASTS / STEP) + 1,
  /** From here on a plane is drawn a little larger, for a dot in the sky catches the eye better than on a screen. */ NEAR = 300,
  MOST = 1.9;
/** Where every tail was, for the smoke: the shader reads it, so that nothing is sent while they fly. One plane at a time, or the page would stop for a moment. */
const tails = async (): Promise<THREE.DataTexture> => {
  const data = new Float32Array(WIDE * PLANES * 4);
  for (let p = 0; p < PLANES; p += 1) {
    await new Promise((next) => {
      setTimeout(next);
    });
    for (let k = 0; k < WIDE; k += 1) {
      const { at, ahead, smoke } = placeOf(p, k * STEP);
      at.addScaledVector(ahead, -TAIL);
      data.set([at.x, at.z, -at.y, smoke ? 1 : 0], (p * WIDE + k) * 4);
    }
  }
  return Object.assign(new THREE.DataTexture(data, WIDE, PLANES, THREE.RGBAFormat, THREE.FloatType), {
    needsUpdate: true,
  });
};
/** Puffs that stay where the plane was, grow and thin out. The older the smoke, the fewer and the wider they are. */
const trails = (where: THREE.DataTexture): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position);
  g.instanceCount = MANY * PLANES;
  return Object.assign(
    new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uShow: { value: 0 }, uTails: { value: where }, uCloud: { value: clouds() }, uNight: uni.uNight },
        vertexShader: `uniform float uShow; uniform highp sampler2D uTails; varying vec2 vAt; varying vec2 vIn; varying float vThin; ${pulled}
float own(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  int plane = gl_InstanceID / ${MANY}; float k = floor(uShow / ${PUFF.toFixed(3)}) - float(gl_InstanceID % ${MANY}), born = k * ${PUFF.toFixed(3)}, age = uShow - born, at1 = born / ${STEP.toFixed(2)};
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (born < 0.0 || at1 > ${(WIDE - 1).toFixed(1)}) return;
  int near1 = int(at1); vec4 a = texelFetch(uTails, ivec2(near1, plane), 0), b = texelFetch(uTails, ivec2(min(near1 + 1, ${WIDE - 1}), plane), 0); if (a.w < 0.5) return;
  float second = mod(k, 2.0), fourth = mod(k, 4.0), left = (second > 0.5 ? 1.0 - smoothstep(4.0, 7.0, age) : 1.0) * (fourth > 1.5 ? 1.0 - smoothstep(14.0, 20.0, age) : 1.0), fades = pow(max(0.0, 1.0 - age / ${FADES.toFixed(1)}), 1.4);
  vThin = left * fades * smoothstep(0.0, 0.05, age); if (vThin < 0.01) return;
  float seed = k + float(plane) * 531.0, r1 = own(seed), r2 = own(seed + 17.0), r3 = own(seed + 41.0), wide = (3.6 + 3.0 * sqrt(age)) * (0.8 + 0.5 * r3), turn = r1 * 6.283;
  vec3 at = mix(a.xyz, b.xyz, fract(at1)) + (vec3(r1, r2, r3) - 0.5) * 1.5 * sqrt(age) + vec3(1.6, 0.0, -0.5) * age; vec4 seen = viewMatrix * vec4(at, 1.0); vec2 q = position.xy * wide;
  vIn = position.xy * 2.0; seen.xyz = pulled(seen.xyz + vec3(q, 0.0)); vec2 lies = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
  vAt = (vec2(step(0.5, r2), step(0.5, r3)) + 0.5 + lies) * 0.5; gl_Position = projectionMatrix * seen;
}`,
        fragmentShader: `uniform sampler2D uCloud; uniform float uNight; varying vec2 vAt; varying vec2 vIn; varying float vThin;
void main() { float c = texture2D(uCloud, vAt).r, a = c * vThin * (1.0 - smoothstep(0.72, 1.0, length(vIn))); if (a < 0.004) discard; gl_FragColor = vec4(mix(vec3(0.74, 0.77, 0.82), vec3(1.0), smoothstep(-0.8, 0.6, vIn.y + (c - 0.5) * 0.6)) * mix(1.0, 0.2, uNight), a);
#include <colorspace_fragment>
}`,
      }),
    ),
    { frustumCulled: false, renderOrder: 9.6, visible: false, name: "snowbirds smoke" },
  );
};
/** The nine planes with their smoke and their sound; `null` puts them away. */
export const flock = async (scene: THREE.Object3D) => {
  const planes = Object.assign(new THREE.InstancedMesh(tutor(), livery(), PLANES), {
      frustumCulled: false,
      renderOrder: 6.5,
      visible: false,
      name: "snowbirds",
    }),
    smoke = trails(await tails()),
    sound = roar(),
    axes = new THREE.Matrix4(),
    x = new THREE.Vector3(),
    y = new THREE.Vector3(),
    z = new THREE.Vector3(),
    size = new THREE.Vector3(),
    eye = uni.uMe.value;
  planes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  await onChip()?.compileAsync(new THREE.Group().add(planes, smoke), new THREE.PerspectiveCamera(), whole(scene));
  scene.add(planes, smoke);
  return (t: number | null): Spot | null => {
    planes.visible = t !== null && t < LASTS;
    smoke.visible = t !== null;
    sound(t);
    if (t === null) return null;
    smoke.material.uniforms.uShow.value = t;
    for (let p = 0; planes.visible && p < PLANES; p += 1) {
      const { at, ahead, up } = placeOf(p, t),
        big = Math.min(MOST, Math.max(1, at.distanceTo(eye) / NEAR) ** 0.6);
      x.set(ahead.x, ahead.z, -ahead.y);
      y.set(up.x, up.z, -up.y);
      z.crossVectors(x, y);
      planes.setMatrixAt(p, axes.makeBasis(x, y, z).scale(size.setScalar(big)).setPosition(at.x, at.z, -at.y));
    }
    planes.instanceMatrix.needsUpdate = true;
    if (t >= LASTS) return null;
    const {
      at: { x: east, y: north },
    } = placeOf(0, t);
    return { x: east, y: north };
  };
};
