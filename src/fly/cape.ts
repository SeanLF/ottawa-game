import * as THREE from "three";
import { RED } from "../events/guests.ts";

/** Long and wide in metres, how far it swings in gusts, and how quickly it turns into another wind. */
const LONG = 1.25,
  WIDE = 0.98,
  ACROSS = 10,
  DOWN = 16,
  TURNS = 5.5,
  WEIGHT = 7,
  WAVES = 0.075,
  OFF = 0.075;
const LEAF = [
  [0, 2],
  [2, 5],
  [4, 5],
  [2.37, 9.9],
  [5.79, 6],
  [6.79, 7.73],
  [10.39, 7.96],
  [8.79, 11.19],
  [9.79, 13],
  [4, 16],
  [5, 18],
  [1, 17.25],
  [1, 21],
  [0, 21],
];
const drawn = (): THREE.CanvasTexture => {
  const c = document.createElement("canvas"),
    g = c.getContext("2d") as CanvasRenderingContext2D;
  c.width = c.height = 512;
  g.fillStyle = `#${RED.toString(16)}`;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#e6e0d4";
  g.beginPath();
  for (const [k, [x, y]] of [...LEAF, ...LEAF.map(([x, y]) => [-x, y]).reverse()].entries())
    g[k ? "lineTo" : "moveTo"](256 + x * 17, 60 + y * 13.4);
  g.fill();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};
/** The cape of whoever flies on 1 July. It hangs from both shoulders, streams away from where he flies to, and never comes over his head. */
export const cape = (scene: THREE.Scene) => {
  const shape = new THREE.PlaneGeometry(1, 1, ACROSS, DOWN),
    at = shape.getAttribute("position") as THREE.BufferAttribute,
    mesh = new THREE.Mesh(
      shape,
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 1,
        specularIntensity: 0.15,
        side: THREE.DoubleSide,
      }),
    );
  mesh.name = "cape";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const flow = new THREE.Vector3(),
    to = new THREE.Vector3(),
    mid = new THREE.Vector3(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(),
    p = new THREE.Vector3(),
    out = new THREE.Vector3();
  let clock = 0;
  return {
    mesh,
    /** Both shoulders, which way his back looks, and how fast he goes, all in the scene. */
    hangs: (
      left: THREE.Vector3,
      right: THREE.Vector3,
      back: THREE.Vector3,
      speed: THREE.Vector3,
      dt: number,
      fresh: boolean,
    ): void => {
      const material = mesh.material;
      if (!material.map) {
        material.map = drawn();
        material.needsUpdate = true;
      }
      mesh.visible = true;
      mid.addVectors(left, right).multiplyScalar(0.5);
      side.subVectors(left, right).normalize();
      up.crossVectors(side, back).normalize();
      if (up.y < -0.2) up.negate();
      to.copy(speed).multiplyScalar(-1);
      to.y -= WEIGHT;
      to.normalize();
      /** Not up past his head, and not through his back. */
      const high = to.dot(up);
      if (high > -0.35) to.addScaledVector(up, -0.35 - high);
      const deep = to.dot(back);
      if (deep < 0.06) to.addScaledVector(back, 0.06 - deep);
      to.normalize();
      if (fresh) flow.copy(to);
      else flow.lerp(to, 1 - Math.exp(-TURNS * dt)).normalize();
      const wind = Math.min(1, speed.length() / 30),
        beat = 2.2 + 9 * wind;
      clock += dt * beat;
      out.crossVectors(side, flow).normalize();
      if (out.dot(back) < 0) out.negate();
      for (let k = 0; k < at.count; k += 1) {
        const u = (k % (ACROSS + 1)) / ACROSS - 0.5,
          v = Math.floor(k / (ACROSS + 1)) / DOWN,
          wide = left.distanceTo(right) * (1 - v) ** 2 + WIDE * (1 - 0.18 * wind) * (1 - (1 - v) ** 2),
          swing = v ** 0.8;
        const ripple =
          Math.sin(v * 7 - clock + u * 2.4) * WAVES * (0.45 + 0.9 * wind) * swing +
          Math.sin(u * 15 + v * 2.5 + clock * 0.45) * 0.028 * (0.35 + v) +
          Math.sin(v * 13 - clock * 1.7 - u * 5) * 0.022 * wind * swing;
        p.copy(mid)
          .addScaledVector(side, u * wide)
          .addScaledVector(flow, v * LONG)
          .addScaledVector(
            out,
            OFF * Math.min(1, 0.45 + v * 8) + ripple + 0.1 * swing * (1 - wind) - 0.07 * (2 * u) ** 2 * (1 - v),
          )
          .addScaledVector(up, 0.035 * (1 - (2 * u) ** 2) * (1 - v) ** 4);
        at.setXYZ(k, p.x, p.y, p.z);
      }
      at.needsUpdate = true;
      shape.computeVertexNormals();
    },
  };
};
