import * as THREE from "three";
import { cameraPosition, distance, float, hash, instanceIndex, mix, smoothstep, vec3 } from "three/tsl";
import { chanceAbs } from "../../../base/core/hash-noise.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { billboard, pieces, sources } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { smoke as look } from "./look.json";
import type { Home } from "./old-houses.ts";

const { most: MOST, reach: REACH, share, long, wide, wind } = look,
  PUFFS = 8,
  MOVED = 25,
  PAUSE = 500;
export const smoke = (scene: THREE.Scene, blocks: ReadonlyMap<string, { readonly homes: readonly Home[] }>) => {
  const chimneys = sources(MOST, PUFFS),
    spot = chimneys.at,
    own = spot.w,
    t = now.time
      .mul(0.045)
      .add(float(instanceIndex.mod(PUFFS)).add(hash(instanceIndex)).div(PUFFS))
      .add(own)
      .fract(),
    reach = mix(long[0], long[1], own.mul(7.3).fract()),
    gust = now.time.mul(0.13).add(spot.x.mul(0.011)).add(spot.z.mul(0.017)).sin().mul(0.35).add(1),
    blown = vec3(wind[0], 0, -wind[1]).mul(reach).mul(gust).mul(t).mul(t.mul(0.65).add(0.35)),
    place = spot.xyz.add(vec3(0, reach.mul(0.55).mul(t.mul(-2.4).exp().oneMinus()).div(gust), 0)).add(blown),
    away = distance(cameraPosition, place);
  const mesh = new THREE.Mesh(pieces(0));
  Object.assign(
    mesh,
    billboard("chimney-smoke", {
      place,
      size: mix(wide[0], wide[1], t.pow(0.8)).mul(2.2),
      turn: hash(instanceIndex.add(911))
        .mul(Math.PI * 2)
        .add(t),
      tint: vec3(mix(0.45, 1, t.mul(1.3).min(1))),
      shows: smoothstep(0, 0.05, t)
        .mul(t.oneMinus().pow(1.3))
        .mul(smoothstep(REACH * 0.6, REACH, away).oneMinus())
        .mul(smoothstep(1, 5, away)),
    }),
    { visible: false, name: "coal smoke" },
  );
  scene.add(mesh);
  let due = 0,
    x = Infinity,
    y = Infinity,
    had = -1,
    cold = -1;
  return {
    step: (now2: number): void => {
      if (now2 < due) return;
      due = now2 + PAUSE;
      const snow = Math.round(uni.uSeason.value.x * 10) / 10;
      if (had === blocks.size && cold === snow && Math.hypot(me.x - x, me.y - y) < MOVED) return;
      had = blocks.size;
      cold = snow;
      x = me.x;
      y = me.y;
      const lit = share[0] + (share[1] - share[0]) * snow,
        near: { away: number; at: readonly [number, number, number, number] }[] = [];
      for (const { homes } of blocks.values())
        for (const { a, b, base, seed, stacks } of homes) {
          if (Math.hypot(a[0] - x, a[1] - y) > REACH) continue;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
            dx = (b[0] - a[0]) / l,
            dy = (b[1] - a[1]) / l;
          stacks.forEach(([along, behind, top], k) => {
            const own = chanceAbs(seed, k);
            if (own > lit) return;
            const u = a[0] + dx * along - dy * behind,
              v = a[1] + dy * along + dx * behind;
            near.push({ away: Math.hypot(u - x, v - y), at: [u, base + top, -v, own / lit] });
          });
        }
      near.sort((p, q) => p.away - q.away);
      const count = Math.min(MOST, near.length);
      for (let k = 0; k < count; k += 1) chimneys.rows[k].set(...(near[k].at as [number, number, number, number]));
      mesh.geometry.instanceCount = count * PUFFS;
      mesh.visible = count > 0;
    },
    clear: (): void => {
      mesh.visible = false;
      had = -1;
    },
  };
};
