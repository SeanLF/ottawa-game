import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { beacons } from "../sky/beacons";
import type { Terrain } from "../city/terrain";
import { lots, me, uni } from "../core/core";
import { type Gear, geared, type Landing, lever, still, throwTo, tremble } from "./crawler.ts";
import { past } from "../core/past";
import { plume } from "./plume";
import { along, roadway } from "../road/roads";
import { longest, out, room, type Round, speed, worth } from "./sweeping";
import type { Box } from "../transit/sight";
import { garage, packed, type Vehicle, type Yard } from "./wheels";
import rules from "../winter/winter.json";

interface Way {
  kind: number;
  ends: [number, number];
  at: number[];
  far: number[];
  long: number;
  fits: boolean | null;
  done: number;
}
interface Seen {
  kind: number;
  slot: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  v: number;
  paint: number;
  gear: Gear;
}
/** Where a machine of another area is just now: the canal's blower on the ice, for example. `aim` is the side its chute throws to, 0 right or 1 left; `clear` is false while somebody stands there. */
export interface Visit {
  x: number;
  y: number;
  z: number;
  face: number;
  v: number;
  works: boolean;
  aim?: number;
  clear?: boolean;
}
export interface Small extends Box, Seen {
  fleet: string;
  row: Round;
  way: number;
  forth: boolean;
  s: number;
  face: number;
  wait: number;
  aim: number;
  clear: boolean;
  looked: number /** Where he drives it, or that he has left it standing. */;
  his?: (() => Visit) | "stands" | "goes";
}
export interface Around {
  land: Terrain;
  deck: (x: number, y: number) => number | null;
  people: () => { x: number; y: number }[];
  sweep: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => void;
}
const GRID = 64,
  LOOK = 1.5,
  TURN = 1.3,
  NEAR = 32,
  /** What he left standing has its lamps out. */ DARK = 2,
  TRAIL = 36,
  VISITORS = 4,
  { reach, first, apart, crossing } = rules.beat;
