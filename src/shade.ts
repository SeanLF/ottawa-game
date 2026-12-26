import type * as THREE from "three";
import { lean, me, sunWay, uni } from "./core";

const REST = lean ? 400 : 125, STEP = 14, WIDE = lean ? 90 : 118, PIXELS = lean ? 1536 : 3072;
export const shade = (renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight) => {
  let drawn = "", middle = [1e9, 1e9, 0], when = 0, count = 0;
  return {
    drawn: () => drawn,
    step: (now: number, eye: number, scenery: string, /** Metres that he is over the street in a room high over it. */ over = 0): { x: number; y: number; r: number } => {
      const size = WIDE + me.lift + over, sc = sun.shadow.camera, wave = uni.uWave.value.z;
      if (Math.abs(sc.right - size) > 12) { Object.assign(sc, { left: -size, right: size, top: size, bottom: -size }); sc.updateProjectionMatrix(); }
      const step = ((size * 2) / PIXELS) * Math.round((PIXELS / size / 2) * STEP), [cx, cy] = [me.x, me.y].map((v, k) => (Math.abs(v - middle[k]) > STEP || Math.abs(middle[2] - step) > 0.01 ? Math.round(v / step) * step : middle[k]));
      middle = [cx, cy, step];
      sun.target.position.set(cx, Math.round((eye - over) / 6) * 6, -cy);
      const mark = `${sunWay.x.toFixed(3)} ${sunWay.y.toFixed(3)} ${cx} ${cy} ${sc.right} ${scenery}`;
      count += 1;
      if (now - when > REST && (mark !== drawn || (wave > 0 && wave < 900 && count % 5 === 0))) { drawn = mark; when = now; renderer.shadowMap.needsUpdate = true; }
      sun.position.copy(sun.target.position).addScaledVector(sunWay, 260);
      return { x: cx, y: cy, r: size * 1.42 };
    },
  };
};
