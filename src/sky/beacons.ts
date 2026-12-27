import * as THREE from "three";
import { uni } from "../core/core";

const MOST = 48;
export const TURN = "float turnAt(float own) { return uT * 4.2 + own * 2.4; }";
const flare = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uNight: uni.uNight, uT: uni.uT },
    vertexShader: `uniform float uT; uniform float uNight; varying vec2 p; varying float glow; ${TURN}
void main() { p = position.xy * 2.0; vec4 at = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 eye = cameraPosition - at.xyz; float a = turnAt(float(gl_InstanceID)), face = max(0.0, dot(normalize(eye.xz), vec2(cos(a), sin(a)))); glow = 0.12 + pow(face, 5.0) * 1.5; vec4 v = viewMatrix * at; v.xy += position.xy * (0.7 + 1.5 * uNight + 0.012 * length(eye)); v.z += 0.25; gl_Position = projectionMatrix * v; }`,
    fragmentShader:
      "uniform float uNight; varying vec2 p; varying float glow; void main() { float r = max(0.0, 1.0 - length(p)); gl_FragColor = vec4((vec3(1.0, 0.42, 0.04) * r * r + vec3(1.0, 0.8, 0.45) * pow(r, 9.0)) * glow * (0.75 + 0.5 * uNight), 1.0); }",
  });
const sweep = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -12,
    uniforms: { uNight: uni.uNight, uT: uni.uT },
    vertexShader: `uniform float uT; varying vec2 p; varying float a; ${TURN}
void main() { p = position.xz * 2.0; a = turnAt(float(gl_InstanceID)); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader:
      "uniform float uNight; varying vec2 p; varying float a; void main() { float r = length(p), beam = pow(max(0.0, dot(p / max(r, 0.01), vec2(cos(a), sin(a)))), 6.0); gl_FragColor = vec4(vec3(1.0, 0.45, 0.05) * smoothstep(1.0, 0.1, r) * (0.10 + 0.55 * beam) * (0.05 + 0.75 * uNight), 1.0); }",
  });
export const beacons = (scene: THREE.Scene, sweeps = 22) => {
  const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
    const mesh = new THREE.InstancedMesh(g, m, MOST);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const flares = add(new THREE.PlaneGeometry(1, 1), flare(), 13),
    pools = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sweep(), 12),
    at = new THREE.Vector3(),
    own = new THREE.Matrix4(),
    size = new THREE.Vector3(sweeps, 1, sweeps);
  return {
    begin: () => {
      flares.count = pools.count = 0;
    },
    put: (place: THREE.Matrix4, lamps: [number, number, number][], pool = true) => {
      for (const l of lamps)
        if (flares.count < MOST) {
          flares.setMatrixAt(flares.count, own.makeTranslation(at.set(...l).applyMatrix4(place)));
          flares.count += 1;
        }
      if (pool && pools.count < MOST) {
        pools.setMatrixAt(
          pools.count,
          own
            .copy(place)
            .scale(size)
            .setPosition(at.set(0, 0.12, 0).applyMatrix4(place)),
        );
        pools.count += 1;
      }
    },
    end: () => {
      for (const m of [flares, pools]) {
        m.visible = m.count > 0;
        if (m.count) m.instanceMatrix.needsUpdate = true;
      }
    },
  };
};
