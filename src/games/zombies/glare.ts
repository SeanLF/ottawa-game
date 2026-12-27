import * as THREE from "three";

const REACHES = [1, 1.5, 2.2, 3.1, 4.4, 6.2, 9],
  FADES = 26,
  NIGHT = 0.2,
  DAY = 0.035;
/** The light of a shot on whatever stands near it, for a city whose shaders know no lamps: spheres round the muzzle, and each of them brightens only what lies inside it. That is the case where the far wall of the sphere is behind what is drawn there. Nothing is drawn between two shots. */
export const glare = (scene: THREE.Scene) => {
  const ball = new THREE.IcosahedronGeometry(1, 3),
    paint = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.OneFactor,
      uniforms: { much: { value: 0 } },
      vertexShader:
        "void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float much; void main() { gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * much, 1.0); }",
    }),
    balls = new THREE.InstancedMesh(ball, paint, REACHES.length),
    size = new THREE.Matrix4();
  REACHES.forEach((r, k) => {
    balls.setMatrixAt(k, size.makeScale(r, r, r));
  });
  balls.frustumCulled = false;
  balls.renderOrder = 18;
  balls.visible = false;
  scene.add(balls);
  let left = 0;
  return {
    all: balls,
    at: (place: THREE.Vector3, strong = 1): void => {
      balls.position.copy(place);
      left = strong;
    },
    step: (dt: number, night: number): void => {
      balls.visible = left > 0.04;
      paint.uniforms.much.value = left * (DAY + (NIGHT - DAY) * night);
      left *= Math.exp(-FADES * dt);
    },
    stow: (): void => {
      scene.remove(balls);
      ball.dispose();
      paint.dispose();
      balls.dispose();
    },
  };
};
