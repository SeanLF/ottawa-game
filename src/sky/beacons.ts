import * as THREE from "three";
import { cameraPosition, dot, float, instanceIndex, normalize, vec2 } from "three/tsl";
import { uni } from "../core/core";
import { billboard, flock } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

const MOST = 48;
export const TURN = "float turnAt(float own) { return uT * 4.2 + own * 2.4; }";
const flares = () =>
  flock(MOST, (spot) => {
    const eye = cameraPosition.sub(spot.xyz),
      far = eye.length(),
      angle = now.time.mul(4.2).add(float(instanceIndex).mul(2.4)),
      face = dot(normalize(vec2(eye.x, eye.z)), vec2(angle.cos(), angle.sin())).max(0);
    return billboard("beacon", {
      place: spot.xyz.add(eye.div(far).mul(0.25)),
      size: far.mul(0.012).add(now.night.mul(0.35)).add(0.45),
      shows: face.pow(5).mul(1.5).add(0.12).min(1),
    });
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
  const lamps = flares(),
    pools = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sweep(), 12),
    at = new THREE.Vector3(),
    own = new THREE.Matrix4(),
    size = new THREE.Vector3(sweeps, 1, sweeps);
  scene.add(lamps.mesh);
  return {
    begin: () => {
      lamps.begin();
      pools.count = 0;
    },
    put: (place: THREE.Matrix4, at2: [number, number, number][], pool = true) => {
      for (const l of at2) {
        at.set(...l).applyMatrix4(place);
        lamps.put(at.x, at.y, at.z);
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
      lamps.end();
      pools.visible = pools.count > 0;
      if (pools.count) pools.instanceMatrix.needsUpdate = true;
    },
  };
};
