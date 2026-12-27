import * as THREE from "three";
import { wallMaterial } from "../buildings/buildings";
import { isOf, rowsOf } from "../draw/batch";
import type { Block } from "../city/block";
import { blank, me, uni } from "../core/core";
import type { Light } from "../sky/light";
import { uNight, uSeason } from "../winter/season";
import { rowsFor, shareOf } from "./pace";
import { EDGE, gaze, LAYERS, paint, STEP, store, sunset, trace, vertex, WIDE } from "./shaders";
import { BLOCK, landOf, paintOf, slotOf, tallOf } from "./soak";
import { heavens, luma, widen } from "./tone";

const RAYS = 64,
  REACH = 900,
  SETTLE = 900,
  LOOK = 250,
  STALE = 0.04,
  NEAR = 9,
  BLEND = { close: 12, far: 3, reach: 260, layers: 2 },
  own = <T extends THREE.Texture>(t: T): T => Object.assign(t, { isRenderTargetTexture: false, clone: () => t });
const target = (size: number, count: number, options: THREE.RenderTargetOptions) => {
  const t = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false,
    generateMipmaps: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    ...options,
    count,
  });
  t.textures.forEach(own);
  t.scissorTest = true;
  return t;
};
const NEAREST = { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter } as const,
  HALF = { type: THREE.HalfFloatType } as const;
const land = target(WIDE / 2, 1, { ...HALF, format: THREE.RedFormat }),
  tall = target(WIDE, 1, NEAREST),
  painted = target(WIDE / 2, 2, {}),
  hidden = target(WIDE, 1, { ...HALF, format: THREE.RGFormat });
const seen = new THREE.WebGLRenderTarget(8, 4, { depthBuffer: false, ...NEAREST }),
  read = new Uint8Array(8 * 4 * 4);
const scratch = [0, 1].map(
    () => new THREE.WebGLRenderTarget(EDGE * LAYERS, EDGE, { count: 3, depthBuffer: false, ...HALF, ...NEAREST }),
  ),
  made = [0, 1, 2].map((k) => ({ value: scratch[0].textures[k] }));
const volume = new THREE.WebGL3DRenderTarget(WIDE / STEP, WIDE / STEP, LAYERS, {
  count: 3,
  depthBuffer: false,
  ...HALF,
  magFilter: THREE.LinearFilter,
  minFilter: THREE.LinearFilter,
});
volume.textures = volume.textures.map(() =>
  own(
    Object.assign(new THREE.Data3DTexture(null, WIDE / STEP, WIDE / STEP, LAYERS), {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      wrapR: THREE.ClampToEdgeWrapping,
      generateMipmaps: false,
    }),
  ),
);
volume.scissorTest = true;
export const stored = { land: land.texture, hidden: hidden.texture, volume: volume.textures };

type Seen = Block & { pools?: Float32Array };
interface Slot {
  block: Seen;
  air: THREE.Texture;
  at: number;
  sunset: boolean;
  rounds: number;
  lit: string;
  bare: boolean;
}
type Uniforms = Record<string, THREE.IUniform>;
const common = {
  uLand: { value: land.texture },
  uTall: { value: tall.texture },
  uCorner: { value: new THREE.Vector2() },
  uFrom: { value: new THREE.Vector2() },
  uDream: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 0, 1) },
  uNight,
  uSeason,
};
const sky = {
  uTop: { value: new THREE.Vector3() },
  uHaze: { value: new THREE.Vector3() },
  uSunlight: { value: new THREE.Vector3() },
  uLamp: { value: new THREE.Vector3() },
  uCeiling: { value: 260 },
};
const pass = (fragmentShader: string, more: Uniforms) =>
  new THREE.RawShaderMaterial({
    name: "traced light",
    glslVersion: THREE.GLSL3,
    vertexShader: vertex,
    fragmentShader,
    uniforms: { ...common, ...sky, ...more },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
const who = new THREE.DataTexture(
    new Float32Array(EDGE * EDGE * 16),
    EDGE * 2,
    EDGE * 2,
    THREE.RGBAFormat,
    THREE.FloatType,
  ),
  air = { value: blank as THREE.Texture },
  have = { value: 0 },
  lod = { value: 3 },
  layer = { value: 0 },
  plain = { value: 0 };
const trio = {
    uSunset: { value: hidden.texture },
    uV0: { value: volume.textures[0] },
    uV1: { value: volume.textures[1] },
    uV2: { value: volume.textures[2] },
  },
  view = { value: new THREE.Vector4() };
const work = {
  paint: pass(paint, { uAir: air, uHave: have, uLod: lod, uWho: { value: who } }),
  sunset: pass(sunset, {}),
  trace: pass(trace(RAYS), { uGround: { value: painted.textures[0] }, uWall: { value: painted.textures[1] }, ...trio }),
  gaze: pass(gaze, { ...trio, uEye: view }),
  store: pass(store, { uA: made[0], uB: made[1], uC: made[2], uLayer: layer, uPlain: plain }),
};
Object.assign(work.store, {
  blending: THREE.CustomBlending,
  blendSrc: THREE.ConstantAlphaFactor,
  blendDst: THREE.OneMinusConstantAlphaFactor,
  blendAlpha: 1,
});
const sheet = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    ),
  ),
  stage = new THREE.Scene(),
  eye = new THREE.Camera(),
  box = new THREE.Box2(),
  spot = new THREE.Vector2(),
  NONE = new Uint8Array(BLOCK * BLOCK * 4);
