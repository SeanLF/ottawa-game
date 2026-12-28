import { dreamAt } from "../draw/blocks/dream.ts";
import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  abs,
  attribute,
  float,
  fwidth,
  max,
  min,
  mix,
  positionGeometry,
  normalGeometry,
  reference,
  uniform,
  sin,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { CELL, HALF, lots, me, uni } from "../core/core";
import { paintingOn } from "../drawn/gables";
import { banks, type Seat } from "../seats/places.ts";
import { low, type Placed, street, type Wall } from "./compose";
import { H, shape, W } from "./parts";
import type { Roof } from "./roofplan";
import { sills } from "./sills.ts";
import { styles } from "./styles";
import { Surface } from "../draw/blocks/surface.ts";

uni.uStyles.value = styles.length;
styles.forEach((s, k) => {
  uni.uTimber.value[k] = s.timber;
});
const leaf = (() => {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    r = lots(33);
  if (!g) throw new Error("no canvas");
  c.width = c.height = 256;
  for (let k = 0; k < 46; k += 1) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 104,
      l = 110 + r() * 140,
      w = 9 + r() * 8;
    g.save();
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.rotate(a + (r() - 0.5) * 1.6);
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath();
    g.moveTo(-w * 1.7, 0);
    g.quadraticCurveTo(0, -w, w * 1.9, 0);
    g.quadraticCurveTo(0, w, -w * 1.7, 0);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
})();
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const hash1 = (n: F): F => n.mul(91.3458).sin().mul(47453.5453).fract() as unknown as F;
const hash2 = (p: V2): F => p.dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as unknown as F;
const noise2 = (p: V2): F => {
  const i = p.floor(),
    f = p.fract(),
    u = f.mul(f).mul(f.mul(-2).add(3)),
    a = hash2(i),
    b = hash2(i.add(vec2(1, 0))),
    c = hash2(i.add(vec2(0, 1))),
    d = hash2(i.add(vec2(1, 1)));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) as unknown as F;
};
const box1 = (lo: number, hi: number, x: F, soft: F): F =>
  smoothstep(float(lo).sub(soft), float(lo).add(soft), x).mul(
    smoothstep(float(hi).sub(soft), float(hi).add(soft), x).oneMinus(),
  ) as unknown as F;
