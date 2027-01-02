import * as THREE from "three";
import {
  abs,
  attribute,
  clamp,
  exp,
  float,
  mix,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  step,
  vec2,
  vec3,
} from "three/tsl";
import { uni } from "../../../base/core/runtime-globals.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { type Jet, plume } from "../../../life/traffic/water-spray.ts";
import { type Ring, ringAt, ringsOf, riseOf, type Splash, wakeOf } from "./splash.ts";
import raw from "./splash-render.json" with { type: "json" };

const { most, spray } = raw,
  OVER = 0.035,
  FAR = 220,
  SPRAYS = 8,
  WAYS = [
    [1, 0],
    [-0.5, 0.87],
    [-0.5, -0.87],
  ] as const;
const surface = Object.assign(
  new Surface("marks on the water", () => {
    const spot = attribute<"vec4">("at", "vec4"),
      how = attribute<"vec4">("how", "vec4"),
      size = abs(how.xy) as unknown as ReturnType<typeof vec2>,
      c = spot.w.cos(),
      s = spot.w.sin(),
      q = positionGeometry.xz.mul(size).sub(vec2(size.x.mul(0.5).mul(step(how.y, 0)), float(0))),
      on = positionGeometry.xz.mul(2),
      bigX = step(how.y, 0),
      back = on.x.oneMinus().mul(0.5),
      side = on.y.abs(),
      arm = back.mul(0.92).add(0.03),
      thin = back.mul(0.05).add(0.025),
      crest = exp(pow(side.sub(arm).div(thin), 2).negate()).mul(
        sin(back.mul(how.y.abs().mul(7).add(2.6)).add(side.mul(6)).sub(now.time.mul(0.7)))
          .mul(0.35)
          .add(0.65),
      ),
      churn = exp(pow(side.div(back.mul(0.1).add(0.1)), 2).negate())
        .mul(
          sin(back.mul(how.y.abs().mul(2.6).add(1.6)).add(now.time.mul(0.8)))
            .mul(0.25)
            .add(0.75),
        )
        .mul(back.oneMinus()),
      wake = crest
        .mul(0.6)
        .add(churn.mul(0.35))
        .mul(smoothstep(0, 0.05, back))
        .mul(pow(back.oneMinus(), 1.3)),
      far = on.length(),
      width = clamp(float(0.32).div(how.y.abs()), 0.05, 0.34),
      ring = exp(pow(far.sub(0.8).div(width), 2).negate())
        .add(exp(pow(far.sub(0.8).add(width.mul(2.6)).div(width), 2).negate()).mul(0.45))
        .mul(float(0.55).mul(step(far, 1))),
      alpha = mix(ring, wake, bigX).mul(how.z).clamp(0, 1),
      colour = mix(vec3(0.86, 0.92, 0.94), vec3(0.2, 0.24, 0.31), now.night);
    return {
      look: "mark",
      unlit: true,
      pixel: colour as unknown as ReturnType<typeof vec3>,
      hole: alpha,
      shape: () => ({
        at: vec3(spot.x.add(c.mul(q.x)).add(s.mul(q.y)), spot.y, spot.z.sub(s.mul(q.x)).add(c.mul(q.y))),
        up: vec3(0, 1, 0),
      }),
    };
  }),
  {
    transparent: true,
    depthWrite: false,
    alphaTest: 0.004,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  },
);
export const marks = (scene: THREE.Scene) => {
  const flat = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    make = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4),
    at = make(),
    how = make();
  flat.index = sheet.index;
  flat.setAttribute("position", sheet.attributes.position).setAttribute("at", at).setAttribute("how", how);
  const mesh = new THREE.Mesh(flat, surface),
    jets = plume(scene, SPRAYS * WAYS.length),
    place = new THREE.Matrix4(),
    rings: Ring[] = [],
    up: (Splash & { from: number })[] = [];
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 13, name: "marks on the water" });
  scene.add(mesh);
  let count = 0;
  const lay = (x: number, y: number, z: number, face: number, long: number, wide: number, seen: number): void => {
    if (count >= most) return;
    at.setXYZW(count, x, z + OVER, -y, face);
    how.setXYZW(count, long, wide, seen, 0);
    at.needsUpdate = how.needsUpdate = true;
    count += 1;
  };
  return {
    splash: (s: Splash): void => {
      const now = uni.uT.value;
      rings.push(...ringsOf(s, now));
      if (rings.length > most / 2) rings.splice(0, rings.length - most / 2);
      if (riseOf(s) > 0.8) {
        up.push({ ...s, from: now });
        if (up.length > SPRAYS) up.shift();
      }
    },
    wake: (x: number, y: number, z: number, face: number, pace: number, long: number): void => {
      const w = wakeOf(Math.abs(pace), long);
      if (!w) return;
      const way = pace < 0 ? face + Math.PI : face;
      lay(
        x + Math.cos(way) * long * 0.5,
        y + Math.sin(way) * long * 0.5,
        z,
        way,
        w.long,
        -w.wide,
        Math.min(1, 0.14 + Math.abs(pace) * 0.16),
      );
    },
    step: (eye: { x: number; y: number }): void => {
      const now = uni.uT.value;
      for (let k = rings.length - 1; k >= 0; k -= 1) {
        const r = rings[k],
          on = ringAt(r, now);
        if (!on) {
          if (now > r.from) rings.splice(k, 1);
          continue;
        }
        if (Math.hypot(r.x - eye.x, r.y - eye.y) < FAR) lay(r.x, r.y, r.z, 0, on.wide * 2, on.wide * 2, on.seen);
      }
      jets.begin();
      for (let k = up.length - 1; k >= 0; k -= 1) {
        const s = up[k],
          age = (now - s.from) / (spray.lasts + 0.5);
        if (age >= 1) {
          up.splice(k, 1);
          continue;
        }
        const rise = riseOf(s),
          out = s.size * spray.wide;
        place.makeTranslation(s.x, s.z, -s.y);
        for (const [i, j] of WAYS) {
          const jet: Jet = { at: [i * out, 0.05, j * out], to: [i * rise * 0.38, rise, j * rise * 0.38] };
          jets.put(place, jet, (1 - age) * Math.min(1, rise / 3), s.z, 0, 0);
        }
      }
      jets.end();
      flat.instanceCount = count;
      mesh.visible = count > 0;
      count = 0;
    },
    now: (): { rings: number; sprays: number } => ({ rings: rings.length, sprays: up.length }),
  };
};
