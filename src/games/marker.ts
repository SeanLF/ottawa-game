import * as THREE from "three";
import type { Place } from "./places";

export const marker = (scene: THREE.Scene, color: string, flag = true) => {
  const group = new THREE.Group(), canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 96;
  const context = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }));
  label.position.y = 3;
  label.scale.set(14, 1.75, 1);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), new THREE.MeshBasicMaterial({ color: "#d8cbb8" }));
  pole.position.y = 1.25;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  cloth.position.set(0.48, 2.2, 0);
  group.add(label, pole, cloth);
  group.visible = false;
  scene.add(group);
  let last = "";
  return {
    show: (at: Place | null, ground: (x: number, y: number) => number): void => {
      group.visible = !!at;
      if (!at) return;
      group.position.set(at.x, ground(at.x, at.y), -at.y);
      if (at.name === last) return;
      last = at.name;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = "bold 42px sans-serif";
      const width = Math.min(canvas.width, context.measureText(last).width + 48);
      context.fillStyle = "#172420";
      context.beginPath();
      context.roundRect((canvas.width - width) / 2, 12, width, 72, 22);
      context.fill();
      context.fillStyle = "#fff";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(last, canvas.width / 2, 48, canvas.width - 48);
      texture.needsUpdate = true;
      cloth.visible = flag;
    },
    stop: (): void => { scene.remove(group); pole.geometry.dispose(); pole.material.dispose(); cloth.geometry.dispose(); cloth.material.dispose(); label.material.dispose(); texture.dispose(); },
  };
};
