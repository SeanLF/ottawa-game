import * as THREE from "three";
import { sunWay } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import {
  attribute,
  abs,
  dot,
  float,
  max,
  min,
  mix,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import { neonAir, neonHere, type F, type V2, type V3, type V4 } from "./tsl.ts";
import { bridgesOf, type Piece, stackOf, type Tower } from "./stack";
import towers from "./towers.json";

const block = () => {
  const at: number[] = [],
    inward: number[] = [],
    out: number[] = [],
    index: number[] = [],
    ring = [
      [1, -1, 0, 1],
      [1, 1, 0, -1],
      [1, 1, -1, 0],
      [-1, 1, 1, 0],
      [-1, 1, 0, -1],
      [-1, -1, 0, 1],
      [-1, -1, 1, 0],
      [1, -1, -1, 0],
    ],
    ways = [
      [1, 0],
      [0.7071, 0.7071],
      [0, 1],
      [-0.7071, 0.7071],
      [-1, 0],
      [-0.7071, -0.7071],
      [0, -1],
      [0.7071, -0.7071],
    ];
  const put = ([a, b, c, d]: number[], up: number, [nx, ny]: number[], nz: number) => {
    at.push(a * 0.5, up, b * 0.5);
    inward.push(c, d);
    out.push(nx, nz, ny);
  };
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % 8],
      o = at.length / 3;
    put(p, 0, ways[k], 0);
    put(q, 0, ways[k], 0);
    put(q, 1, ways[k], 0);
    put(p, 1, ways[k], 0);
    index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  });
  for (const up of [0, 1]) {
    const o = at.length / 3;
    ring.forEach((p) => {
      put(p, up, [0, 0], up ? 1 : -1);
    });
    for (let k = 1; k < 7; k += 1) index.push(...(up ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1]));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute("inward", new THREE.Float32BufferAttribute(inward, 2));
  g.setIndex(index);
  return g;
};

