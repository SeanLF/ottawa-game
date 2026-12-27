import * as THREE from "three";
import type { Work } from "./stage";

let made: THREE.Texture | null = null;
/** The soft light of a large room around everything shiny. It is made once, and every house uses the same. */
export const surroundings = function* (renderer: THREE.WebGLRenderer, scene: THREE.Scene): Work {
  scene.environmentIntensity = 0.45;
  if (made) {
    scene.environment = made;
    return;
  }
  const room = new THREE.Scene(),
    ball = new THREE.SphereGeometry(5, 24, 16),
    ink: number[] = [],
    { position } = ball.attributes,
    lens = new THREE.PerspectiveCamera(),
    target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  for (let k = 0; k < position.count; k += 1) {
    const y = position.getY(k) / 5,
      l =
        y > 0.1
          ? 0.75 + 0.9 * Math.max(0, Math.sin(Math.atan2(position.getX(k), position.getZ(k)) * 5)) * y
          : 0.42 + 0.25 * (1 + y);
    ink.push(l, l * 0.94, l * 0.85);
  }
  ball.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  const m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  room.add(m);
  renderer.setRenderTarget(target);
  renderer.compile(room, lens);
  renderer.setRenderTarget(null);
  for (let k = 0; k < 20; k += 1) yield "wait";
  const soft = new THREE.PMREMGenerator(renderer);
  scene.environment = made = soft.fromScene(room, 0.04).texture;
  target.dispose();
  yield "frame";
};