sheet.frustumCulled = false;
stage.add(sheet);

export const probes = (renderer: THREE.WebGLRenderer, hurry: boolean) => {
  box.min.set(0, 0);
  const slots = new Map<string, Slot>(),
    key = (i: number, j: number) => slotOf(i, j).join(),
    pieces = {
      tall: new THREE.DataTexture(null, BLOCK, BLOCK),
      land: new THREE.DataTexture(null, BLOCK / 2, BLOCK / 2, THREE.RedFormat, THREE.HalfFloatType),
    };
  const cold = [
      { material: work.paint, into: painted },
      { material: work.sunset, into: hidden },
      { material: work.trace, into: scratch[0] },
      { material: work.gaze, into: seen },
      { material: work.store, into: volume },
    ],
    warming: Promise<unknown>[] = [];
  let begun = false,
    warm = false,
    plains = false,
    sign = "",
    asked = -1e9,
    aim = 1,
    wide = 1,
    before = 0,
    ready = false,
    was = { look: me.look, x: me.x, y: me.y },
    job: { s: Slot; is: string; layer: number; row: number; to: number } | null = null,
    blend: { s: Slot; from: number; k: number; n: number } | null = null;
  const draw = (
    to: THREE.WebGLRenderTarget,
    material: THREE.Material,
    x: number,
    y: number,
    size: number,
    wide = size,
    level = 0,
  ) => {
    to.viewport.set(x, y, wide, size);
    to.scissor.set(x, y, wide, size);
    common.uFrom.value.set(x, y);
    sheet.material = material;
    renderer.setRenderTarget(to, level);
    renderer.render(stage, eye);
  };
  const point = ({ i, j }: { i: number; j: number }) => {
    const w = uni.uWave.value,
      d = Math.max(0, Math.min(1, (w.z - Math.hypot(i * BLOCK + 64 - w.x, j * BLOCK + 64 - w.y)) / 45)),
      s = d * d * (3 - 2 * d);
    common.uCorner.value.set(i * BLOCK, j * BLOCK);
    return (common.uDream.value = Math.round((w.w > 0.5 ? s : 1 - s) * 2) / 2);
  };
  const fill = (a: number, b: number, size: number) => {
    plain.value = 1;
    for (let k = 0; k < LAYERS; k += 1) {
      layer.value = k;
      draw(volume, work.store, a, b, size, size, k);
    }
    plain.value = 0;
  };
  const send = (
    t: THREE.DataTexture,
    data: Uint8Array | Uint16Array,
    size: number,
    to: THREE.Texture,
    a: number,
    b: number,
  ) => {
    t.image = { data, width: size, height: size } as typeof t.image;
    box.max.set(size, size);
    renderer.copyTextureToTexture(t, to, box, spot.set(a * size, b * size));
  };
  const soak = (s: Slot) => {
    const { block } = s,
      [a, b] = slotOf(block.i, block.j),
      x = block.i * BLOCK,
      y = block.j * BLOCK,
      wall = block.held.find((h) => isOf(h, wallMaterial));
    send(pieces.tall, tallOf(block.tops, x, y, block.grove), BLOCK, tall.texture, a, b);
    send(
      pieces.land,
      Uint16Array.from(landOf(block.ground, block.n), THREE.DataUtils.toHalfFloat),
      BLOCK / 2,
      land.texture,
      a,
      b,
    );
    who.image.data!.set(
      paintOf(x, y, wall ? { at: rowsOf(wall, "position"), who: rowsOf(wall, "who") } : null, block.pools ?? null),
    );
    who.needsUpdate = true;
  };
  const colour = (s: Slot) => {
    const [a, b] = slotOf(s.block.i, s.block.j);
    air.value = s.air = s.block.air.value;
    have.value = s.block.haveAir.value;
    lod.value = s.air === blank ? 0 : Math.log2(s.block.fine / 64);
    point(s.block);
    draw(painted, work.paint, a * 64, b * 64, 64);
  };
  const around = (s: Slot, reach: number, then: (o: Slot) => void) => {
    for (const o of slots.values())
      if (Math.max(Math.abs(o.block.i - s.block.i), Math.abs(o.block.j - s.block.j)) <= reach) then(o);
  };
  const state = (b: Block) => `${sign} ${point(b)}`;
  return {
    broken: () =>
      (renderer.info.programs ?? []).some(
        (p) =>
          p.name === "traced light" && (p as { diagnostics?: { runnable: boolean } }).diagnostics?.runnable === false,
      ),
    left: () => [...slots.values()].reduce((n, s) => n + s.rounds, 0),
    step: (blocks: ReadonlyMap<string, Seen>, l: Light, now: number) => {
      const [wx, wy, wz] = l.way,
        tone = heavens(l),
        power = l.power,
        near: [number, Slot][] = [];
      common.uSun.value.set(wx, -wz, wy);
      sky.uTop.value.fromArray(tone.top);
      sky.uHaze.value.fromArray(tone.haze);
      sky.uSunlight.value.fromArray(l.sun).multiplyScalar(power / Math.PI);
      sky.uLamp.value.set(1, 0.63, 0.3).multiplyScalar(l.night);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      if (!begun) {
        begun = true;
        for (const t of [land, tall, painted, hidden, ...scratch, volume]) renderer.initRenderTarget(t);
      }
      const next = cold.shift();
      if (next) {
        renderer.setRenderTarget(next.into);
        sheet.material = next.material;
        warming.push(renderer.compileAsync(stage, eye));
        if (!cold.length)
          void Promise.all(warming).then(() => {
            warm = true;
          });
      }
      if (!warm) {
        renderer.setRenderTarget(null);
        renderer.autoClear = auto;
        return { mean: tone.mean, wide, ready };
      }
      if (!plains) {
        plains = true;
        fill(0, 0, WIDE / STEP);
      }
      sign = `${[...common.uSun.value.toArray(), tone.mean, power / 4, l.night / 2].map((v) => Math.round(v / STALE)).join()} ${uSeason.value.x.toFixed(1)} ${uSeason.value.y.toFixed(1)} ${uSeason.value.w.toFixed(1)}`;
      let free = true;
      for (const [id, s] of slots)
        if (s.block.gone) {
          slots.delete(id);
          send(pieces.tall, NONE, BLOCK, tall.texture, ...slotOf(s.block.i, s.block.j));
        }
      for (const block of blocks.values()) {
        const far = Math.max(Math.abs(block.i * BLOCK + 64 - me.x), Math.abs(block.j * BLOCK + 64 - me.y)),
          id = key(block.i, block.j),
          had = slots.get(id);
        if (far > REACH || !block.grove) continue;
        if (had?.block === block) {
          near.push([far, had]);
          continue;
        }
        if (!free) continue;
        free = false;
        const s: Slot = { block, air: blank, at: now, sunset: true, rounds: 2, lit: "", bare: true },
          [a, b] = slotOf(block.i, block.j);
        soak(s);
        colour(s);
        fill(a * EDGE, b * EDGE, EDGE);
        slots.set(id, s);
        around(s, 3, (o) => {
          o.sunset = true;
        });
        around(s, 1, (o) => {
          o.rounds = Math.max(o.rounds, 1);
          o.at = now;
        });
        near.push([far, s]);
      }
      near.sort((p, q) => p[0] - q[0]);
      for (const [, s] of near) {
        const is = state(s.block);
        if (s.lit !== is) {
          if (s.lit) {
            s.rounds = 2;
            s.at = -1e9;
          }
          s.lit = is;
          s.sunset = true;
        }
        if (free && s.air !== s.block.air.value) {
          colour(s);
          s.rounds = Math.max(s.rounds, 1);
          free = false;
        }
        if (free && s.sunset) {
          const [a, b] = slotOf(s.block.i, s.block.j);
          point(s.block);
          draw(hidden, work.sunset, a * BLOCK, b * BLOCK, BLOCK);
          s.sunset = false;
          free = false;
        }
      }
      if (job && (job.s.block.gone || job.s.lit !== job.is)) job = null;
      if (blend?.s.block.gone) blend = null;
      const dt = Math.max(1, now - before),
        turn = (Math.abs(me.look - was.look) / dt) * 1000,
        speed = (Math.hypot(me.x - was.x, me.y - was.y) / dt) * 1000;
      was = { look: me.look, x: me.x, y: me.y };
      if (!job) {
        const next = near.find(([, s]) => s.rounds && !s.sunset && (s.bare || now - s.at >= SETTLE))?.[1];
        if (next) job = { s: next, is: next.lit, layer: 0, row: 0, to: blend ? 1 - blend.from : 0 };
      }
      if (job && job.layer < LAYERS) {
        const { s, to } = job,
          far = Math.hypot(s.block.i * BLOCK + 64 - me.x, s.block.j * BLOCK + 64 - me.y);
        let rows = hurry ? EDGE * 2 : rowsFor({ dt, turn, speed, bare: s.bare, far });
        if (rows) point(s.block);
        while (rows > 0 && job.layer < LAYERS) {
          const n = Math.min(rows, EDGE - job.row);
          draw(scratch[to], work.trace, job.layer * EDGE, job.row, n, EDGE);
          rows -= n;
          job.row += n;
          if (job.row >= EDGE) {
            job.row = 0;
            job.layer += 1;
          }
        }
      }
      if (job && job.layer >= LAYERS && !blend) {
        const { s, to } = job,
          close = Math.hypot(s.block.i * BLOCK + 64 - me.x, s.block.j * BLOCK + 64 - me.y) < BLEND.reach;
        blend = { s, from: to, k: 0, n: hurry || !ready ? 1 : close ? BLEND.close : BLEND.far };
        s.rounds -= 1;
        s.bare = false;
        job = null;
      }
      if (blend) {
        const { s, from, n } = blend,
          [a, b] = slotOf(s.block.i, s.block.j);
        made.forEach((u, k) => {
          u.value = scratch[from].textures[k];
        });
        for (let q = n > 1 ? BLEND.layers : LAYERS; q > 0; q -= 1) {
          layer.value = blend.k % LAYERS;
          work.store.blendAlpha = shareOf(Math.floor(blend.k / LAYERS), n);
          draw(volume, work.store, a * EDGE, b * EDGE, EDGE, EDGE, layer.value);
          blend.k += 1;
        }
        work.store.blendAlpha = 1;
        if (blend.k >= LAYERS * n) blend = null;
      }
      ready ||= near.length >= NEAR && near.slice(0, NEAR).every(([, s]) => !s.bare);
      if (now - asked > LOOK && near.length > 4) {
        asked = now;
        view.value.set(me.x, me.y, tone.mean, me.look);
        point({ i: Math.floor(me.x / BLOCK), j: Math.floor(me.y / BLOCK) });
        draw(seen, work.gaze, 0, 0, 4, 8);
        const beam = (luma(l.sun) * power) / Math.PI,
          high = beam * Math.max(wy, 0),
          open = tone.flat * 0.84 + high * 0.6 + beam * Math.hypot(wx, wz) * 0.14,
          sun = high / (high + tone.flat);
        renderer.readRenderTargetPixelsAsync(seen, 0, 0, 8, 4, read).then(
          () => {
            aim = widen(read, open, sun);
          },
          () => {},
        );
      }
      wide += (aim - wide) * (1 - Math.exp(-Math.min(0.1, (now - before) / 1000) * 2.2));
      before = now;
      renderer.setRenderTarget(null);
      renderer.autoClear = auto;
      return { mean: tone.mean, wide, ready };
    },
  };
};