const palette = (rows: readonly (readonly [number, number, number])[], k: F): V3 => {
  let out = vec3(...rows[0]) as V3;
  for (let q = 1; q < rows.length; q += 1) out = mix(out, vec3(...rows[q]), step(q - 0.5, k)) as V3;
  return out;
};
const WOODS = [
  [0.52, 0.3, 0.13],
  [0.4, 0.2, 0.1],
  [0.58, 0.44, 0.27],
  [0.36, 0.33, 0.29],
  [0.115, 0.092, 0.075],
  [0.33, 0.085, 0.05],
] as const;
const CLOTHS = [
  [0.62, 0.36, 0.07],
  [0.5, 0.15, 0.08],
  [0.07, 0.2, 0.13],
  [0.7, 0.62, 0.46],
  [0.06, 0.24, 0.25],
  [0.26, 0.1, 0.18],
] as const;
const wood1 = (k: F): V3 => palette(WOODS, k);
const cloth1 = (k: F): V3 => palette(CLOTHS, k);
const ofSlot = <T extends F | V3>(slot: F, values: readonly T[]): T => {
  let out = values[values.length - 1];
  for (let k = values.length - 2; k >= 0; k -= 1) out = step(slot.sub(k).abs(), 0.5).select(values[k], out) as T;
  return out;
};
const doorway = (p: V3, place: V2): F => {
  let hit = float(0) as F;
  for (const door of uni.uDoors.value) {
    const row = uniform(door) as unknown as V4,
      near = place.sub(vec2(row.x, row.y)).length(),
      close = step(near, row.w.add(2)).mul(step(p.z, row.z.add(2.4))) as F;
    hit = max(hit, close) as F;
  }
  return hit;
};
interface Spot {
  slot: F;
  kind: V4;
  uvB: V2;
  size: V3;
  across: V3;
  out: V3;
  trans: V3;
  place: V2;
  come: F;
  door: F;
}
const spotOf = (): Spot => {
  const mark = attribute<"vec3">("mark", "vec3") as V3,
    slot = mark.z as F,
    kind = attribute<"vec4">("kind", "vec4") as V4,
    uvB = mark.xy as V2,
    stand = attribute<"vec4">("stand", "vec4") as V4,
    size = attribute<"vec3">("size", "vec3") as V3,
    trans = stand.xyz as V3,
    across = vec3(stand.w.cos(), 0, stand.w.sin().negate()) as V3,
    out = vec3(stand.w.sin(), 0, stand.w.cos()) as V3,
    place = vec2(trans.x, trans.z.negate()) as V2,
    come = smoothstep(0.35, 0.95, dreamAt(place)) as F,
    door = doorway(vec3(place.x, place.y, trans.y), place);
  return { slot, kind, uvB, size, trans, across, out, place, come, door };
};
const movedOf = (p: V3, spot: Spot): V3 => {
  const time = reference("value", "float", uni.uT) as unknown as F,
    sway = step(2.5, spot.slot)
      .mul(step(spot.slot, 3.5))
      .mul(sin(time.mul(1.6).add(p.x.mul(4)).add(spot.place.x)))
      .mul(0.03),
    hide = max(step(spot.come, 0.01), spot.door) as F;
  return vec3(p.x.add(sway), p.y, p.z.mul(spot.come)).mul(hide.oneMinus()) as V3;
};
const room1 = (p: V3, ray: V3, seed: F, shop: F): { c: V3; lit: F } => {
  const d = ray.normalize().add(vec3(1e-4)) as V3,
    deep = mix(4.2, 6, step(0.5, shop)) as F,
    lo = vec3(-1.8, 0, deep.negate()),
    hi = vec3(1.8, 3.05, 0.9),
    t = lo
      .add(hi.sub(lo).mul(vec3(step(0, d.x), step(0, d.y), step(0, d.z))))
      .sub(p)
      .div(d),
    s = min(min(t.x, t.y), t.z) as F,
    q = p.add(d.mul(s)) as V3,
    isY = step(abs(t.y.sub(s)), 1e-4) as F,
    isX = step(abs(t.x.sub(s)), 1e-4) as F,
    dim = hash1(seed).mul(0.45).add(0.55) as F,
    warm = mix(vec3(0.62, 0.45, 0.28), vec3(0.72, 0.62, 0.48), hash1(seed.add(3))) as V3,
    yC = mix(
      warm.mul(1.15).add(vec3(1.2, 0.85, 0.45).mul(vec2(q.x, q.z).sub(vec2(0.4, -1.6)).length().mul(-4).exp())),
      vec3(0.33, 0.2, 0.1).mul(step(0.5, q.x.mul(3).fract()).mul(0.3).add(0.8)),
      step(d.y, 0),
    ) as V3,
    w = mix(vec2(q.x, q.y), vec2(q.z, q.y), isX) as V2,
    g = w.mul(vec2(2.2, 2.4)),
    id = g.floor(),
    f = g.fract(),
    shelf = step(0.5, step(0.66, hash2(vec2(seed.mul(3).floor(), isX.select(1, 2))).add(shop.mul(0.35))))
      .mul(step(0.25, w.y))
      .mul(step(w.y, 2.2)) as F,
    tall = hash2(id.add(vec2(seed, seed)))
      .mul(0.5)
      .add(0.35) as F,
    thing = mix(
      mix(vec3(0.42, 0.24, 0.13), vec3(0.58, 0.46, 0.3), hash2(id.mul(1.7).add(vec2(seed, seed)))),
      hash1(seed.add(5))
        .lessThan(0.5)
        .select(vec3(0.2, 0.3, 0.22), vec3(0.46, 0.17, 0.1)),
      step(0.78, hash2(id.add(9))),
    ) as V3,
    shelfC = mix(
      mix(vec3(0.22, 0.13, 0.07), thing, step(f.y, tall.add(0.09)).mul(step(0.12, f.x)).mul(step(f.x, 0.9))),
      warm.mul(w.y.div(3).mul(0.25).add(0.6)).mul(0.55),
      step(0.09, f.y),
    ) as V3,
    panel = step(0.86, hash2(id.add(vec2(seed.mul(2), seed.mul(2)))))
      .mul(step(0.15, f.x))
      .mul(step(f.x, 0.85))
      .mul(step(0.2, f.y))
      .mul(step(f.y, 0.8)) as F,
    wall = mix(
      warm.mul(w.y.div(3).mul(0.25).add(0.6)),
      mix(mix(vec3(0.2, 0.32, 0.36), vec3(0.7, 0.42, 0.2), hash2(id.mul(3))), shelfC, shelf),
      max(shelf, panel.mul(shelf.oneMinus())),
    ) as V3;
  return { c: mix(wall, yC, isY) as V3, lit: dim.mul(q.z.mul(0.22).exp().mul(0.65).add(0.35)) as F };
};
const leafOf = (uvB: V2, seedF: F, vIn: V3): { c: V3; alpha: F } => {
  const q = uvB.x.greaterThan(1.5).select(uvB.sub(vec2(2, 0)), uvB) as V2,
    seen = texture(leaf, q) as unknown as V4,
    n1 = noise2(vec2(vIn.x, vIn.y).mul(2.3).add(vec2(seedF, seedF))),
    green = mix(vec3(0.075, 0.15, 0.04), vec3(0.26, 0.36, 0.1), n1).mul(seen.g.mul(0.01).add(0.5)) as V3,
    bloom = step(
      0.8,
      noise2(
        vec2(vIn.x, vIn.y)
          .mul(7)
          .add(vec2(seedF.mul(3), seedF.mul(3))),
      ),
    )
      .mul(step(0.55, hash1(seedF.floor())))
      .mul(0.8) as F,
    pick = hash1(seedF.add(2)),
    petal = pick
      .lessThan(0.4)
      .select(vec3(0.72, 0.6, 0.5), pick.lessThan(0.7).select(vec3(0.6, 0.17, 0.12), vec3(0.66, 0.42, 0.08))) as V3;
  return { c: mix(green, petal, bloom) as V3, alpha: step(0.45, seen.a) as F };
};
const mural = (uvB: V2, seedF: F): V3 => {
  const a3 = hash1(seedF.add(1)),
    b3 = hash1(seedF.add(2)),
    sky3 = a3
      .lessThan(0.35)
      .select(vec3(0.66, 0.5, 0.3), a3.lessThan(0.7).select(vec3(0.3, 0.46, 0.5), vec3(0.66, 0.36, 0.24))) as V3,
    far3 = b3.lessThan(0.5).select(vec3(0.16, 0.3, 0.27), vec3(0.44, 0.24, 0.3)) as V3,
    near3 = b3.lessThan(0.5).select(vec3(0.55, 0.3, 0.1), vec3(0.12, 0.24, 0.16)) as V3,
    q3 = uvB.div(vec2(3.6, 3.3)) as V2,
    dist = uvB.sub(vec2(a3.mul(1.5).add(0.9), 2.35)).length(),
    hill = sin(q3.x.mul(5).add(seedF)).mul(0.13).add(0.46) as F,
    hill2 = sin(q3.x.mul(7).sub(seedF.mul(2)))
      .mul(0.1)
      .add(0.28) as F,
    wave = sin(q3.x.mul(22).add(seedF)).mul(0.03).add(0.12) as F,
    soft = float(0.004),
    base = mix(sky3, sky3.mul(1.35), q3.y) as V3,
    sun = mix(base, vec3(0.8, 0.58, 0.2), smoothstep(0.42, 0.435, dist).oneMinus()) as V3,
    hills = mix(
      mix(sun, far3, smoothstep(hill.sub(soft), hill.add(soft), q3.y).oneMinus()),
      near3,
      smoothstep(hill2.sub(soft), hill2.add(soft), q3.y).oneMinus(),
    ) as V3,
    sea = mix(hills, vec3(0.13, 0.32, 0.38), smoothstep(wave.sub(soft), wave.add(soft), q3.y).oneMinus()) as V3;
  return sea.mul(noise2(uvB.mul(6)).mul(0.22).add(0.82)).mul(noise2(uvB.mul(40)).mul(0.08).add(1)) as V3;
};
const rayOf = (spot: Spot, vIn: V3): V3 => {
  const { size, trans, across, out } = spot,
    inside = vIn.mul(size) as V3,
    world = trans
      .add(across.mul(inside.x))
      .add(vec3(0, inside.y, 0))
      .add(out.mul(inside.z)) as V3,
    eye = reference("value", "vec3", uni.uMe) as unknown as V3,
    out1 = world.sub(vec3(eye.x, eye.z, eye.y.negate())) as V3,
    wide = vec3(size.x, size.y, 1) as V3;
  return vec3(across.dot(out1), out1.y, out.dot(out1)).div(wide) as V3;
};
const woodOf = (spot: Spot, seedF: F, slot: F, kind: V4): V3 => {
  const wood = wood1(kind.x).mul(hash1(seedF).mul(0.28).add(0.86)) as V3,
    fine = smoothstep(0.01, 0.05, fwidth(spot.uvB.y)).oneMinus() as F,
    grain = noise2(spot.uvB.mul(vec2(1.6, 22)).add(vec2(seedF, seedF)))
      .mul(0.6)
      .add(
        noise2(spot.uvB.mul(vec2(5, 90)).add(vec2(seedF, seedF)))
          .mul(0.4)
          .mul(fine),
      ) as F,
    deckOr = slot.greaterThan(7.5).select(mix(wood, vec3(0.42, 0.3, 0.18), 0.55), wood) as V3,
    baseWood = slot.greaterThan(0.5).select(deckOr.mul(1.12), wood.mul(0.92)) as V3,
    boardVar = mix(
      1,
      hash1(spot.uvB.y.div(0.15).floor().add(seedF)).mul(0.24).add(0.88),
      step(0.5, slot).mul(step(slot, 1.5)),
    ) as F;
  return baseWood.mul(boardVar).mul(grain.mul(0.5).add(0.66)) as V3;
};
const partsOf = (spot: Spot) => {
  const vIn = movedOf(positionGeometry as V3, spot),
    vRay = rayOf(spot, vIn),
    slot = spot.slot,
    kind = spot.kind,
    seedF = kind.z,
    shopF = step(0.5, kind.w) as F,
    woodC = woodOf(spot, seedF, slot, kind),
    room = room1(vIn, vRay, seedF, shopF),
    leaves = leafOf(spot.uvB, seedF, vIn),
    clothTone = cloth1(kind.y),
    stripe = step(0.5, spot.uvB.x.div(0.6).fract()),
    clothAlt = hash1(seedF.add(7))
      .lessThan(0.5)
      .select(vec3(0.68, 0.61, 0.48), clothTone.mul(0.86)),
    clothC = mix(clothTone, clothAlt, stripe).mul(noise2(spot.uvB.mul(40)).mul(0.12).add(0.9)) as V3,
    plasterC = mural(spot.uvB, seedF),
    lampC = vec3(0.9, 0.7, 0.4) as V3,
    lampGlow = vec3(1.2, 0.75, 0.32) as V3,
    g2 = vec2(vIn.x, vIn.z).mul(9) as V2,
    id2 = hash2(g2.floor().add(vec2(seedF.floor(), seedF.floor()))) as F,
    round1 = smoothstep(0.32, 0.5, g2.fract().sub(0.5).length()).oneMinus() as F,
    goodsPick = hash1(vIn.x.mul(2.56).add(9).floor().add(seedF)) as F,
    goodsColour = goodsPick
      .lessThan(0.35)
      .select(
        vec3(0.55, 0.13, 0.05),
        goodsPick.lessThan(0.65).select(vec3(0.62, 0.4, 0.07), vec3(0.2, 0.32, 0.08)),
      ) as V3,
    topC = mix(vec3(0.05), goodsColour.mul(id2.mul(0.5).add(0.75)), round1) as V3,
    sideC = wood1(float(2)).mul(
      noise2(spot.uvB.mul(vec2(2, 30)))
        .mul(0.4)
        .add(0.7),
    ) as V3,
    goodsC = vIn.y.greaterThan(0.64).select(topC, sideC) as V3,
    stoneSt = spot.uvB.div(vec2(0.42, 0.24)) as V2,
    stoneX = stoneSt.x.add(stoneSt.y.floor().mod(2).mul(0.5)) as F,
    stoneSf = vec2(stoneX, stoneSt.y).fract() as V2,
    seam2 = box1(0.03, 0.97, stoneSf.x, float(0.02))
      .mul(box1(0.05, 0.95, stoneSf.y, float(0.03)))
      .oneMinus() as F,
    stoneC = vec3(0.44, 0.38, 0.28)
      .mul(
        hash2(vec2(stoneX, stoneSt.y).floor().add(vec2(seedF, seedF)))
          .mul(0.35)
          .add(0.8),
      )
      .mul(seam2.mul(0.5).oneMinus()) as V3,
    zero = vec3(0) as V3,
    glassC = room.c.mul(0.12) as V3,
    glassGlow = room.c.mul(room.lit).mul(shopF.mul(0.35).add(0.55)) as V3,
    leafGlow = leaves.c.mul(0.12) as V3,
    clothGlow = clothC.mul(0.1) as V3,
    pixel = ofSlot(slot, [woodC, woodC, glassC, leaves.c, clothC, plasterC, lampC, goodsC, woodC, stoneC] as V3[]),
    glow = ofSlot(slot, [zero, zero, glassGlow, leafGlow, clothGlow, zero, lampGlow, zero, zero, zero] as V3[]),
    rough = ofSlot(slot, [0.8, 0.8, 0.04, 0.9, 0.95, 0.95, 0.8, 0.8, 0.8, 0.95].map((v) => float(v)) as F[]) as F,
    hole = slot.lessThan(3.5).and(slot.greaterThan(2.5)).select(leaves.alpha, float(1)) as F;
  return { pixel, glow, rough, hole };
};
const front = new Surface(
  "front",
  () => {
    const spot = spotOf();
    return {
      look: "cloth",
      ...partsOf(spot),
      shape: () => {
        const shapeSpot = spotOf();
        return { at: movedOf(positionGeometry as V3, shapeSpot), up: normalGeometry as V3 };
      },
    };
  },
  THREE.DoubleSide,
);
const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
shade.name = "frontDepth";

