import * as THREE from "three";
import { live, say } from "../chrome/view";
import type { Point } from "./fight.ts";

const RING = 0.2,
  SPAN = 15,
  LEAST = 30,
  MOST = 150,
  WIDE = 2.4,
  BOX = 64,
  EDGE = 24,
  at = new THREE.Vector3();
const puts = (name: string, x: number, y: number, more = ""): void => {
  const e = live.get(name);
  if (!e) return;
  e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  e.style.scale = more;
  e.style.opacity = "1";
};
const hides = (name: string): void => {
  const e = live.get(name);
  if (e && e.style.opacity !== "0") e.style.opacity = "0";
};
/** Puts the marks of the fight where they belong on the screen, straight on their elements. */
export const marks = (camera: THREE.PerspectiveCamera) => {
  const seen = (p: Point): { x: number; y: number; far: number } | null => {
    at.set(p.x, p.z, -p.y).applyMatrix4(camera.matrixWorldInverse);
    const far = -at.z;
    if (far < 1) return null;
    at.applyMatrix4(camera.projectionMatrix);
    return { x: (at.x * 0.5 + 0.5) * innerWidth, y: (0.5 - at.y * 0.5) * innerHeight, far };
  };
  return {
    step: ({
      aim,
      target,
      share,
      missile,
      far,
    }: {
      aim: Point /** What he locks, and how far that is. */;
      target: Point | null;
      share: number;
      missile: Point | null;
      far: number;
    }): void => {
      camera.updateMatrixWorld();
      const sight = seen(aim),
        box = target && seen(target);
      if (sight) puts("duel sight", sight.x, sight.y);
      else hides("duel sight");
      if (box && box.x > EDGE && box.x < innerWidth - EDGE && box.y > EDGE && box.y < innerHeight - EDGE) {
        const size = Math.min(
          MOST,
          Math.max(LEAST, (SPAN * 1.5 * innerHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360) * box.far)),
        );
        puts("duel lock", box.x, box.y, ((size / BOX) * (1 + (1 - share) * (WIDE - 1))).toFixed(3));
      } else hides("duel lock");
      if (!missile) {
        hides("duel arrow");
        return;
      }
      /** What is behind him comes in at the lower edge. */
      at.set(missile.x, missile.z, -missile.y).applyMatrix4(camera.matrixWorldInverse);
      const a = Math.atan2(at.y - Math.max(0, at.z) * 0.5, at.x),
        r = Math.min(innerWidth, innerHeight) * RING,
        way = live.get("duel way");
      puts("duel arrow", innerWidth / 2 + Math.cos(a) * r, innerHeight / 2 - Math.sin(a) * r);
      if (way) way.style.rotate = `${(Math.PI / 2 - a).toFixed(3)}rad`;
      say("duel far", `${Math.round(far / 10) * 10} m`);
    },
  };
};
