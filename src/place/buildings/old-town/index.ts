import * as THREE from "three";
import { attribute, cameraPosition, float, min, positionWorld, sin, smoothstep, varying, vec3 } from "three/tsl";
import { oldWave, past } from "../../../base/core/old-city-check.ts";
import { CELL, HALF, me } from "../../../base/core/runtime-globals.ts";
import { billboard, pinned } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { patchOf as onGround } from "../../../base/drawing/shader-nodes/ground-decal.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { unbuilt } from "../../ground/bridges/bridge-decks.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { beside } from "../../ground/roads/road-network.ts";
import bridges from "./bridges.json" with { type: "json" };
import { lit } from "./gas-lamp-placement.ts";
import { harbour } from "./harbour-scene.ts";
import look from "./look.json" with { type: "json" };
import { lumber } from "./lumber-piles.ts";
import { laidOut } from "./old-lots.ts";
import { keyAt, lines, type Pair, paced, pairsOf, type Spot, sag } from "./street.ts";
import { netOf } from "./street-net.ts";
import { gasLamp, pins, pole } from "./street-prop-models.ts";
import { isBare } from "./town-limits.ts";
import tram from "./tram.json" with { type: "json" };

interface Kind {
  name: string;
}
type Row = [kind: number, x: number, y: number, ...rest: unknown[]];
interface Laid {
  tall: THREE.Matrix4[];
  short: THREE.Matrix4[];
  wires: number[];
}
interface Built {
  block: Block;
  lamps: THREE.Matrix4[];
  pools: THREE.Matrix4[];
  tall: THREE.Matrix4[];
  short: THREE.Matrix4[];
  below: THREE.Object3D[];
}
const REACH = 360,
  PAUSE = 200,
  AGAIN = 3000,
  MOST = { lamps: 700, poles: 320 },
  HANG = 5,
  RAIL = 0.036,
  GAUGE = 0.7175,
  UP = new THREE.Vector3(0, 1, 0),
  ONE = new THREE.Vector3(1, 1, 1);
const placed = (x: number, y: number, z: number, turn: number) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, z, -y), new THREE.Quaternion().setFromAxisAngle(UP, turn), ONE);
const iron = new Surface("old iron", () => {
  const ink = varying(attribute<"vec3">("color", "vec3")),
    shine = varying(attribute<"float">("shine", "float")),
    flicker = sin(now.time.mul(7).add(positionWorld.x.mul(3.7)).add(positionWorld.z))
      .mul(0.12)
      .add(0.88),
    glow = ink
      .mul(shine)
      .mul(now.night)
      .mul(shine.greaterThan(0.9).select(float(3.2), float(1.1)))
      .mul(vec3(1, 0.74, 0.42))
      .mul(flicker);
  return { look: "iron", tone: ink, glow };
});
const railInk = new THREE.Color(0x6d655c),
  rail = Object.assign(
    new Surface("old rails", () => ({
      look: "metal",
      tone: vec3(railInk.r, railInk.g, railInk.b),
    })),
    { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 },
  );
const wire = Object.assign(
  new Surface("wires", () => {
    const far = cameraPosition.sub(positionWorld).length(),
      fade = min(float(1), float(13).div(far.max(0.001)));
    return {
      look: "mark",
      unlit: true,
      pixel: vec3(0.004, 0.0035, 0.003),
      hole: fade,
    };
  }),
  { transparent: true, depthWrite: false, alphaTest: 0.002 },
);

