import * as THREE from "three";
import { type Block, maskOf } from "../city/block";
import { CELL, me, patch, uni } from "../core/core";
import { packed } from "../packed/packed";
import { banks } from "../seats/places.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { children } from "./children";
import { crewOf, type Hand } from "./crew.ts";
import { warm } from "../winter/slush";
import { benches } from "./bench";
import { type Bench, BENCH, type Fixtures, fixturesIn } from "./fixtures.ts";
import { DYE, ice } from "./ice";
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
  const stuff = patch(
    new THREE.MeshStandardMaterial({
      map: sheet,
      roughness: 0.95,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
    }),
    "chalk",
    "attribute vec4 cell; attribute vec4 lifts; attribute vec2 fresh; varying vec4 vMark; varying vec2 vLocal;",
    `vLocal = uv * 2.0 - 1.0; vMapUv = cell.xy + uv * cell.zw; transformed.y = mix(mix(lifts.x, lifts.y, uv.x), mix(lifts.z, lifts.w, uv.x), uv.y) + ${LIFT}; vMark = vec4((instanceMatrix * vec4(position.x, 0.0, position.z, 1.0)).xz * vec2(1.0, -1.0), fresh);`,
    `varying vec4 vMark; varying vec2 vLocal; uniform float uWash; ${DYE} ${warm}`,
    {
      map_fragment: `bool paint = vMark.w > 9.5, pressed = vMark.w > 8.5 && !paint, light = vMark.w > 2.5 && vMark.w < 8.5; float deep = light ? pow(max(0.0, 1.0 - length(vLocal)), 2.2) : diffuseColor.a, cold = smoothstep(0.15, 0.45, uSeason.x), flick = 0.9 + 0.1 * sin(uT * 5.0 + vMark.z * 40.0); float thawed = smoothstep(0.46, 0.66, warmAt(vMark.xy) + (noise2(vMark.xy * 0.8) - 0.5) * 0.36 + (noise2(vMark.xy * 3.7) - 0.5) * 0.16); float laid = (paint ? deep * 0.94 * mix(1.0, 0.6 * thawed, cold) : pressed ? smoothstep(0.03, 0.45, deep) * 0.9 * cold * (1.0 - uWash) : light ? deep * 0.34 * uNight * cold * flick : max(0.0, deep - uWash * 1.02) * vMark.z * (1.0 - smoothstep(0.0, 0.12, uSeason.x))) * smoothstep(0.35, 0.65, dreamAt(vMark.xy)) * (1.0 - smoothstep(${(FAR * 0.75).toFixed(1)}, ${FAR.toFixed(1)}, distance(vMark.xy, uMe.xy))); if (laid < 0.01) discard; float most = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), least = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), white = step(0.5, vMark.w) * (1.0 - smoothstep(0.15, 0.4, (most - least) / max(most, 0.01))) * smoothstep(0.45, 0.7, most); diffuseColor = vec4(mix(diffuseColor.rgb, vMark.w < 1.5 ? vec3(0.17, 0.08, 0.46) : vec3(0.86, 0.50, 0.03), white) * 0.86, laid); if (pressed) { float lain = 1.0 - smoothstep(0.12, 0.6, texture2D(map, vMapUv).r), wall = mix(smoothstep(0.15, 0.9, deep), 4.0 * deep * (1.0 - deep) + 0.28, lain); diffuseColor.rgb = mix(vec3(0.70, 0.76, 0.85), vec3(0.27, 0.35, 0.51), min(1.0, wall)); } if (paint) diffuseColor.rgb = texture2D(map, vMapUv).rgb * mix(0.82, 0.55, cold); if (light) diffuseColor.rgb = vec3(0.0); ploughed = 1.0;`,
      emissivemap_fragment:
        "if (light) totalEmissiveRadiance = vec3(1.0, 0.56, 0.22) * mix(vec3(1.0), dye(vMark.w - 3.0), 0.35) * 0.8;",
      normal_fragment_maps: `if (pressed) { vec2 dH = -0.05 * vec2(dFdx(deep), dFdy(deep)); vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX); float det = dot(sX, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2)); }`,
    },
    { uWash: wash },
  );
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
    frustumCulled: false,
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
  /** A stall or a parasol table reaches further than the post people walk round: its roof and legs do. */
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
    seats(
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
    posts: (x: number, y: number, room: number): { x: number; y: number; r: number }[] =>
      learning || !me.dream
        ? []
        : [
            ...(out() ? crews.flat().map((h) => ({ x: h.x, y: h.y, r: 0.3 })) : []),
            ...resting.flatMap(({ x: a, y: b, face }) =>
              [-0.55, 0, 0.55].map((d) => ({
                x: a - Math.sin(face) * d,
                y: b + Math.cos(face) * d,
                r: 0.32,
                low: true,
              })),
            ),
          ].filter((p) => Math.hypot(p.x - x, p.y - y) < room + 0.4),
    step: (dt: number): void => {
      state = weathered(state, wintry() ? 0 : skies().rain, dt);
      wash.value = wintry() ? 0.22 * skies().snowing : state.washed;
      all.visible = me.dream > 0 && me.lift < 60 && all.count > 0;
      if (out()) play?.(crews);
      if (!me.dream) {
        cups([], false);
        seats([], false);
      }
      if (!me.dream || (since += dt) < AGAIN) return;
      since = 0;
      gather();
    },
  };
};
