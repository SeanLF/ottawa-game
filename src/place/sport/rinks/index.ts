import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lots, me } from "../../../base/core/runtime-globals.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { layers, world as settings } from "../../../base/core/world-settings.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { lay } from "../../ground/bridges/bridge-decks.ts";
import { type Act, strideOf } from "../../nature/water/skate-stride.ts";
import type { Laid } from "../../street/furniture/index.ts";
import type { Fixture } from "../../street/furniture/lamps.ts";
import { banks, SITS } from "../../street/sitting/seat-registry.ts";
import { shod } from "../ski-slopes/footwear.ts";
import { type Game, kickOff, play } from "./hockey-simulation.ts";
import { boxOf, frostOf, kept, type Sheet, sheets } from "./ice-sheets.ts";
import {
  circle,
  type Frame,
  frameOf,
  type Loop,
  loopOf,
  spotOf,
  type Turner,
  topOf,
  widest,
  world,
} from "./loop-paths.ts";
import places from "./places.json" with { type: "json" };
import { pools, rimShows } from "./pool-layouts.ts";
import { type Built, build, type Rink } from "./rink-meshes.ts";
import rules from "./rinks.json" with { type: "json" };
import { raised } from "./splash-pad.ts";

interface Body {
  calm: boolean;
  kind: number;
  size: number;
  act: Act;
  seed: number;
}
interface Open {
  built: Built;
  sheet: Sheet;
  turners: (Turner & Body)[];
  game: Game | null;
  team: Body[];
  sitting: (Body | null)[];
  clear: () => void;
}
interface Known {
  rink: Rink;
  loop: Loop;
  frame: Frame;
  open: Open | null;
  laid: boolean;
}
const chance = lots(2917),
  between = ([a, b]: number[]) => a + (b - a) * chance(),
  STICKS = 24;