export interface Fronted {
  i: number;
  j: number;
  group: THREE.Group;
  roof?: Roof | null;
  fronts?: { walls: () => Wall[]; group: THREE.Group | null };
}
const sat = new Map<THREE.Group, Seat[]>();
banks.set("fronts", {
  near: function* (x, y) {
    if (me.dream > 0)
      for (const [group, seats] of sat)
        if (group.visible) for (const s of seats) if (Math.abs(s.x - x) < 4 && Math.abs(s.y - y) < 4) yield s;
  },
});
const raise = (tile: Fronted, walls: Wall[], blocked: (x: number, y: number) => boolean) => {
  const heap = new Map<string, Placed[]>(),
    group = new THREE.Group();
  const add = (p: Placed) => {
    const key = `${p.part}|${p.plants ? 1 : 0}`,
      list = heap.get(key);
    if (list) list.push(p);
    else heap.set(key, [p]);
  };
  for (const wall of walls)
    for (const p of street(
      styles,
      {
        ...wall,
        from: low(wall.from),
        to: tile.roof?.tops[wall.at] ?? low(wall.to),
        covered: !!tile.roof?.covered[wall.at],
        plain: paintingOn(wall) !== null,
      },
      blocked,
    ))
      add(p);
  for (const g of tile.roof?.gables ?? []) add({ ...g, part: "Gable", plants: g.seed % 1 < 0.5 });
  const at = new THREE.Object3D();
  for (const [key, list] of heap) {
    const [part, plants] = key.split("|"),
      g = shape(part as Placed["part"], plants === "1"),
      own = new THREE.InstancedBufferGeometry();
    own.index = g.index;
    own.userData.plain = g.userData.plain;
    Object.assign(own.attributes, g.attributes);
    const kind = new Float32Array(list.length * 4),
      stand = new Float32Array(list.length * 4),
      size = new Float32Array(list.length * 3),
      m = new THREE.InstancedMesh(own, front, list.length);
    list.forEach((p, k) => {
      const style = styles[p.style];
      at.position.set(p.x, p.z, -p.y);
      at.rotation.y = p.turn;
      at.scale.set(p.wide / W, part === "Eave" ? 1 : p.tall / H, part === "Eave" ? p.tall : 1);
      at.updateMatrix();
      m.setMatrixAt(k, at.matrix);
      stand.set([p.x, p.z, -p.y, p.turn], k * 4);
      size.set(at.scale.toArray(), k * 3);
      kind.set(
        [style.timber, style.cloth, p.seed, part === "Shopfront" || part === "Arcade" || part === "Arch" ? 1 : 0],
        k * 4,
      );
    });
    own.setAttribute("kind", new THREE.InstancedBufferAttribute(kind, 4));
    own.setAttribute("stand", new THREE.InstancedBufferAttribute(stand, 4));
    own.setAttribute("size", new THREE.InstancedBufferAttribute(size, 3));
    m.customDepthMaterial = shade;
    m.castShadow = m.receiveShadow = true;
    let seen = own.drawRange;
    m.onBeforeShadow = () => {
      seen = { ...own.drawRange };
      own.setDrawRange(0, g.userData.plain);
    };
    m.onAfterShadow = () => own.setDrawRange(seen.start, seen.count);
    m.computeBoundingSphere();
    group.add(m);
  }
  sat.set(
    group,
    (heap.get("Seat|0") ?? []).concat(heap.get("Seat|1") ?? []).flatMap((p) => sills(p, p.wide / W, p.tall / H)),
  );
  tile.group.add(group);
  return group;
};
const OWN: ReadonlySet<string> = new Set(["kind", "stand", "size"]);
export const dropFronts = (tile: Pick<Fronted, "fronts" | "group">): void => {
  const group = tile.fronts?.group;
  if (!tile.fronts || !group) return;
  for (const m of group.children as THREE.InstancedMesh[]) {
    for (const name of Object.keys(m.geometry.attributes)) if (!OWN.has(name)) m.geometry.deleteAttribute(name);
    m.geometry.setIndex(null).dispose();
    m.dispose();
  }
  sat.delete(group);
  tile.group.remove(group);
  tile.fronts.group = null;
};
const SHOW = 190,
  HIDE = 260,
  PLAIN = 80;
