import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  clamp,
  float,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { type Held, hold } from "../draw/batch";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { CELL, me, name, uni } from "../core/core";
import { blend } from "../draw/wave.ts";
import { spare, tablet } from "../detail/settings";
import { type Field, heightIn } from "./field";
import { inLine } from "./line";
import { links } from "./links";
import type { Ask, Broken, Plan, Roof } from "./roofplan";
import { styles } from "./styles";

interface Roofed {
  i: number;
  j: number;
  own: number[];
  held?: Held[];
  gone?: boolean;
  roof?: Roof | null;
}
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const wave = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uni.uWave.value)),
  near = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
    const { x, y, z, w } = uni.uNear.value;
    self.value.set(x, y, z, w);
  });
const dreamAt = (p: V2): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1) as F,
    smooth = w.mul(w).mul(w.mul(-2).add(3)) as F;
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as F;
};
const nearBy = (p: V2): F => {
  const w = clamp(near.z.sub(p.distance(near.xy)).div(near.w), 0, 1) as F;
  return w.mul(w).mul(w.mul(-2).add(3)) as F;
};
const low = (h: F): F => h.lessThan(13.2).select(h, h.sub(13.2).mul(0.2).add(13.2)) as F;
const roofSkin = new Surface(
  "pitched roof",
  () => {
    const face = attribute<"vec4">("face", "vec4"),
      kind = attribute<"vec4">("kind", "vec4"),
      mid = attribute<"vec2">("mid", "vec2"),
      p = positionGeometry,
      dream = dreamAt(mid),
      up = nearBy(mid),
      rose = smoothstep(0, 1.1, now.time.sub(kind.w)),
      hidden = dream.lessThan(0.02).or(up.lessThanEqual(0)).select(float(1), float(0)),
      height = p.y.add(mix(face.z, low(face.z), dream).mul(up)).add(face.w.mul(dream).mul(rose)),
      tone = kind.z,
      shingle = tone
        .lessThan(0.5)
        .select(
          vec3(0.35, 0.215, 0.125),
          tone
            .lessThan(1.5)
            .select(
              vec3(0.4, 0.33, 0.25),
              tone.lessThan(2.5).select(vec3(0.2, 0.155, 0.125), vec3(0.41, 0.275, 0.155)),
            ),
        ),
      woods = tone
        .greaterThan(8.5)
        .select(
          vec3(0.1, 0.1, 0.11),
          tone
            .lessThan(0.5)
            .select(
              vec3(0.52, 0.3, 0.13),
              tone
                .lessThan(1.5)
                .select(
                  vec3(0.4, 0.2, 0.1),
                  tone
                    .lessThan(2.5)
                    .select(
                      vec3(0.58, 0.44, 0.27),
                      tone
                        .lessThan(3.5)
                        .select(
                          vec3(0.36, 0.33, 0.29),
                          tone.lessThan(4.5).select(vec3(0.115, 0.092, 0.075), vec3(0.33, 0.085, 0.05)),
                        ),
                    ),
                ),
            ),
        ),
      n = mx_noise_float(p.mul(2.1)).mul(0.5).add(0.5),
      grass = mix(vec3(0.07, 0.14, 0.03), vec3(0.25, 0.33, 0.09), n),
      boards = woods.mul(n.mul(0.4).add(0.72)),
      solar = mix(vec3(0.016, 0.026, 0.055), vec3(0.06, 0.08, 0.12), n.mul(0.6).add(0.2)),
      slot = kind.y,
      pixel = slot
        .lessThan(0.5)
        .select(
          shingle.mul(n.mul(0.4).add(0.8)),
          slot.lessThan(1.5).select(grass, slot.lessThan(3.5).select(boards, solar)),
        );
    return {
      look: "roof",
      pixel: pixel as unknown as V3,
      rough: slot.lessThan(3.5).select(float(0.9), float(0.3)) as unknown as F,
      shape: () => ({
        at: vec3(p.x.mul(hidden.oneMinus()), height.sub(hidden.mul(900)), p.z.mul(hidden.oneMinus())) as unknown as V3,
        up: normalGeometry,
      }),
    };
  },
  THREE.DoubleSide,
);

const plans = new Map<string, Roof>();
let count = 0;
const ask = inLine<Ask, Plan>({
  silent: 10_000,
  tries: 2,
  rest: spare ? tablet.workerRestMs : 8000,
  tell: (key, why) => console.warn("no roofs in block", key, why),
  hire: (says, breaks) => {
    const worker = new Worker(new URL("./roof.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Plan | Broken>) => {
      if ("broke" in data) breaks(data.broke);
      else says(data);
    });
    worker.addEventListener("error", (e) => {
      breaks(e.message || "the planner did not load");
    });
    return {
      give: (what) => {
        worker.postMessage(what);
      },
      end: () => {
        worker.terminate();
      },
    };
  },
});
export const roofsUp = () => count;
export const roofs = async (
  scene: THREE.Scene,
  tile: Roofed,
  data: Pick<Ask, "walls" | "roofs" | "links">,
  seed: (own: number) => number,
  skip: (id: number) => boolean,
) => {
  const key = `${tile.i},${tile.j}`,
    made = await ask({
      key,
      ...data,
      seeds: Float64Array.from(tile.own, (_, k) => seed(k)),
      skip: Uint8Array.from(tile.own, (id) => (skip(id) ? 1 : 0)),
      styles: styles.map(({ timber, eave }) => ({ timber, eave })),
    });
  if (tile.gone) return;
  if (!made) {
    tile.roof = null;
    return;
  }
  const { at, normal, face, kind, mid, index, ...roof } = made;
  tile.roof = roof;
  plans.set(key, roof);
  count += 1;
  if (roof.links.length) tile.held?.push(...links(scene, roof.links, uni.uT.value));
  if (!index.length) return;
  for (let k = 3; k < kind.length; k += 4) kind[k] = uni.uT.value;
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [
    ["position", at, 3],
    ["normal", normal, 3],
    ["face", face, 4],
    ["kind", kind, 4],
    ["mid", mid, 2],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(list, n));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 40;
  const m = new THREE.Mesh(g, roofSkin);
  m.castShadow = m.receiveShadow = true;
  tile.held?.push(hold(scene, m));
};
export const forgetRoofs = (tile: Roofed) => {
  plans.delete(`${tile.i},${tile.j}`);
};
export const roofHeight = (x: number, y: number, dream = !!me.dream): number | null => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL);
  let best: number | null = null;
  for (let a = i - 1; a <= i + 1; a += 1)
    for (let b = j - 1; b <= j + 1; b += 1) {
      const p = plans.get(name(a, b)),
        f: Field | undefined = dream ? p?.dream : p?.today,
        z = f ? heightIn(f, x, y) : null;
      if (z !== null && (best === null || z > best)) best = z;
    }
  return best;
};
