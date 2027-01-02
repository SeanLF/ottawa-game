import type * as THREE from "three";
import { me, sunWay, uni } from "../../../base/core/runtime-globals.ts";
import { phone, phoneMax, quality, spare, tablet } from "../../../base/quality/settings.ts";
import { shadowSize } from "../../rendering/shadows.ts";

const STEP = 14;
export const shade = (renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight) => {
  let drawn = "",
    middle = [1e9, 1e9, 0],
    when = 0,
    count = 0;
  return {
    drawn: () => drawn,
    step: (now: number, eye: number, scenery: string, over = 0): { x: number; y: number; r: number } => {
      const { shadowMs, shadowWidth, shadows: levelShadows } = quality(),
        capped = spare ? Math.min(levelShadows, tablet.shadows) : levelShadows,
        shadows = shadowSize(capped, phone, phoneMax.shadows);
      if (sun.shadow.mapSize.x !== shadows) {
        sun.shadow.mapSize.set(shadows, shadows);
        sun.shadow.map?.setSize(shadows, shadows);
        renderer.shadowMap.needsUpdate = true;
      }
      const size = shadowWidth + me.lift + over,
        sc = sun.shadow.camera,
        wave = uni.uWave.value.z;
      if (Math.abs(sc.right - size) > 12) {
        Object.assign(sc, { left: -size, right: size, top: size, bottom: -size });
        sc.updateProjectionMatrix();
      }
      const step = ((size * 2) / shadows) * Math.round((shadows / size / 2) * STEP),
        [cx, cy] = [me.x, me.y].map((v, k) =>
          Math.abs(v - middle[k]) > STEP || Math.abs(middle[2] - step) > 0.01 ? Math.round(v / step) * step : middle[k],
        );
      middle = [cx, cy, step];
      sun.target.position.set(cx, Math.round((eye - over) / 6) * 6, -cy);
      const mark = `${sunWay.x.toFixed(3)} ${sunWay.y.toFixed(3)} ${cx} ${cy} ${sc.right} ${scenery}`;
      count += 1;
      if (now - when > shadowMs && (mark !== drawn || (wave > 0 && wave < 900 && count % 5 === 0))) {
        drawn = mark;
        when = now;
        renderer.shadowMap.needsUpdate = true;
      }
      sun.position.copy(sun.target.position).addScaledVector(sunWay, 260);
      return { x: cx, y: cy, r: size * 1.42 };
    },
  };
};