export const rounds = async (
  scene: THREE.Scene,
  raw: number[][],
  streets: number[][],
  { land, deck, people, sweep }: Around,
) => {
  const list = await fetch("/models/rides/small-4.json").then((r) => {
      if (!r.ok) throw new Error(`small.json ${r.status}`);
      return r.json() as Promise<Vehicle[]>;
    }),
    rows: Round[] = rules.rounds,
    most = rows.reduce((a, r) => a + r.most, 0) + VISITORS,
    yard: Yard = await garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), list, most, true),
    flashes = beacons(scene, 8),
    throws = plume(scene, 24);
  const chance = lots(Math.floor(Math.random() * 1e9) + 5),
    meets = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    out2: Small[] = [],
    place = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3(),
    tone = new THREE.Vector4(),
    tilt = new THREE.Matrix4(),
    lean = new THREE.Euler();
  const ways: Way[] = raw.map(([kind, a, b, , ...at], k) => {
    const far = [0];
    for (let q = 2; q < at.length; q += 2)
      far.push(far[far.length - 1] + Math.hypot(at[q] - at[q - 2], at[q + 1] - at[q - 1]));
    for (const e of [a, b]) meets.set(e, [...(meets.get(e) ?? []), k]);
    const cell = `${Math.floor(at[0] / GRID)},${Math.floor(at[1] / GRID)}`;
    near.set(cell, (near.get(cell) ?? new Set()).add(k));
    return { kind, ends: [a, b], at, far, long: far[far.length - 1], fits: null, done: -1e9 };
  });
  const road = roadway(streets),
    height = (x: number, y: number) => deck(x, y) ?? land.height(x, y);
  const fits = (w: Way, row: Round): boolean => {
    if (!row.ways.includes(w.kind)) return false;
    if (w.fits !== null) return w.fits;
    let was: number | null = null;
    const on: boolean[] = [];
    for (let s = 0; s <= w.long; s += 1) {
      const [x, y, dx, dy] = along(w.at, w.far, s),
        z = height(x, y);
      if (z === null || !land.at(x, y)) return false;
      if (
        (was !== null && Math.abs(z - was) > row.steep) ||
        [-row.half, 0, row.half].some((d) => land.solid(x - dy * d, y + dx * d)) ||
        land.posts(x, y, 1.6).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + row.half)
      )
        return (w.fits = false);
      was = z;
      on.push(!me.dream && road(x, y, 0));
    }
    return (w.fits = longest(on) <= crossing);
  };
  const gone = (k: number) => {
    const m = out2[k];
    yard.cars.setVisibleAt(m.slot, false);
    yard.shade.setVisibleAt(m.slot, false);
    yard.slots.push(m.slot);
    out2.splice(k, 1);
  };
  const arrive = (row: Round, early: boolean) => {
    const a = chance() * Math.PI * 2,
      r = early ? 8 + chance() * first : reach * (0.75 + chance() * 0.2),
      here = [
        ...(near.get(`${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`) ??
          []),
      ];
    if (!here.length) return;
    const way = here[Math.floor(chance() * here.length)],
      w = ways[way];
    if (w.long < 12 || !fits(w, row)) return;
    const forth = chance() < 0.5,
      s = w.long * (0.3 + chance() * 0.5),
      [x, y, ex, ey] = along(w.at, w.far, forth ? s : w.long - s),
      dx = forth ? ex : -ex,
      dy = forth ? ey : -ey,
      kind = yard.list.findIndex((m) => m.id === row.id),
      { front, rear, wide } = yard.list[kind],
      far = Math.hypot(x - me.x, y - me.y);
    if (
      far < 7 ||
      far > reach ||
      out2.some((o) => Math.hypot(o.x - x, o.y - y) < apart) ||
      people().some((p) => Math.hypot(p.x - x, p.y - y) < 3)
    )
      return;
    const slot = yard.slots.pop();
    if (slot === undefined) return;
    const one: Small = {
      fleet: row.id,
      row,
      kind,
      way,
      forth,
      s,
      x,
      y,
      z: height(x, y) ?? 0,
      dx,
      dy,
      face: Math.atan2(dy, dx),
      v: row.pace,
      wait: 0,
      slot,
      front,
      rear,
      wide,
      paint: packed(new THREE.Color(row.paints[Math.floor(chance() * row.paints.length)])),
      gear: { ...still(), lift: 0 },
      aim: 0,
      clear: true,
      looked: -1,
    };
    out2.push(one);
    for (let d = Math.min(s, TRAIL); d > 0; d -= 1.6) {
      const [u, v, fx, fy] = along(w.at, w.far, forth ? s - d : w.long - s + d),
        sign = forth ? 1 : -1;
      sweep(
        one,
        u + fx * sign * row.reachOut,
        v + fy * sign * row.reachOut,
        fx * sign,
        fy * sign,
        row.blade,
        uni.uT.value - d / row.pace,
      );
    }
  };
  const next = (m: Small): void => {
    const w = ways[m.way],
      end = w.ends[m.forth ? 1 : 0];
    w.done = uni.uT.value;
    let best = -9,
      to = m.way,
      forth = !m.forth;
    for (const k of meets.get(end) ?? []) {
      const o = ways[k];
      if (k === m.way || !fits(o, m.row)) continue;
      const leaves = o.ends[0] === end,
        [, , ex, ey] = along(o.at, o.far, leaves ? 0 : o.long),
        v = worth(
          (ex * m.dx + ey * m.dy) * (leaves ? 1 : -1),
          out2.some((q) => q !== m && q.way === k) ? 0 : uni.uT.value - o.done,
          chance(),
        );
      if (v > best) {
        best = v;
        to = k;
        forth = leaves;
      }
    }
    m.s = Math.max(0, m.s - w.long);
    m.way = to;
    m.forth = forth;
  };
  const landing = (m: Small, side: number): Landing => {
    const ax = side ? -m.dy : m.dy,
      ay = side ? m.dx : -m.dx,
      x = m.x + m.dx * 1.5,
      y = m.y + m.dy * 1.5,
      spots = [1.4, 2.4, 3.4].map((d): [number, number] => [x + ax * d, y + ay * d]),
      hit = (p: { x: number; y: number }) => {
        const a = (p.x - x) * ax + (p.y - y) * ay,
          b = Math.abs((p.x - x) * m.dx + (p.y - y) * m.dy);
        return a > 0.6 && a < 4.8 && b < 1.6;
      };
    return {
      shut: spots.some(([u, v]) => land.solid(u, v)),
      road: road(x + ax * 3.4, y + ay * 3.4, 0),
      people: people().some(hit) || (me.lift < 3 && hit(me)),
    };
  };
  const drive = (m: Small, dt: number): void => {
    let gx = 0,
      gy = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const w = ways[m.way],
        [x, y] = along(w.at, w.far, m.forth ? m.s : w.long - m.s);
      gx = x - m.x;
      gy = y - m.y;
      if (gx * gx + gy * gy > LOOK * LOOK) break;
      m.s += 0.3;
      if (m.s > w.long) next(m);
    }
    let gap = 99;
    const seen = (x: number, y: number, room: number) => {
      const a = (x - m.x) * m.dx + (y - m.y) * m.dy,
        b = Math.abs((y - m.y) * m.dx - (x - m.x) * m.dy);
      if (a > 0 && a < 9 && b < m.row.half + room) gap = Math.min(gap, a - m.front);
    };
    for (const p of people()) seen(p.x, p.y, 0.25);
    for (const o of out2) if (o !== m) seen(o.x, o.y, o.wide / 2);
    if (me.lift < 3) seen(me.x, me.y, 0.5);
    const turn = Math.atan2(Math.sin(Math.atan2(gy, gx) - m.face), Math.cos(Math.atan2(gy, gx) - m.face)),
      goal = speed(m.row, gap) * Math.max(0.12, 1 - Math.abs(turn) * 0.9);
    m.v += Math.max(-3 * dt, Math.min(0.9 * dt, goal - m.v));
    m.wait = m.v < 0.1 ? m.wait + dt : 0;
    if (m.wait > m.row.patience) {
      m.s = Math.max(0, ways[m.way].long - m.s) + LOOK * 2 + 0.2;
      m.forth = !m.forth;
      m.wait = 0;
      if (m.s > ways[m.way].long) next(m);
    }
    const gauge = yard.list[m.kind].belts ?? 0,
      by = Math.max(-TURN * dt, Math.min(TURN * dt, turn)),
      works = m.v > 0.2 && Math.abs(turn) < 0.5;
    if (yard.list[m.kind].jets?.some((j) => j.chute !== undefined) && uni.uT.value - m.looked > 0.4) {
      Object.assign(m, throwTo([landing(m, 0), landing(m, 1)], m.aim), { looked: uni.uT.value });
    }
    m.gear = geared(m.gear, { ahead: m.v * dt, turn: by, gauge, works, dt, aim: m.aim, clear: m.clear });
    m.face += by;
    m.dx = Math.cos(m.face);
    m.dy = Math.sin(m.face);
    m.x += m.dx * m.v * dt;
    m.y += m.dy * m.v * dt;
    if (works)
      sweep(m, m.x + m.dx * m.row.reachOut, m.y + m.dy * m.row.reachOut, m.dx, m.dy, m.row.blade, uni.uT.value);
  };
  /** He sits in it: it goes where he goes, and clears the way as it does for the city. */
  const driven = (m: Small, now: Visit, dt: number): void => {
    const turn = Math.atan2(Math.sin(now.face - m.face), Math.cos(now.face - m.face)),
      works = now.v > 0.2;
    if (yard.list[m.kind].jets?.some((j) => j.chute !== undefined) && uni.uT.value - m.looked > 0.4)
      Object.assign(m, throwTo([landing(m, 0), landing(m, 1)], m.aim), { looked: uni.uT.value });
    m.gear = geared(m.gear, {
      ahead: now.v * dt,
      turn,
      gauge: yard.list[m.kind].belts ?? 0,
      works,
      dt,
      aim: m.aim,
      clear: m.clear,
    });
    Object.assign(m, { x: now.x, y: now.y, face: now.face, v: now.v, dx: Math.cos(now.face), dy: Math.sin(now.face) });
    if (works)
      sweep(m, m.x + m.dx * m.row.reachOut, m.y + m.dy * m.row.reachOut, m.dx, m.dy, m.row.blade, uni.uT.value);
  };
  const show = (m: Seen, far: number, climb: number, pace: number): void => {
    ahead.set(m.dx * 2, climb, -m.dy * 2).normalize();
    left.set(-m.dy, 0, -m.dx);
    up.crossVectors(ahead, left).normalize();
    if (up.y < 0) up.negate();
    left.crossVectors(up, ahead);
    place.makeBasis(left, up, ahead).setPosition(m.x, m.z + 0.02, -m.y);
    const { gear } = m,
      his = (m as Partial<Small>).his === "stands",
      { belts, jets = [], lamps } = yard.list[m.kind],
      load = Math.min(1, m.v / pace);
    if (!his && far < NEAR && jets.some((j) => j.fume))
      place.multiply(tilt.makeRotationFromEuler(lean.set(...tremble(uni.uT.value + m.slot, load))));
    if (!his && far < 70 && me.lift < 40)
      for (const jet of jets)
        throws.put(place, jet, jet.fume ? 0.55 + 0.45 * load : gear.flow, m.z, m.dx * m.v, m.dy * m.v, gear.chute);
    if (!his && lamps?.length && far < 200) flashes.put(place, lamps);
    yard.cars
      .setGeometryIdAt(m.slot, yard.shapeAt[m.kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1)])
      .setMatrixAt(m.slot, place);
    yard.shade.setGeometryIdAt(m.slot, yard.shadeAt[m.kind * 2 + 1]).setMatrixAt(m.slot, place);
    yard.cars.setVisibleAt(m.slot, true);
    yard.shade.setVisibleAt(m.slot, far < 90 && uni.uNight.value < 0.8);
    yard.cars.setColorAt(
      m.slot,
      tone.set(
        m.paint,
        belts ? gear.left : (gear.left + gear.right) / 2,
        belts ? gear.right : gear.brush,
        (his ? DARK : 0) + lever(!his && m.v < 0.2, gear.lift, gear.chute),
      ) as unknown as THREE.Color,
    );
  };
  const callers: (Seen & { pose: () => Visit | null; here: boolean })[] = [];
  const visit = (m: (typeof callers)[number], dt: number): void => {
    const now = m.pose(),
      far = now ? Math.hypot(now.x - me.x, now.y - me.y) : Infinity;
    if (!now || far > reach) {
      if (m.here) {
        yard.cars.setVisibleAt(m.slot, false);
        yard.shade.setVisibleAt(m.slot, false);
        m.here = false;
      }
      return;
    }
    const was = Math.atan2(m.dy, m.dx),
      turn = m.here ? Math.atan2(Math.sin(now.face - was), Math.cos(now.face - was)) : 0,
      works = now.works && now.v > 0.2;
    m.gear = geared(m.gear, {
      ahead: now.v * dt,
      turn,
      gauge: yard.list[m.kind].belts ?? 0,
      works,
      dt,
      aim: now.aim,
      clear: now.clear,
    });
    Object.assign(m, {
      x: now.x,
      y: now.y,
      z: now.z,
      v: now.v,
      dx: Math.cos(now.face),
      dy: Math.sin(now.face),
      here: true,
    });
    show(m, far, 0, now.v || 1);
  };
  let dream = me.dream,
    early = 240;
  return {
    boxes: (): readonly Small[] => out2.filter((m) => typeof m.his !== "function"),
    /** Another area drives a machine of this fleet: it says every frame where, and gets belts, brush, chute, lamp and flying snow for it. */
    invite: (id: string, paint: string, pose: () => Visit | null): void => {
      const kind = yard.list.findIndex((m) => m.id === id),
        slot = callers.length < VISITORS ? yard.slots.pop() : undefined;
      if (kind < 0 || slot === undefined) {
        console.warn("no snow machine to lend", id);
        return;
      }
      callers.push({
        kind,
        slot,
        x: 0,
        y: 0,
        z: 0,
        dx: 1,
        dy: 0,
        v: 0,
        paint: packed(new THREE.Color(paint)),
        gear: still(),
        pose,
        here: false,
      });
    },
    /** One more of this fleet, that stands there and is his; null when all are out. */
    lends: (fleet: string, { x, y, face }: { x: number; y: number; face: number }): Small | null => {
      const row = rows.find((r) => r.id === fleet),
        kind = yard.list.findIndex((m) => m.id === fleet),
        slot = row && kind >= 0 ? yard.slots.pop() : undefined;
      if (!row || slot === undefined) return null;
      const { front, rear, wide } = yard.list[kind],
        one: Small = {
          fleet,
          row,
          kind,
          way: 0,
          forth: true,
          s: 0,
          x,
          y,
          z: height(x, y) ?? 0,
          dx: Math.cos(face),
          dy: Math.sin(face),
          face,
          v: 0,
          wait: 0,
          slot,
          front,
          rear,
          wide,
          paint: packed(new THREE.Color(row.paints[0])),
          gear: { ...still(), lift: 0 },
          aim: 0,
          clear: true,
          looked: -1,
          his: "stands",
        };
      out2.push(one);
      return one;
    },
    posts: (x: number, y: number) =>
      out2
        .filter((m) => typeof m.his !== "function" && Math.abs(m.x - x) < 8 && Math.abs(m.y - y) < 8)
        .flatMap((m) => room(m).map(([d, r]) => ({ x: m.x + m.dx * d, y: m.y + m.dy * d, r, moving: true }))),
    step: (dt: number, snow: number) => {
      if (dream !== me.dream) {
        dream = me.dream;
        early = 240;
        for (const w of ways) w.fits = null;
      }
      early = Math.max(0, early - 1);
      flashes.begin();
      throws.begin();
      for (const row of rows) {
        const want = me.lift > 90 || past() ? 0 : out(row, snow, !!me.dream),
          have = out2.filter((m) => m.row === row && !m.his).length;
        if (have < want) for (let k = 0; k < (early ? 4 : 1); k += 1) arrive(row, early > 0);
        if (!want && have)
          for (let k = out2.length - 1; k >= 0; k -= 1) if (out2[k].row === row && !out2[k].his) gone(k);
      }
      for (let k = out2.length - 1; k >= 0; k -= 1) {
        const m = out2[k];
        if (m.his === "goes") {
          gone(k);
          continue;
        }
        if (m.his === "stands") {
          m.v = 0;
          m.gear = geared(m.gear, { ahead: 0, turn: 0, gauge: 0, works: false, dt, aim: m.aim, clear: false });
        } else if (m.his) driven(m, m.his(), dt);
        else drive(m, dt);
        const far = Math.hypot(m.x - me.x, m.y - me.y),
          za = height(m.x + m.dx, m.y + m.dy),
          zb = height(m.x - m.dx, m.y - m.dy);
        if (m.his === "stands" && (far > reach || za === null || zb === null)) {
          yard.cars.setVisibleAt(m.slot, false);
          yard.shade.setVisibleAt(m.slot, false);
          continue;
        }
        if (far > reach * 1.15 || za === null || zb === null) {
          gone(k);
          continue;
        }
        m.z += ((za + zb) / 2 - m.z) * Math.min(1, dt * 9);
        show(m, far, za - zb, m.row.pace);
      }
      for (const m of callers) visit(m, dt);
      flashes.end();
      throws.end();
      yard.cars.visible = yard.shade.visible = out2.length > 0 || callers.some((m) => m.here);
    },
  };
};
