import { chalkFade, frostCover } from "../draw/blocks/weather.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { type Block, maskOf } from "../city/block";
import { CELL, me, uni } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import { packed } from "../packed/packed";
import { uSeason } from "../core/values.ts";
import { banks } from "../seats/places.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { children } from "./children";
import { crewOf, type Hand } from "./crew.ts";
import type { Post, Topped } from "../core/room.ts";
import { benches } from "./bench";
import { type Bench, BENCH, type Fixtures, fixturesIn } from "./fixtures.ts";
import { ice } from "./ice";
import { type Lantern, lanternsOf } from "./lanterns.ts";
import {
  apart,
  beside,
  boxOf,
  type Drawing,
  type Group,
  groupsIn,
  inSnow,
  type Mark,
  NEAR,
  spaced,
  type Spot,
} from "./places.ts";
import spots from "./spots.json";
import { begin, weathered } from "./weather.ts";

interface Land {
  height: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  track: (x: number, y: number, room: number) => boolean;
  posts: (x: number, y: number, room: number) => Iterable<{ x: number; y: number; r: number }>;
}
type Drawn = Group & { hands: Hand[]; lanterns: (Lantern & { z: number })[] };
const DAY = [8.5, 18.5],
  MOST = 220,
  COLD = 0.2,
  ICE = 60,
  FAR = 85,
  AGAIN = 0.4,
  SHEET = "/models/drawn-chalk-6",
  PACKED = "models-drawn-chalk-6",
  LIFT = 0.015,
  SLATS = 0.465;
const paving = async (tile: Block): Promise<(x: number, y: number) => number> => {
  const b = await createImageBitmap(await maskOf(tile, "mask"), {
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    }),
    n = b.width,
    board = new OffscreenCanvas(n, n).getContext("2d", { willReadFrequently: true });
  if (!board) throw new Error("no canvas");
  board.drawImage(b, 0, 0);
  b.close();
  const { data } = board.getImageData(0, 0, n, n),
    row = new Uint8Array(n * n);
  for (let k = 0; k < row.length; k += 1) row[k] = data[k * 4];
  return (x, y) => {
    const u = (x / CELL - tile.i) * n - 0.5,
      v = (y / CELL - tile.j) * n - 0.5,
      a = Math.floor(u),
      c = Math.floor(v);
    if (a < 0 || c < 0 || a >= n - 1 || c >= n - 1) return -9;
    const p = u - a,
      q = v - c,
      o = c * n + a;
    return (
      (((row[o] * (1 - p) + row[o + 1] * p) * (1 - q) + (row[o + n] * (1 - p) + row[o + n + 1] * p) * q) / 255 -
        0.502) *
      15.94
    );
  };
};
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const season = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const { x, y, z, w } = uSeason.value;
  self.value.set(x, y, z, w);
});
const eye = uniform(new THREE.Vector3()).onRenderUpdate((_, self) => {
  self.value.copy(uni.uMe.value);
});
const dyeOf = (k: F): V3 =>
  k
    .lessThan(0.5)
    .select(
      vec3(0.92, 0.42, 0.44),
      k
        .lessThan(1.5)
        .select(
          vec3(0.96, 0.62, 0.24),
          k
            .lessThan(2.5)
            .select(vec3(0.48, 0.76, 0.52), k.lessThan(3.5).select(vec3(0.36, 0.6, 0.92), vec3(0.74, 0.84, 0.92))),
        ),
    ) as unknown as V3;
