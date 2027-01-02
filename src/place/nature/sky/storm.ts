import type * as THREE from "three";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { LineSegments2 } from "three/addons/lines/webgpu/LineSegments2.js";
import { Line2NodeMaterial } from "three/webgpu";
import { me } from "../../../base/core/runtime-globals.ts";
import { uSky } from "../../../base/core/shared-uniforms.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { bolt, glowAt, LASTS } from "./lightning.ts";

const APART = [6, 16],
  AWAY = [350, 1100],
  HIGH = 520,
  BRIGHT = 9;
const within = ([low, high]: number[]): number => low + Math.random() * (high - low);
export const storm = (scene: THREE.Scene, ground: (x: number, y: number) => number) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"),
    parts = [5, 2].map((linewidth) => {
      const look = new Line2NodeMaterial({
          linewidth,
          color: 0xffffff,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
        mesh = new LineSegments2(new LineSegmentsGeometry(), look);
      look.color.setRGB(0.72 * BRIGHT, 0.8 * BRIGHT, BRIGHT);
      mesh.visible = false;
      mesh.name = "bolt";
      scene.add(mesh);
      return { look, mesh };
    });
  let age = LASTS,
    wait = 2;
  const strike = (): void => {
    const way = Math.random() * Math.PI * 2,
      far = within(AWAY),
      x = me.x + Math.cos(way) * far,
      y = me.y + Math.sin(way) * far,
      { trunk, forks } = bolt(
        [x + (Math.random() - 0.5) * 240, HIGH, -y + (Math.random() - 0.5) * 240],
        [x, ground(x, y), -y],
        Math.random,
      );
    for (const [k, line] of [trunk, forks].entries()) {
      parts[k].mesh.geometry.dispose();
      parts[k].mesh.geometry = new LineSegmentsGeometry().setPositions(line);
    }
    age = 0;
    wait = within(APART);
  };
  return (dt: number): void => {
    const rough = uSky.value.w > 0.5;
    age += dt;
    if (rough && age > wait) strike();
    const glow = glowAt(age);
    now.flash.value = calm.matches ? 0 : glow;
    for (const { mesh, look } of parts) {
      mesh.visible = glow > 0.01;
      look.opacity = Math.min(1, glow * 1.4);
    }
  };
};