export const PANES = `
vec3 neonPanes(vec2 wall, float own, float kind, float lit) {
  vec2 cell = wall / (kind < 0.5 ? vec2(2.3, 3.2) : kind < 1.5 ? vec2(7.0, 3.2) : vec2(1.9, 6.4)), px = max(fwidth(cell), vec2(1e-4)), mid = fract(cell) - 0.5, gap = kind < 0.5 ? vec2(0.31, 0.27) : kind < 1.5 ? vec2(0.47, 0.20) : vec2(0.27, 0.44);
  vec2 cover = clamp((gap - abs(mid)) / px + 0.5, 0.0, 1.0), id = floor(cell), big = floor(cell / vec2(5.0, 4.0)); float far = smoothstep(0.35, 0.95, max(px.x, px.y)), mean = 4.0 * gap.x * gap.y;
  float zone = snowH(big + own * 91.0), share = lit * mix(0.35, 1.9, zone * zone) + 0.9 * step(0.965, snowH(vec2(id.y, own * 57.0)));
  float on = step(snowH(id + own * 173.0), share) * (0.45 + 0.9 * snowH(id.yx + 7.7)), dim = clamp(share, 0.0, 1.0) * 0.8 * (0.6 + 0.8 * snowH(big.yx + own)), cold = step(0.90, snowH(id * 1.7 + own * 31.0)) * step(0.6, zone);
  vec3 warm = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.66, 0.32), snowH(id + 3.1));
  return mix(mix(warm, vec3(0.42, 0.92, 0.95), cold) * on * cover.x * cover.y, vec3(1.0, 0.52, 0.19) * dim * mean, far) * 1.15;
}`;
const sun = uniform(sunWay);
const rnd = (a: V2): F => a.dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as unknown as F;
const towerNodes = () => {
  const spot = attribute<"vec4">("spot", "vec4") as unknown as V4,
    anchors = attribute<"vec4">("anchors", "vec4") as unknown as V4,
    size = attribute<"vec4">("size", "vec4") as unknown as V4,
    kindA = attribute<"vec4">("kind", "vec4") as unknown as V4,
    inward = attribute<"vec2">("inward", "vec2") as unknown as V2,
    normal = normalGeometry as unknown as V3,
    pos = positionGeometry as unknown as V3,
    cs = spot.w.cos(),
    sn = spot.w.sin(),
    flat = vec2(
      pos.x.mul(size.x).add(inward.x.mul(size.w)),
      pos.z.mul(size.y).add(inward.y.mul(size.w)),
    ) as unknown as V2,
    wallT = abs(normal.y)
      .greaterThan(0.5)
      .select(
        flat,
        vec2(flat.x.mul(normal.z.negate()).add(flat.y.mul(normal.x)).add(400), pos.y.mul(size.z)),
      ) as unknown as V2,
    outT = vec3(
      normal.x.mul(cs).sub(normal.z.mul(sn)),
      normal.y,
      normal.x.mul(sn).add(normal.z.mul(cs)).negate(),
    ) as unknown as V3,
    strength = min(neonHere(anchors.xy as unknown as V2).w, neonHere(anchors.zw as unknown as V2).w) as unknown as F,
    grow = strength.mul(strength).mul(strength.mul(-2).add(3)),
    street = float(62),
    rawUp = spot.z.add(pos.y.mul(size.z)),
    world = vec3(
      spot.x.add(flat.x.mul(cs)).sub(flat.y.mul(sn)),
      street.add(rawUp.sub(street).mul(grow)),
      spot.y.add(flat.x.mul(sn)).add(flat.y.mul(cs)).negate(),
    ) as unknown as V3,
    hidden = step(strength, 0.004);
  return {
    at: mix(world, vec3(0, -900, 0), hidden) as unknown as V3,
    up: outT,
    kind: varying(kindA) as unknown as V4,
    wall: varying(wallT) as unknown as V2,
    out: varying(outT) as unknown as V3,
    air: varying(world) as unknown as V3,
    high: varying(size.z) as unknown as F,
  };
};
const towerColour = ({ kind, wall, out, air, high }: ReturnType<typeof towerNodes>): V3 => {
  const seed = kind.x,
    front = kind.y,
    lit = kind.z,
    tone = kind.w,
    day = now.night.oneMinus() as unknown as F,
    side = step(abs(out.y), 0.5),
    span = step(5.5, front),
    frontT = mix(front, 1, span),
    rib = step(0.5, wall.x.div(7.2).fract()),
    wallBase = mix(vec3(0.05, 0.068, 0.075), vec3(0.105, 0.115, 0.115), tone).mul(mix(1, rib, 0.35)),
    sunLight = max(dot(out, sun), 0),
    wallc = wallBase.mul(
      mix(vec3(0.03, 0.085, 0.1), vec3(0.75, 0.85, 0.95), day)
        .mul(out.y.mul(0.35).add(0.75))
        .add(vec3(1, 0.95, 0.85).mul(2.2).mul(day).mul(sunLight)),
    ) as unknown as V3,
    stripCol = mix(vec3(1, 0.5, 0.16), vec3(0.25, 0.95, 0.9), step(0.5, seed)),
    bars = wall.x.div(3).fract(),
    stripe = smoothstep(0.07, 0, abs(bars.sub(0.5))).oneMinus(),
    moving = wall.x.div(60).sub(now.time.mul(0.1)).add(seed).fract().pow(3) as unknown as F,
    bridge = span
      .mul(step(out.y, -0.5))
      .mul(stripCol.mul(moving.mul(1.6).add(0.12)).mul(stripe.mul(0.8).add(0.2))) as unknown as V3,
    cellSize = frontT
      .lessThan(0.5)
      .select(vec2(2.3, 3.2), frontT.lessThan(1.5).select(vec2(7, 3.2), vec2(1.9, 6.4))) as unknown as V2,
    cell = wall.div(cellSize),
    mid = cell.fract().sub(0.5),
    gap = frontT
      .lessThan(0.5)
      .select(vec2(0.31, 0.27), frontT.lessThan(1.5).select(vec2(0.47, 0.2), vec2(0.27, 0.44))) as unknown as V2,
    cover = step(abs(mid.x), gap.x).mul(step(abs(mid.y), gap.y)),
    id = cell.floor(),
    big = cell.div(vec2(5, 4)).floor(),
    zone = rnd(big.add(vec2(seed.mul(91), seed.mul(91)))),
    share = lit.mul(mix(0.35, 1.9, zone.mul(zone))),
    on = step(rnd(id.add(vec2(seed.mul(173), seed.mul(173)))), share).mul(mix(0.45, 1.35, rnd(id.yx.add(7.7)))),
    cold = step(0.9, rnd(id.mul(1.7).add(vec2(seed.mul(31), seed.mul(31))))).mul(step(0.6, zone)),
    warm = mix(vec3(1, 0.42, 0.1), vec3(1, 0.66, 0.32), rnd(id.add(3.1))),
    pane = mix(warm, vec3(0.42, 0.92, 0.95), cold)
      .mul(on)
      .mul(cover)
      .mul(mix(1, 0.25, day))
      .mul(1.15)
      .add(
        vec3(0.18, 0.76, 0.72)
          .mul(smoothstep(0.9, 0.5, high.sub(wall.y)))
          .mul(step(0.78, seed))
          .mul(side),
      ),
    colour = wallc.add(bridge).add(pane),
    beacon = vec3(1.6, 0.05, 0.03).mul(smoothstep(0.1, 0.6, now.time.mul(1.7).add(seed.mul(40)).sin())),
    crown = stripCol.mul(0.85).mul(side),
    picked = frontT.greaterThan(4.5).select(beacon, frontT.greaterThan(3.5).select(crown, colour));
  return neonAir(picked, air) as unknown as V3;
};
const material = (): Surface => {
  const skin = new Surface(
    "skyline",
    () => {
      const nodes = towerNodes();
      return {
        look: "neon" as const,
        unlit: true,
        pixel: towerColour(nodes),
        shape: () => ({ at: nodes.at, up: nodes.up }),
      };
    },
    THREE.FrontSide,
  );
  skin.fog = false;
  return skin;
};
export const piecesOf = (): Piece[] => [...(towers as Tower[]).flatMap(stackOf), ...bridgesOf(towers as Tower[])];
export const skyline = (pieces: readonly Piece[]): [seen: THREE.Mesh, mirrored: THREE.Mesh] => {
  const g = block(),
    many = (of: (p: Piece) => number[]) => new THREE.InstancedBufferAttribute(Float32Array.from(pieces.flatMap(of)), 4);
  g.setAttribute(
    "spot",
    many((p) => [p.x, p.y, p.z, p.turn]),
  );
  g.setAttribute(
    "anchors",
    many((p) => p.anchors),
  );
  g.setAttribute(
    "size",
    many((p) => [p.w, p.d, p.h, p.cut]),
  );
  g.setAttribute(
    "kind",
    many((p) => [p.seed, p.front, p.lit, p.tone]),
  );
  g.instanceCount = pieces.length;
  const skin = material(),
    make = (): THREE.Mesh => {
      const m = new THREE.Mesh(g, skin);
      m.frustumCulled = false;
      m.name = "skyline";
      return m;
    };
  return [make(), make()];
};