const chalkSurface = (sheet: THREE.Texture, wash: { value: number }): Surface => {
  const fade = uniform(0).onRenderUpdate((_, self) => {
    self.value = wash.value;
  });
  return Object.assign(
    new Surface("chalk", () => {
      const cell = varying(attribute<"vec4">("cell", "vec4")) as unknown as V4,
        fresh = varying(attribute<"vec2">("fresh", "vec2")) as unknown as V2,
        at = uv() as unknown as V2,
        local = at.mul(2).sub(1) as unknown as V2,
        mapAt = cell.xy.add(at.mul(cell.zw)) as unknown as V2,
        seen = texture(sheet, mapAt) as unknown as V4,
        mapRgb = seen.rgb as unknown as V3,
        spot = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2,
        ink = fresh.y,
        paint = ink.greaterThan(9.5),
        pressed = ink.greaterThan(8.5).and(paint.not()),
        light = ink.greaterThan(2.5).and(ink.lessThan(8.5)),
        deep = light.select(float(1).sub(local.length()).max(0).pow(2.2), seen.a),
        cold = frostCover("chalk", season.x),
        flick = float(0.9).add(now.time.mul(5).add(fresh.x.mul(40)).sin().mul(0.1)) as unknown as F,
        noise = (p: V2): F => mx_noise_float(p).mul(0.5).add(0.5) as unknown as F,
        thawed = smoothstep(
          0.46,
          0.66,
          noise(spot.mul(0.8))
            .mul(0.36)
            .add(noise(spot.mul(3.7)).mul(0.16))
            .add(0.5),
        ) as unknown as F,
        far = spot.distance(eye.xy) as unknown as F,
        laid = paint
          .select(
            deep.mul(0.94).mul(mix(float(1), thawed.mul(0.6), cold)),
            pressed.select(
              smoothstep(0.03, 0.45, deep).mul(0.9).mul(cold).mul(float(1).sub(fade)),
              light.select(
                deep.mul(0.34).mul(now.night).mul(cold).mul(flick),
                deep.sub(fade.mul(1.02)).max(0).mul(fresh.x).mul(chalkFade(season.x)),
              ),
            ),
          )
          .mul(smoothstep(0.35, 0.65, dreamAt(spot)))
          .mul(smoothstep(FAR * 0.75, FAR, far).oneMinus()) as unknown as F,
        most = mapRgb.r.max(mapRgb.g).max(mapRgb.b) as unknown as F,
        least = mapRgb.r.min(mapRgb.g).min(mapRgb.b) as unknown as F,
        white = step(0.5, ink)
          .mul(smoothstep(0.15, 0.4, most.sub(least).div(most.max(0.01))).oneMinus())
          .mul(smoothstep(0.45, 0.7, most)) as unknown as F,
        chalk = mix(mapRgb, ink.lessThan(1.5).select(vec3(0.17, 0.08, 0.46), vec3(0.86, 0.5, 0.03)), white).mul(
          0.86,
        ) as unknown as V3,
        lain = smoothstep(0.12, 0.6, seen.r).oneMinus() as unknown as F,
        wall = mix(smoothstep(0.15, 0.9, deep), deep.mul(4).mul(float(1).sub(deep)).add(0.28), lain).min(
          1,
        ) as unknown as F,
        pressedColor = mix(vec3(0.7, 0.76, 0.85), vec3(0.27, 0.35, 0.51), wall) as unknown as V3,
        painted = mapRgb.mul(mix(float(0.82), float(0.55), cold)) as unknown as V3,
        pixel = light.select(vec3(0), pressed.select(pressedColor, paint.select(painted, chalk))) as unknown as V3,
        glow = light.select(
          vec3(1, 0.56, 0.22)
            .mul(mix(vec3(1), dyeOf(ink.sub(3)), 0.35))
            .mul(0.8),
          vec3(0),
        ) as unknown as V3;
      return {
        look: "piece",
        pixel,
        rough: float(0.95),
        glow,
        hole: laid as unknown as F,
        shape: () => {
          const lifts = attribute<"vec4">("lifts", "vec4") as unknown as V4,
            uvA = uv() as unknown as V2,
            lift = mix(mix(lifts.x, lifts.y, uvA.x), mix(lifts.z, lifts.w, uvA.x), uvA.y).add(LIFT);
          return {
            at: vec3(positionGeometry.x, lift, positionGeometry.z) as unknown as V3,
            up: normalGeometry as unknown as V3,
          };
        },
      };
    }),
    {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      alphaTest: 0.01,
    },
  );
};
export const chalk = async (scene: THREE.Scene, blocks: ReadonlyMap<string, Block>, land: Land) => {
  const [sheet, drawings] = await Promise.all([
    packed(PACKED, true),
    fetch(`${SHEET}.json`).then((r) => {
      if (!r.ok) throw new Error(`${SHEET} ${r.status}`);
      return r.json() as Promise<Drawing[]>;
    }),
  ]);
  const quad = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2),
    wash = { value: 0 },
    cells = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    lifts = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    fresh = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  quad.setAttribute("cell", cells).setAttribute("lifts", lifts).setAttribute("fresh", fresh);
  const stuff = chalkSurface(sheet, wash);
  const all = new THREE.InstancedMesh(quad, stuff, MOST),
    cups = ice(scene),
    seats = benches(scene),
    snowy = inSnow(drawings),
    blob = drawings.findIndex((d) => d.sort === "glow"),
    known = new Map<string, { tile: Block; round: number; winter: boolean; groups: Drawn[] | null; fixed: Fixtures }>(),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  Object.assign(all, {
    name: "chalk",
    receiveShadow: true,
    renderOrder: 2.5,
    count: 0,
    visible: false,
  });
  scene.add(all);
  let state = begin(),
    since = AGAIN,
    shown: Mark[] = [],
    crews: Hand[][] = [],
    resting: Bench[] = [],
    learning = false,
    play: Awaited<ReturnType<typeof children>> | null = null;
  children(scene, land.height).then(
    (ready) => {
      play = ready;
    },
    (e) => {
      console.warn("no children", String(e));
    },
  );
  const BIG = 0.55,
    free = (x: number, y: number, room: number): boolean => {
      for (let k = 0; k < 8; k += 1)
        if (land.solid(x + Math.cos((k * Math.PI) / 4) * room, y + Math.sin((k * Math.PI) / 4) * room)) return false;
      if (land.track(x, y, room + 0.3)) return false;
      for (const p of land.posts(x, y, room + 1))
        if (Math.hypot(p.x - x, p.y - y) < p.r + room * 0.8 + (p.r > BIG ? 0.5 : 0)) return false;
      return true;
    };
  const wintry = (): boolean => uni.uSeason.value.x > COLD;
  const learn = (key: string, tile: Block): void => {
    const winter = wintry(),
      had = known.get(key),
      own = {
        tile,
        winter,
        round: state.round,
        groups: null as Drawn[] | null,
        fixed: had?.tile === tile ? had.fixed : ({ crossings: [], benches: [] } as Fixtures),
      };
    known.set(key, own);
    paving(tile)
      .then(
        (paved) => {
          const near = (spots as Spot[]).filter(
              ([, x, y, r]) =>
                Math.hypot(x - (tile.i + 0.5) * CELL, y - (tile.j + 0.5) * CELL) < r + NEAR + CELL * 0.72,
            ),
            dryland = (x: number, y: number, room: number) => !tile.wet?.(x, y) && free(x, y, room);
          learning = true;
          const fixed = (own.fixed = fixturesIn(tile.i, tile.j, CELL, drawings, near, { stone: paved, free: dryland })),
            taken = [
              ...fixed.crossings.map((m) => boxOf(m, drawings)),
              ...fixed.benches.map((b) => ({
                x: b.x,
                y: b.y,
                c: Math.cos(b.face + Math.PI / 2),
                s: Math.sin(b.face + Math.PI / 2),
                ...BENCH,
              })),
            ];
          const stone = winter ? beside(paved) : paved,
            dry = (x: number, y: number, room: number) =>
              taken.every((t) => apart(t, { x, y, c: 1, s: 0, w: room * 0.7, h: room * 0.7 }, 0.15)) &&
              dryland(x, y, room),
            ways = { stone, free: dry };
          own.groups = groupsIn(tile.i, tile.j, CELL, winter ? snowy : drawings, near, ways, own.round).map((g) => {
            if (!winter) return { ...g, hands: crewOf(g, drawings, ways), lanterns: [] };
            const lanterns = lanternsOf(g, { stone: paved, free: dry }).map((l) => ({
              ...l,
              z: land.height(l.x, l.y) ?? 0,
            }));
            return {
              ...g,
              marks: [
                ...g.marks.map((m) => ({ ...m, ink: 9 })),
                ...lanterns
                  .filter((l) => !l.up)
                  .map(
                    (l): Mark => ({
                      x: l.x,
                      y: l.y,
                      turn: 0,
                      which: blob,
                      size: 0.5 + 0.15 * l.luck,
                      fresh: l.luck,
                      ink: 3 + l.hue,
                    }),
                  ),
              ],
              hands: [],
              lanterns,
            };
          });
          since = AGAIN;
        },
        (e) => {
          console.warn("no paving", key, String(e));
        },
      )
      .finally(() => {
        learning = false;
      });
  };
  const gather = (): void => {
    for (const key of known.keys()) if (!blocks.has(key)) known.delete(key);
    let asked = false;
    const near: Drawn[] = [];
    shown = [];
    for (const [key, tile] of blocks) {
      if (
        Math.hypot(
          Math.max(0, Math.abs(me.x - (tile.i + 0.5) * CELL) - CELL / 2),
          Math.max(0, Math.abs(me.y - (tile.j + 0.5) * CELL) - CELL / 2),
        ) > FAR
      )
        continue;
      const had = known.get(key);
      if (!had || had.tile !== tile || had.round !== state.round || had.winter !== wintry()) {
        if (!asked) {
          asked = true;
          learn(key, tile);
        }
        continue;
      }
      near.push(...(had.groups ?? []));
    }
    const here = spaced(near);
    crews = here.flatMap(({ hands }) => (hands.length ? [hands] : []));
    cups(
      here
        .flatMap((g) => (Math.hypot(g.x - me.x, g.y - me.y) < ICE + 8 ? g.lanterns : []))
        .sort((a, b) => Math.hypot(b.x - me.x, b.y - me.y) - Math.hypot(a.x - me.x, a.y - me.y)),
      me.dream > 0,
    );
    const fixed = [...known.values()].map((k) => k.fixed),
      sat = fixed.flatMap((f) => f.benches).filter((b) => Math.hypot(b.x - me.x, b.y - me.y) < FAR);
    resting = sat;
    seats.show(
      sat.map((b) => ({ ...b, z: land.height(b.x, b.y) ?? 0 })),
      me.dream > 0,
    );
    for (const mark of fixed.flatMap((f) => f.crossings))
      if (Math.hypot(mark.x - me.x, mark.y - me.y) < FAR) shown.push(mark);
    for (const { marks } of here)
      for (const mark of marks)
        if (shown.length < MOST && Math.hypot(mark.x - me.x, mark.y - me.y) < FAR) shown.push(mark);
    shown.forEach((mark, k) => {
      const { c, s, w, h } = boxOf(mark, drawings),
        z = land.height(mark.x, mark.y) ?? 0;
      all.setMatrixAt(
        k,
        place.compose(at.set(mark.x, z, -mark.y), turn.setFromAxisAngle(up, mark.turn), size.set(w * 2, 1, h * 2)),
      );
      cells.setXYZW(k, ...drawings[mark.which].at);
      const [a, b, d, e] = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([p, q]) => (land.height(mark.x + c * p * w - s * q * h, mark.y + s * p * w + c * q * h) ?? z) - z);
      lifts.setXYZW(k, a, b, d, e);
      fresh.setXY(k, mark.fresh, mark.ink);
    });
    all.count = shown.length;
    all.instanceMatrix.needsUpdate = cells.needsUpdate = lifts.needsUpdate = fresh.needsUpdate = true;
    all.boundingSphere = null;
  };
  const out = (): boolean =>
    me.dream > 0 &&
    world.get().game === "none" &&
    world.get().hour > DAY[0] &&
    world.get().hour < DAY[1] &&
    state.washed < 0.2 &&
    skies().rain < 0.05 &&
    uni.uSeason.value.x < 0.12;
  banks.set("painted", {
    near: () =>
      me.dream
        ? resting.flatMap(({ x, y, face }) =>
            [-0.55, 0, 0.55].map((d) => ({
              x: x - Math.sin(face) * d + Math.cos(face) * 0.03,
              y: y + Math.cos(face) * d + Math.sin(face) * 0.03,
              z: (land.height(x, y) ?? 0) + SLATS,
              face,
            })),
          )
        : [],
  });
  return {
    marks: () => shown,
    drawings,
    crews: () => crews,
    posts: (x: number, y: number, room: number): Topped<Post>[] =>
      learning || !me.dream
        ? []
        : [
            ...(out()
              ? crews.flatMap((crew) => crew.map((h, n) => ({ x: h.x, y: h.y, r: 0.3, tall: play?.tall(h, n) ?? 0 })))
              : []),
            ...resting.flatMap(({ x: a, y: b, face }) =>
              [-0.55, 0, 0.55].map((d) => ({
                x: a - Math.sin(face) * d,
                y: b + Math.cos(face) * d,
                r: 0.32,
                low: true,
                tall: seats.top,
              })),
            ),
          ].filter((p) => Math.hypot(p.x - x, p.y - y) < room + 0.4),
    step: (dt: number): void => {
      state = weathered(state, wintry() ? 0 : skies().rain, dt);
      wash.value = wintry() ? 0.22 * skies().snowing : state.washed;
      all.visible = me.dream > 0 && me.lift < 60 && all.count > 0;
      if (out()) play?.play(crews);
      if (!me.dream) {
        cups([], false);
        seats.show([], false);
      }
      if (!me.dream || (since += dt) < AGAIN) return;
      since = 0;
      gather();
    },
  };
};
