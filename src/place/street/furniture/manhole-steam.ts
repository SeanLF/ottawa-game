import type * as THREE from "three";
import { cameraPosition, distance, smoothstep, vec3 } from "three/tsl";
import { past } from "../../../base/core/old-city-check.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { billboard, flock } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { neonStrength, neonWave } from "../../buildings/cyberpunk/neon-uniforms.ts";
import type { Cover } from "./ground-covers.ts";

const FEW = 7,
  NEAR = 30,
  SHARE = 9,
  PUFFS = 5;
const steams = (rows: Cover[], x: number, y: number): Cover[] =>
  rows
    .filter(([a, b, , sort, seed]) => !(sort & 5) && seed % SHARE === 0 && Math.hypot(a - x, b - y) < NEAR)
    .sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))
    .slice(0, FEW);
export const steam = (scene: THREE.Scene, height: (x: number, y: number) => number | null) => {
  const puffs = flock(FEW * PUFFS, (spot) => {
    const t = now.time.mul(0.13).add(spot.w).fract(),
      rise = t.mul(1.7),
      place = spot.xyz.add(
        vec3(
          spot.w.mul(40).add(now.time.mul(0.4)).sin().mul(0.12).add(rise.mul(rise).mul(0.22)),
          rise.add(0.1),
          spot.w.mul(31).add(now.time.mul(0.3)).cos().mul(0.12),
        ),
      ),
      far = distance(cameraPosition, place);
    return billboard("steam", {
      place,
      size: t.add(0.55),
      turn: spot.w.mul(37).add(t),
      shows: smoothstep(0, 0.3, t)
        .mul(smoothstep(0.4, 1, t).oneMinus())
        .mul(smoothstep(NEAR * 0.6, NEAR, far).oneMinus())
        .mul(smoothstep(0.7, 2.2, far)),
    });
  });
  puffs.mesh.name = "steam";
  scene.add(puffs.mesh);
  return (near: Cover[]): void => {
    const snow = uni.uSeason.value.x > 0.5,
      list = snow || neonWave() || uni.uNeon.value.x > 0.5 ? steams(near, me.x, me.y) : [];
    puffs.begin();
    for (const [x, y, , , seed] of list) {
      if (past(x, y) || (!snow && neonStrength(x, y, "x") <= 0.5)) continue;
      const z = height(x, y);
      if (z !== null) for (let n = 0; n < PUFFS; n += 1) puffs.put(x, z, -y, (seed % 100) / 100 + n / PUFFS);
    }
    puffs.end();
  };
};