const named = "rink";
const box = (from: THREE.Vector3, to: THREE.Vector3, wide: number, tall: number) => {
  const way = to.clone().sub(from),
    long = way.length();
  return new THREE.BoxGeometry(wide, tall, long)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way.normalize()))
    .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
};
export const rinks = async (
  scene: THREE.Scene,
  height: (x: number, y: number) => number | null,
  lampLay?: (fixtures: readonly Fixture[]) => Laid,
) => {
  const folk = await company(scene),
    boots = await shod(scene, folk, false, rules.boots),
    all: Known[] = (places as Rink[]).map((rink) => {
      const loop = loopOf(rink.ring);
      return { rink, loop, frame: frameOf(loop), open: null, laid: false };
    });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6338, roughness: 0.7 }),
    stick = new THREE.InstancedMesh(
      mergeGeometries([
        box(new THREE.Vector3(0.12, 1.02, 0.2), new THREE.Vector3(0.95, 0.05, 0.42), 0.035, 0.025),
        box(new THREE.Vector3(0.93, 0.05, 0.43), new THREE.Vector3(1.18, 0.05, 0.36), 0.02, 0.08),
      ]),
      wood,
      STICKS,
    ),
    puck = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }),
      4,
    );
  for (const m of [stick, puck]) {
    m.visible = false;
    m.count = 0;
    m.receiveShadow = true;
    scene.add(m);
  }
  const pick = (young: number, pace: number, how: "skate" | "sit"): Body => {
    const calm = chance() < rules.skate.calm,
      child = chance() < young && folk.all.length > folk.grown,
      kind = child
        ? folk.grown + Math.floor(chance() * (folk.all.length - folk.grown))
        : Math.floor(chance() * folk.grown),
      { acts } = folk.all[kind],
      [first, count, fps] = acts.sit ?? acts.stand;
    return {
      calm,
      kind,
      size: between(rules.skate.size),
      act: how === "sit" ? [first, count, fps, chance() * count] : strideOf(acts, pace, calm, chance()),
      seed: Math.floor(chance() * 4096),
    };
  };
  const start = (known: Known) => {
    const { rink, loop, frame } = known,
      built = build(rink, loop, height),
      row = rules.kinds[rink.kind];
    if (!built) return;
    const { level, group, seats, posts, solids } = built,
      sheet = { ring: rink.ring, level, box: boxOf(rink.ring), frost: frostOf(rink.kind), posts, solids },
      most = widest(loop),
      game = row.game ? kickOff(frame.long, frame.wide, row.game) : null,
      placed = lampLay ? lampLay(built.lamps) : { posts: [], clear: () => {} };
    posts.push(...placed.posts);
    group.name = named;
    scene.add(group);
    sheets.add(sheet);
    if (!known.laid) {
      const [ax, ay, bx, by] = sheet.box,
        n = Math.ceil((bx - ax) / 2) + 3,
        rows = Math.ceil((by - ay) / 2) + 3;
      known.laid = true;
      lay({
        name: "",
        dry: 1,
        rings: [[...rink.ring, rink.ring[0]].map(([x, y]) => [x, y, level, level] as [number, number, number, number])],
        v: [],
        t: [],
        grid: { x: ax - 1, y: ay - 1, n, z: new Array(n * rows).fill(level) },
        roads: [],
        truss: [],
        when: () => uSeason.value.x >= sheet.frost,
      });
    }
    known.open = {
      built,
      sheet,
      game,
      team: game ? game.players.map(() => pick(rules.game.young, 4, "skate")) : [],
      sitting: seats.map(() => (chance() < 0.55 ? pick(rules.skate.young, 0, "sit") : null)),
      clear: placed.clear,
      turners: game
        ? []
        : Array.from({ length: Math.min(row.most, Math.round(loop.area / row.each)) }, () => {
            const pace = between(rules.skate.pace);
            return {
              ...pick(rules.skate.young, pace, "skate"),
              pace,
              s: chance() * loop.long,
              out: rules.skate.inner + chance() * (most - rules.skate.inner),
            };
          }),
    };
  };
  const stop = (known: Known) => {
    if (!known.open) return;
    const { built, sheet, clear } = known.open;
    clear();
    scene.remove(built.group);
    built.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    sheets.delete(sheet);
    known.open = null;
  };
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3(),
    size = new THREE.Vector3();
  const set = (m: THREE.InstancedMesh, x: number, y: number, z: number, face: number, big: number) => {
    if (m.count >= m.instanceMatrix.count) return;
    m.setMatrixAt(m.count, at.compose(spot.set(x, z, -y), turn.setFromAxisAngle(up, face), size.setScalar(big)));
    m.count += 1;
    m.instanceMatrix.needsUpdate = true;
  };
  const basins = pools.map((pool) => ({ pool, made: null as ReturnType<typeof raised> | null }));
  const fill = (snow: number) => {
    for (const b of basins) {
      const {
          pool: {
            loop,
            name,
            full,
            rim: [, high],
          },
        } = b,
        far = Math.hypot(loop.mid[0] - me.x, loop.mid[1] - me.y);
      if (b.made && far > rules.reach + 60) {
        scene.remove(b.made.group);
        b.made.group.traverse((o) => {
          if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        b.made = null;
        kept.delete(name);
      }
      if (!b.made && far < rules.reach) {
        const top = topOf(loop, height);
        if (top === null) continue;
        b.made = raised(b.pool, top + 0.03, (x, y) => height(x, y) ?? top);
        scene.add(b.made.group);
        if (high > 0.2)
          kept.set(name, {
            box: boxOf(loop.at),
            solids: b.made.solids,
            when: () => rimShows(b.pool, uSeason.value.x),
          });
      }
      if (b.made) {
        b.made.wet.visible = snow < full;
        b.made.group.visible = rimShows(b.pool, snow);
      }
    }
  };
  let asked = -9,
    peopled = false;
  const benched = () => all.flatMap(({ open }) => (open ? [open] : []));
  banks.set("rinks", {
    near: () => benched().flatMap(({ built: { seats } }) => seats.map((s) => ({ ...s, z: s.z + SITS }))),
    sat: () =>
      peopled ? benched().flatMap(({ built: { seats }, sitting }) => seats.filter((_, k) => sitting[k])) : [],
  });
  return (dt: number, now: number) => {
    const snow = uSeason.value.x;
    if (now - asked > 0.5 || now < asked) {
      asked = now;
      fill(snow);
      for (const k of all) {
        const far = Math.hypot(k.loop.mid[0] - me.x, k.loop.mid[1] - me.y),
          wanted = snow >= frostOf(k.rink.kind) && (k.rink.world === "both" || Boolean(me.dream));
        if (k.open && (!wanted || far > rules.reach + 60)) stop(k);
        else if (!k.open && wanted && far < rules.reach) {
          start(k);
          break;
        }
      }
    }
    const { hour } = settings.get(),
      [from, to] = rules.hours,
      busy = layers().people && me.lift < 90 && hour >= from && hour < to;
    stick.count = puck.count = 0;
    peopled = busy;
    for (const { built } of benched()) built.shines?.();
    boots.begin();
    if (busy)
      for (const { open, loop, frame } of all) {
        if (!open || Math.hypot(loop.mid[0] - me.x, loop.mid[1] - me.y) > rules.people) continue;
        const {
          built: { level, seats },
          turners,
          game,
          team,
          sitting,
        } = open;
        circle(loop, turners, dt);
        for (const t of turners) {
          const { x, y, face } = spotOf(loop, t);
          if (t.kind < folk.grown)
            boots.put(t.kind, t.calm ? "skate-calm" : "skate", { x, y, z: level + 0.005, face }, t.size, t.act, t.seed);
          else folk.put(t.kind, x, y, level + 0.01, face, t.size, t.act, t.seed);
        }
        seats.forEach((s, k) => {
          const b = sitting[k];
          if (b) folk.put(b.kind, s.x, s.y, s.z, s.face, b.size, b.act, b.seed);
        });
        if (!game) continue;
        play(game, Math.min(dt, 0.05), chance);
        game.players.forEach((p, k) => {
          const [x, y] = world(frame, p.u, p.v),
            fast = Math.hypot(p.du, p.dv),
            face =
              frame.turn + (fast > 0.4 ? Math.atan2(p.dv, p.du) : Math.atan2(game.puck.v - p.v, game.puck.u - p.u)),
            b = team[k];
          folk.put(b.kind, x, y, level + 0.01, face, b.size, b.act, b.seed);
          set(stick, x, y, level, face, (folk.all[b.kind].tall / 1.75) * b.size);
        });
        const [x, y] = world(frame, game.puck.u, game.puck.v);
        set(puck, x, y, level + 0.03, 0, 1);
      }
    for (const m of [stick, puck]) {
      m.visible = m.count > 0;
      m.boundingSphere = null;
    }
  };
};