const halo = () => {
  const hue = new THREE.Color(look.lamps.colour),
    post = attribute<"vec3">("seat", "vec3").add(vec3(0, look.lamps.tall - 0.3, 0)),
    eye = cameraPosition.sub(post),
    far = eye.length();
  return billboard("gas-halo", {
    place: post.add(eye.div(far).mul(0.3)),
    size: far.mul(0.012).add(look.lamps.halo),
    tint: vec3(hue.r, hue.g, hue.b),
    shows: now.night.mul(smoothstep(180, 380, far).oneMinus()),
  });
};
const poolOn = (height: (x: number, y: number) => number | null, x: number, y: number, z: number): THREE.Matrix4 => {
  const lean = (ux: number, uy: number) => {
    const all = [5, -5].flatMap((s) => {
      const at = height(x + ux * s, y + uy * s),
        d = at === null ? 1 : (at - z) / s;
      return Math.abs(d) < 0.12 ? [d] : [];
    });
    return all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  };
  const wide = look.lamps.reach * 2,
    m = new THREE.Matrix4().makeScale(wide, 1, wide);
  m.elements[1] = lean(1, 0) * wide;
  m.elements[9] = -lean(0, 1) * wide;
  return m.setPosition(x, z + 0.07, -y);
};
export const old = (
  scene: THREE.Scene,
  blocks: ReadonlyMap<string, Block>,
  height: (x: number, y: number) => number | null,
  { kinds, rows }: { kinds: readonly Kind[]; rows: Record<string, readonly Row[]> },
  ways: readonly (readonly number[])[],
) => {
  const group = new THREE.Group(),
    lampKinds = new Set(kinds.flatMap(({ name }, k) => (look.lamps.from.includes(name) ? [k] : []))),
    built = new Map<string, Built>(),
    stood = new WeakSet<Block>();
  const net = netOf(ways),
    { near } = net,
    lots = laidOut(net),
    pairs = lines.flatMap(({ by, line }) => (by === "electric" ? [pairsOf(line, near)] : [])),
    tracks = lines.flatMap(({ line }) =>
      [-1, 1].flatMap((side) =>
        [-GAUGE, GAUGE].map((off) => {
          const flat = beside(line.flat(), side * tram.apart + off);
          return Array.from({ length: flat.length / 2 }, (_, k): Spot => [flat[k * 2], flat[k * 2 + 1]]);
        }),
      ),
    );
  const many = (g: THREE.BufferGeometry, most: number, name: string) => {
    const m = new THREE.InstancedMesh(g, iron, most);
    Object.assign(m, { name, count: 0, visible: false, castShadow: true, receiveShadow: true });
    group.add(m);
    return m;
  };
  const lamps = many(gasLamp(), MOST.lamps, "gas lamps"),
    tall = many(pole(true), MOST.poles, "wire poles"),
    short = many(pole(false), MOST.poles, "span poles"),
    glow = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      onGround("lamp-pool", { tint: vec3(1, 0.62, 0.28) }).material,
      MOST.lamps,
    ),
    hue = new THREE.Color(look.lamps.colour);
  glow.geometry.setAttribute(
    "tone",
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: MOST.lamps * 4 }, (_, k) => [hue.r, hue.g, hue.b, look.lamps.power][k % 4]),
      4,
    ),
  );
  Object.assign(glow, { name: "gas light", count: 0, frustumCulled: false, renderOrder: 12 });
  const shine = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), undefined, MOST.lamps);
  Object.assign(shine, halo(), { name: "gas flames", count: 0, instanceMatrix: lamps.instanceMatrix });
  const moved = pinned(shine);
  group.add(glow, shine);
  group.visible = false;
  scene.add(group);
  const strung = (key: string): Laid | null => {
    const out: Laid = { tall: [], short: [], wires: [] },
      hooks = pins(look.poles.tall);
    const string = (a: readonly number[], b: readonly number[], deep: number) => {
      const n = deep ? HANG : 1;
      for (let k = 0; k < n; k += 1)
        for (const t of [k / n, (k + 1) / n])
          out.wires.push(
            a[0] + (b[0] - a[0]) * t,
            a[2] + (b[2] - a[2]) * t - sag(t, deep),
            -(a[1] + (b[1] - a[1]) * t),
          );
    };
    const at = ({ x, y, dx, dy }: Pair, off: number, up: number): number[] | null => {
      const px = x + dy * off,
        py = y - dx * off,
        z = height(px, py);
      return z === null ? null : [px, py, z + up];
    };
    for (const list of pairs)
      for (let k = 0; k < list.length; k += 1) {
        const a = list[k],
          b = list[k + 1] ?? null;
        if (!a || keyAt(a.x, a.y) !== key) continue;
        const right = at(a, a.right, 0),
          left = at(a, -a.left, 0),
          turn = Math.atan2(a.dy, a.dx) - Math.PI / 2,
          road = height(a.x, a.y);
        if (!right || !left || road === null) return null;
        out.tall.push(placed(right[0], right[1], right[2], turn));
        out.short.push(placed(left[0], left[1], left[2], turn));
        const span = tram.wire + 0.12;
        string([left[0], left[1], road + span + 0.35], [right[0], right[1], road + span + 0.35], 0.35);
        if (!b || Math.hypot(b.x - a.x, b.y - a.y) > look.poles.apart * 1.6) continue;
        for (const [off, up] of hooks) {
          const from = at(a, a.right + off, 0),
            to = at(b, b.right + off, 0),
            foot = at(b, b.right, 0);
          if (!to || !from || !foot) return null;
          from[2] = right[2] + up;
          to[2] = foot[2] + up;
          string(from, to, 0.55);
        }
        for (const side of [-tram.apart, tram.apart]) {
          const from = at(a, side, tram.wire),
            to = at(b, side, tram.wire);
          if (!from || !to) return null;
          string(from, to, 0.08);
        }
      }
    return out;
  };
  const railed = (key: string): THREE.Mesh | null => {
    const at: number[] = [],
      up: number[] = [],
      index: number[] = [];
    for (const line of tracks) {
      let last = false;
      for (const { x, y, dx, dy } of paced(line, 1.25)) {
        const z = keyAt(x, y) === key || last ? height(x, y) : null;
        if (z === null) {
          last = false;
          continue;
        }
        const o = at.length / 3;
        for (const side of [RAIL, -RAIL]) {
          at.push(x - dy * side, z + 0.022, -(y + dx * side));
          up.push(0, 1, 0);
        }
        if (last) index.push(o - 2, o - 1, o, o - 1, o + 1, o);
        last = keyAt(x, y) === key;
      }
    }
    if (!index.length) return null;
    const m = new THREE.Mesh(
      new THREE.BufferGeometry()
        .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
        .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
        .setIndex(index),
      rail,
    );
    Object.assign(m, { name: "tram rails", receiveShadow: true, renderOrder: 3 });
    return m;
  };
  const raise = (key: string, block: Block): Built | null => {
    const laid = strung(key);
    if (!laid) return null;
    const posts = (rows[key] ?? []).flatMap(([kind, x, y]): Spot[] =>
        lampKinds.has(kind) && !isBare(x, y) && !unbuilt(x, y) ? [[x, y]] : [],
      ),
      spots = [
        ...lit(posts, near, lots(block.i, block.j)),
        ...(bridges.lamps.at as Spot[]).filter(([x, y]) => keyAt(x, y) === key),
      ].filter(([x, y]) =>
        laid.tall.concat(laid.short).every(({ elements: e }) => Math.hypot(e[12] - x, e[14] + y) > 5),
      ),
      below: THREE.Object3D[] = [],
      rails = railed(key);
    if (rails) below.push(rails);
    if (laid.wires.length)
      below.push(
        Object.assign(
          new THREE.LineSegments(
            new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(laid.wires, 3)),
            wire,
          ),
          { name: "wires", renderOrder: 11 },
        ),
      );
    if (!stood.has(block)) {
      stood.add(block);
      for (const [x, y] of spots)
        block.posts.push({ x, y, r: 0.14, tall: look.lamps.tall, dream: false, live: () => past(x, y) });
      for (const { elements: e, high } of [
        ...laid.tall.map((m) => ({ elements: m.elements, high: look.poles.tall })),
        ...laid.short.map((m) => ({ elements: m.elements, high: look.poles.short })),
      ])
        block.posts.push({ x: e[12], y: -e[14], r: 0.18, tall: high, dream: false, live: () => past(e[12], -e[14]) });
    }
    return {
      block,
      lamps: spots.map(([x, y]) => placed(x, y, height(x, y) ?? 0, (x * 7.3 + y) % 6.283)),
      pools: spots.map(([x, y]) => poolOn(height, x, y, height(x, y) ?? 0)),
      tall: laid.tall,
      short: laid.short,
      below,
    };
  };
  const drop = (key: string): void => {
    const had = built.get(key);
    if (!had) return;
    for (const o of had.below) {
      group.remove(o);
      (o as THREE.Mesh).geometry.dispose();
    }
    built.delete(key);
  };
  const count = (): void => {
    let [l, a, b] = [0, 0, 0];
    for (const s of built.values()) {
      const here = past(s.block.i * CELL + HALF, s.block.j * CELL + HALF);
      for (const o of s.below) o.visible = here;
      if (!here) continue;
      s.lamps.forEach((m, k) => {
        if (l < MOST.lamps) {
          lamps.setMatrixAt(l, m);
          glow.setMatrixAt(l, s.pools[k]);
          l += 1;
        }
      });
      for (const m of s.tall) if (a < MOST.poles) tall.setMatrixAt(a++, m);
      for (const m of s.short) if (b < MOST.poles) short.setMatrixAt(b++, m);
    }
    glow.count = shine.count = l;
    for (const [mesh, n] of [
      [lamps, l],
      [tall, a],
      [short, b],
    ] as const) {
      mesh.count = n;
      mesh.visible = n > 0;
    }
    for (const mesh of [lamps, glow, tall, short]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.frustumCulled && mesh.count) mesh.computeBoundingSphere();
    }
    moved();
  };
  const waits = new Map<string, number>(),
    wood = lumber(scene),
    port = harbour(scene);
  let due = 0;
  return {
    group,
    step: (now: number, night: number): void => {
      group.visible = past() || oldWave();
      wood.step(now);
      port(now);
      glow.visible = shine.visible = group.visible && night > 0.03 && glow.count > 0;
      if (now < due) return;
      due = now + PAUSE;
      if (!group.visible) {
        if (built.size) {
          for (const key of [...built.keys()]) drop(key);
          count();
        }
        return;
      }
      let changed = false,
        best: { key: string; block: Block; far: number } | null = null;
      for (const [key, { block }] of built)
        if (blocks.get(key) !== block) {
          drop(key);
          changed = true;
        }
      for (const [key, block] of blocks) {
        const far = Math.hypot(block.i * CELL + HALF - me.x, block.j * CELL + HALF - me.y);
        if (far < REACH && !built.has(key) && (waits.get(key) ?? 0) < now && (!best || far < best.far))
          best = { key, block, far };
      }
      if (best) {
        const made = raise(best.key, best.block);
        due = now;
        if (made) {
          waits.delete(best.key);
          built.set(best.key, made);
          for (const o of made.below) group.add(o);
          changed = true;
        } else waits.set(best.key, now + AGAIN);
      }
      if (changed || oldWave()) count();
    },
  };
};
export type Old = ReturnType<typeof old>;