const detail = (group: THREE.Group, i: number, j: number, x: number, y: number) => {
  const far = Math.hypot(
      Math.max(Math.abs(i * CELL + HALF - x) - HALF, 0),
      Math.max(Math.abs(j * CELL + HALF - y) - HALF, 0),
      uni.uMe.value.z,
    ),
    plain = far > PLAIN;
  if (group.userData.plain === plain) return;
  group.userData.plain = plain;
  for (const { geometry: g } of group.children as THREE.InstancedMesh[])
    g.setDrawRange(plain ? 0 : g.userData.plain, plain ? g.userData.plain : Number.POSITIVE_INFINITY);
};
export const lacksFronts = ({ fronts, i, j }: Fronted, x: number, y: number): boolean =>
  Boolean(
    fronts && !fronts.group && uni.uWave.value.z > 1 && Math.hypot(i * CELL + HALF - x, j * CELL + HALF - y) < SHOW,
  );
export const showFronts = (
  tile: Fronted,
  x: number,
  y: number,
  blocked: (x: number, y: number) => boolean,
  budget: { left: number },
) => {
  const f = tile.fronts;
  if (!f) return;
  if (f.group) detail(f.group, tile.i, tile.j, x, y);
  const far = Math.hypot(tile.i * CELL + HALF - x, tile.j * CELL + HALF - y),
    on = uni.uWave.value.z > 1;
  if (!f.group && on && far < SHOW && budget.left > 0 && tile.roof !== undefined) {
    budget.left -= 1;
    f.group = raise(tile, f.walls(), blocked);
    detail(f.group, tile.i, tile.j, x, y);
  } else if (far > HIDE) dropFronts(tile);
  if (f.group) f.group.visible = on && Math.hypot(far, me.lift) < HIDE;
};
