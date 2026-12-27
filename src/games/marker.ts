import * as THREE from "three";
import { me } from "../core/core";
import { say } from "../shell/words.ts";
import type { Place } from "./places";

/** A free place is nobody's colour. The sign keeps its size on the screen, shows through houses, and goes when he stands before it. */
const FREE = "#f4f1ea",
  TALL = 0.042,
  NEAR = 9,
  STEP = 10,
  /** Nearer than this every metre counts. */ CLOSE = 20;

export const marker = (
  scene: THREE.Scene,
  color = FREE,
  flag = true,
  /** How close it goes, and whether it stands on a pole. */ { near = NEAR, stands = true, high = 3.2 } = {},
) => {
  const group = new THREE.Group(),
    canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 96;
  const context = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      sizeAttenuation: false,
      fog: false,
    }),
  );
  label.renderOrder = 9;
  label.position.y = high;
  label.scale.set((TALL * canvas.width) / canvas.height, TALL, 1);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8),
    new THREE.MeshBasicMaterial({ color: "#d8cbb8" }),
  );
  pole.position.y = 1.25;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.6),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
  );
  cloth.position.set(0.48, 2.2, 0);
  group.add(label, pole, cloth);
  pole.visible = stands;
  cloth.visible = flag;
  group.visible = false;
  scene.add(group);
  let last = "";
  return {
    show: (at: Place | null, ground: (x: number, y: number) => number, tone = color): void => {
      group.visible = !!at;
      if (!at) return;
      group.position.set(at.x, ground(at.x, at.y), -at.y);
      cloth.material.color.set(tone);
      const far = Math.hypot(at.x - me.x, at.y - me.y),
        says = `${say(at.name)}, ${far < CLOSE ? Math.ceil(far) : Math.ceil(far / STEP) * STEP} m`;
      label.visible = far > near;
      if (says === last) return;
      last = says;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = "600 42px -apple-system, system-ui, sans-serif";
      const width = Math.min(canvas.width, context.measureText(last).width + 48);
      context.fillStyle = "#1e2024d9";
      context.beginPath();
      context.roundRect((canvas.width - width) / 2, 12, width, 72, 36);
      context.fill();
      context.fillStyle = "#fff";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(last, canvas.width / 2, 48, canvas.width - 48);
      texture.needsUpdate = true;
      cloth.visible = flag;
    },
    stop: (): void => {
      scene.remove(group);
      pole.geometry.dispose();
      pole.material.dispose();
      cloth.geometry.dispose();
      cloth.material.dispose();
      label.material.dispose();
      texture.dispose();
    },
  };
};
