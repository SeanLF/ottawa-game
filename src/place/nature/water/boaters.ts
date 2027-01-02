import * as THREE from "three";
import { iceForms, openIce } from "../../../base/contracts/surfaces.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { lots, me, uni } from "../../../base/core/runtime-globals.ts";
import { layers, world as settings } from "../../../base/core/world-settings.ts";
import { recorded } from "../../../base/sound/sample-events.ts";
import { sounds } from "../../../base/sound/synth.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { shore } from "../../../play/player/shore.ts";
import { shod } from "../../sport/ski-slopes/footwear.ts";
import { type Aboard, banks, offered, type Seat, SITS } from "../../street/sitting/seat-registry.ts";
import { placed } from "../../street/sitting/vehicle-seating.ts";
import {
  type BoatKind,
  boatRow,
  boatRules,
  fits,
  type Helm,
  isBoat as isBoatKind,
  navigable,
  paceAt,
  paddle,
} from "./boat-rules.ts";
import rules from "./boaters.json" with { type: "json" };
import { boat, coat } from "./boats.ts";
import { dockAt } from "./dock.ts";
import { docked } from "./floating-docks.ts";
import { narrows } from "./lock-gates.ts";
import { forTools, toolAt, toolOf } from "./paddle-models.ts";
import {
  crewBeat,
  crew as crews,
  heldAt,
  holds,
  idle,
  inHands,
  isPaddled,
  lessonOf,
  type Paddled,
  boats as paddled,
  type Side,
  sizes,
  strokeAt,
  stroked,
  tipOf,
} from "./paddle-rules.ts";
import { letters } from "./police-boat-model.ts";
import { rowed } from "./rowing-state.ts";
import { type Guest, guestsAt, seatsAt } from "./seated-guests.ts";
import { settled } from "./seated-people.ts";
import type { Place } from "./shore-plants.ts";
import { type Act, aside, strideOf, swayAt } from "./skate-stride.ts";
import { laid } from "./skateway.ts";
import { type Edges, lane, onward, type Ride, roundThings, STEP, type Stop, whereOn } from "./skating-lanes.ts";
import type { Splash } from "./splash.ts";
import { comfort } from "./winter-refreshments.ts";

interface Skater {
  ride: Ride;
  pace: number;
  calm: boolean;
  kind: number;
  size: number;
  act: Act;
  seed: number;
}
interface Afloat {
  at?: Helm;
  ride: Ride;
  what: number;
  pace: number;
  crew: { kind: number; act: number[]; seed: number }[];
}
type Ashore = { x: number; y: number; z: number };
export interface BoatOffer {
  key: object;
  model: BoatKind;
  rent?: number | null;
  his?: boolean;
  x: number;
  y: number;
  take: (board: (s: Seat) => boolean) => { shore: Ashore | null; people: string[]; first: boolean } | null;
}
interface Ground {
  snow: () => number;
  month: () => number;
  wet: (x: number, y: number) => number | null;
  height: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
}
const LESSON = "paddle-2",
  chance = lots(4177),
  between = ([a, b]: number[]) => a + (b - a) * chance();
const anyone = () => Math.floor(chance() * 4096);
const SHIPPED = [0.27, -0.27].map((x) => ({
  ...holds(),
  at: [x, paddled.rowing.seat[1] + 0.02, -1.25] as [number, number, number],
  way: [0, 0, 1] as [number, number, number],
}));
const wanted = (metres: number, every: number, most: number) => Math.min(most, Math.round(metres / every));
export const waterside = async (
  scene: THREE.Scene,
  world: Ground & {
    wake?: (x: number, y: number, z: number, face: number, pace: number, long: number) => void;
    ring?: (s: Splash) => void;
  },
) => {
  const course = await laid(scene),
    folk = await company(scene),
    boots = await shod(scene, folk, false, rules.skaters.most),
    { list } = folk,
    fleet = rules.kinds.map((k) => boat(k.name, rules.room)),
    skaters: Skater[] = [],
    afloat: Afloat[] = [];
  for (const m of fleet) scene.add(m);
  const cutters = fleet[rules.kinds.findIndex((k) => k.name === "police-boat")],
    word = letters(),
    words = new THREE.InstancedMesh(word.geometry, word.material, rules.room);
  words.instanceMatrix = cutters.instanceMatrix;
  words.visible = false;
  words.count = 0;
  scene.add(words);
  const kept = new Map<BoatKind, Helm>(),
    sound = recorded(sounds());
  sound.wants("lapping");
  const held = holds(),
    when: { side: Side; u: number } = { side: 1, u: 0 },
    inHand = new THREE.Matrix4(),
    seated = new THREE.Matrix4(),
    blades = forTools((name) => {
      const m = new THREE.InstancedMesh(toolOf(name), coat, rules.room * 2);
      m.count = 0;
      m.visible = false;
      m.castShadow = m.receiveShadow = true;
      m.name = `paddles ${name}`;
      scene.add(m);
      return m;
    });
  let taught = false;
  folk
    .learn(LESSON)
    .then(() => {
      taught = true;
    })
    .catch((e: unknown) => {
      console.warn("nobody paddles", String(e));
    });
  const rings = (kind: Paddled, of: Side, u: number, x: number, y: number, z: number, face: number): void => {
    for (const side of inHands(kind, of)) {
      heldAt(kind, "pulls", side, u, held);
      const [left, , on] = tipOf(kind, held, side),
        c = Math.cos(face),
        s = Math.sin(face);
      world.ring?.({ x: x + c * on - s * left, y: y + s * on + c * left, z, speed: 0.9, size: 0.12 });
    }
  };
  let active: Aboard | null = null,
    tended = 0,
    his: {
      model: BoatKind;
      now: () => Helm;
      pace: () => number;
      shoves: (x: number, y: number, spin: number) => void;
    } | null = null;
  const water = (x: number, y: number): number | null =>
    narrows(x, y) || world.solid(x, y) || (pier.stands() && dockAt(x, y)) ? null : world.wet(x, y);
  const share = (k: (typeof rules.kinds)[number]) => (past() ? k.then : me.dream ? k.dream : k.today);
  const drifts = (k: (typeof rules.kinds)[number]): number => (k.seats.length ? share(k) : 0);
  const openWater = (): boolean => navigable(world.month(), world.snow());
  const pier = docked(scene, openWater);
  const afloatHere = (model: BoatKind): boolean =>
    openWater() && rules.kinds.some((k) => k.name === model && share(k) > 0);
  const dry = (x: number, y: number): boolean =>
    !world.solid(x, y) && (world.wet(x, y) === null || world.deck(x, y) !== null) && world.height(x, y) !== null;
  const getShore = ({ x, y, z }: Helm, far = boatRules.shore): Ashore | null => {
    const fit = (a: number, b: number): boolean =>
      dry(a, b) && Math.abs((world.deck(a, b) ?? world.height(a, b) ?? z) - z) < boatRules.land;
    const at = shore(x, y, (a, b) => !fit(a, b), fit, far);
    if (!at) return null;
    const [a, b] = at,
      deck = world.deck(a, b),
      base = world.height(a, b);
    return { x: a, y: b, z: deck !== null && Math.abs(deck - z) < boatRules.land ? deck : (base ?? z) };
  };
  const into = (model: BoatKind, start: Helm, board: (seat: Seat) => boolean): boolean => {
    if (active || !afloatHere(model)) return false;
    const row = boatRow[model],
      startAt = { ...start, v: 0 },
      seat: Seat = { ...startAt },
      its = isPaddled(model) ? model : null,
      berth = {
        x: 0,
        z: its ? paddled[its].seat[0] : (row.sits ?? 0),
        road: 0,
        stepX: 0,
        stepZ: 0,
        floor: row.floor,
        turn: its && paddled[its].back ? 2 : 0,
        ...(its && { sits: paddled[its].seat[1] - paddled[its].floor }),
      },
      stroke = idle();
    const back = its !== null && paddled[its].back === true,
      inside = (): boolean => settings.get().camera === "eyes";
    let eyes = inside();
    if (back && !eyes) seat.looks = Math.PI;
    let now = startAt,
      spoke = 0,
      leaving = false,
      pace = row.narrow?.pace ?? row.pace,
      looked2 = 0;
    const on: Aboard = {
      says: "Get off",
      gone: false,
      open: true,
      wish: 0,
      steer: 0,
      camera: row.shot,
      stands: false,
      side: -1,
      step: { x: now.x, y: now.y },
      mid: { x: now.x, y: now.y },
      floor: now.z,
      road: now.z,
      dx: 1,
      dy: 0,
      v: 0,
      goes: (dt) => {
        tended = uni.uT.value;
        if (back && inside() !== eyes) {
          eyes = !eyes;
          me.look += Math.PI;
        }
        if (!afloatHere(model)) {
          active = rowed.now = null;
          on.gone = true;
          return;
        }
        if (!leaving && offered.within && !offered.boards) {
          if (row.narrow && uni.uT.value > looked2) {
            looked2 = uni.uT.value + 0.3;
            const may = paceAt(now, row, water);
            pace += Math.sign(may - pace) * Math.min(1, Math.abs(may - pace));
          }
          now = paddle(now, { ...row, pace }, on.wish ?? 0, on.steer ?? 0, dt, water);
          if (its) {
            rowed.now = { kind: its, stroke };
            if (stroked(stroke, its, on.wish ?? 0, on.steer ?? 0, dt)) {
              sound.say("lapping", undefined, { much: 0.7 });
              rings(its, stroke.side, stroke.u, seat.x, seat.y, now.z, seat.face);
            }
          } else if (!row.narrow && Math.abs(now.v) > 0.4 && Math.abs(on.wish ?? 0) > 0.1 && (spoke -= dt) <= 0) {
            sound.say("lapping", undefined, { much: 0.7 });
            spoke = boatRules.stroke;
          }
          kept.set(model, now);
        }
        set(dt);
      },
      land: () => {
        leaving = true;
        active = rowed.now = null;
        kept.set(model, { ...now, v: 0 });
        return getShore(now) ?? now;
      },
    };
    const set = (dt: number): void =>
      placed(seat, on, { ...now, dx: Math.cos(now.face), dy: Math.sin(now.face), rise: 0 }, berth, dt);
    set(Infinity);
    if (!board(seat)) return false;
    active = on;
    his = {
      model,
      now: () => now,
      pace: () => pace,
      shoves: (x, y, spin) => {
        const to = { ...now, x: now.x + x, y: now.y + y, face: now.face + spin };
        if (fits(to, model, water)) now = to;
      },
    };
    tended = uni.uT.value;
    kept.set(model, now);
    return true;
  };
  const offers = function* (x: number, y: number): Generator<BoatOffer> {
    if (!openWater() || active) return;
    for (const b of afloat) {
      const model = rules.kinds[b.what].name;
      if (!isBoatKind(model) || !b.at || Math.hypot(b.at.x - x, b.at.y - y) > boatRules.reach) continue;
      yield {
        key: b,
        model,
        x: b.at.x,
        y: b.at.y,
        take: (board) => {
          const k = afloat.indexOf(b),
            at = b.at;
          if (k < 0 || !at || Math.hypot(at.x - me.x, at.y - me.y) > boatRules.reach) return null;
          const land = getShore(at, rules.reach);
          if ((!land && b.crew.length) || !into(model, at, board)) return null;
          afloat.splice(k, 1);
          return { shore: land, people: b.crew.map(({ kind }) => list[kind].id), first: true };
        },
      };
    }
    for (const b of pier.boats(boatRules.reach))
      if (Math.hypot(b.at.x - x, b.at.y - y) <= boatRules.reach && afloatHere(b.kind))
        yield {
          key: b,
          model: b.kind,
          x: b.at.x,
          y: b.at.y,
          rent: b.rent,
          take: (board) => {
            if (!into(b.kind, b.at, board)) return null;
            pier.leaves(b);
            return { shore: null, people: [], first: true };
          },
        };
    for (const [model, at] of kept)
      if (afloatHere(model) && Math.hypot(at.x - x, at.y - y) <= boatRules.reach)
        yield {
          key: at,
          model,
          x: at.x,
          y: at.y,
          his: true,
          take: (board) => (into(model, at, board) ? { shore: null, people: [], first: false } : null),
        };
  };
  const borrow = (model: BoatKind, board: (seat: Seat) => boolean): boolean => {
    if (!afloatHere(model)) return false;
    const existing = kept.get(model);
    if (existing && Math.hypot(existing.x - me.x, existing.y - me.y) <= boatRules.reach)
      return into(model, existing, board);
    const tryAt = (x: number, y: number): Helm | null => {
      const z = water(x, y);
      if (z === null) return null;
      const at = { x, y, z, face: me.look, v: 0 };
      return fits(at, model, water) ? at : null;
    };
    const at =
      tryAt(me.x, me.y) ??
      (() => {
        const edge = shore(
          me.x,
          me.y,
          (x, y) => water(x, y) === null,
          (x, y) => tryAt(x, y) !== null,
          boatRules.reach,
        );
        return edge ? tryAt(...edge) : null;
      })();
    return !!at && into(model, at, board);
  };
  const pose = (kind: number, name: string, fast = 1) => {
    const [first, count, fps] = list[kind].acts[name] ?? list[kind].acts.stand;
    return [first, count, fps * fast, chance() * count];
  };
  const warm = comfort(scene),
    poses = new WeakMap<Place | Guest, { kind: number; act: number[]; size: number; seed: number }>();
  let guests: Guest[] = [],
    near: Stop[] = [],
    looked = [1e9, 1e9, 0];
  const look = () => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 20 && looked[2] === lane.size) return;
    looked = [me.x, me.y, lane.size];
    near = [...lane.values()]
      .filter((n) => Math.hypot(n.x - me.x, n.y - me.y) < rules.reach)
      .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    warm.refill(near);
    guests = near.flatMap(guestsAt);
  };
  const start = (): Ride | null => {
    const n = near[Math.floor(chance() * near.length)];
    return n ? { line: n.line, s: n.k + chance() * 0.9, forth: chance() < 0.5, side: 0 } : null;
  };
  const gone = (at: { x: number; y: number } | null) =>
    !at || Math.hypot(at.x - me.x, at.y - me.y) > rules.reach * 1.15;
  const place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at3 = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const skate = (dt: number, now: number, open: boolean) => {
    const { every, most, pace, size, sway, edge, dream, calm } = rules.skaters,
      clear = me.dream ? dream : edge,
      want = open ? wanted(near.length * STEP, every, most) : 0;
    while (skaters.length > want) skaters.pop();
    if (skaters.length < want) {
      const ride = start();
      if (ride) {
        const kind = Math.floor(chance() * list.length),
          fast = between(pace),
          slow = chance() < calm;
        skaters.push({
          calm: slow,
          ride: { ...ride, side: 0.12 + chance() * 0.8 },
          pace: fast,
          kind,
          size: between(size),
          act: strideOf(list[kind].acts, fast, slow, chance()),
          seed: anyone(),
        });
      }
    }
    for (let k = skaters.length - 1; k >= 0; k -= 1) {
      const p = skaters[k];
      p.ride = onward(lane, p.ride, p.pace * dt);
      const at = whereOn(lane, p.ride, (n) => roundThings(n, clear));
      if (!at || gone(at)) {
        skaters.splice(k, 1);
        continue;
      }
      const { right, turn: veer } = swayAt(p.act, now),
        nx = Math.sin(at.face),
        ny = -Math.cos(at.face);
      const dx = at.x - me.x,
        dy = at.y - me.y,
        over =
          right * sway +
          (me.lift < 3 ? aside(dx * Math.cos(at.face) + dy * Math.sin(at.face), dx * nx + dy * ny + right * sway) : 0);
      boots.put(
        p.kind,
        p.calm ? "skate-calm" : "skate",
        { x: at.x + nx * over, y: at.y + ny * over, z: at.z + 0.005, face: at.face + veer * 0.18 },
        p.size,
        p.act,
        p.seed,
      );
    }
  };
  const float = (dt: number, now: number, open: boolean) => {
    const { every, most, edge, dream } = rules.boats,
      clear: Edges = me.dream ? [dream, dream] : [edge, edge],
      want = open ? wanted(near.length * STEP, every, most) : 0;
    while (afloat.length > want) afloat.pop();
    if (afloat.length < want) {
      const ride = start(),
        all = rules.kinds.reduce((a, k) => a + drifts(k), 0);
      let pick = chance() * all,
        what = 0;
      while (what < rules.kinds.length - 1 && (pick -= drifts(rules.kinds[what])) > 0) what += 1;
      if (ride && !(what === 3 && afloat.some((b) => b.what === 3)))
        afloat.push({
          ride: { ...ride, side: what === 3 ? 0.25 : 0.2 + chance() * 0.75 },
          what,
          pace: rules.kinds[what].pace * (0.8 + chance() * 0.4),
          crew: rules.kinds[what].seats.map((_, n) => {
            const kind = Math.floor(chance() * (n ? list.length : folk.grown));
            return { kind, act: pose(kind, "sit"), seed: anyone() };
          }),
        });
    }
    for (const m of fleet) m.count = 0;
    for (const m of Object.values(blades)) m.count = 0;
    for (let k = afloat.length - 1; k >= 0; k -= 1) {
      const b = afloat[k],
        { seats, deep } = rules.kinds[b.what];
      b.ride = onward(lane, b.ride, b.pace * dt);
      const at = whereOn(lane, b.ride, () => clear);
      if (!at || gone(at) || !share(rules.kinds[b.what])) {
        afloat.splice(k, 1);
        continue;
      }
      b.at = { ...at, v: b.pace };
      const m = fleet[b.what],
        bob = Math.sin(now * 1.3 + k) * 0.012;
      m.setMatrixAt(
        m.count,
        place.compose(at3.set(at.x, at.z - deep + bob, -at.y), turn.setFromAxisAngle(up, at.face), one),
      );
      m.count += 1;
      m.instanceMatrix.needsUpdate = true;
      world.wake?.(at.x, at.y, at.z, at.face, b.pace, rules.kinds[b.what].long);
      seats.forEach((s, n) => {
        const who = b.crew[n],
          { name } = rules.kinds[b.what];
        if (taught && isPaddled(name) && who.kind < folk.grown && !(n && paddled[name].tool === "oars")) {
          const { seat, tool, back } = paddled[name],
            face = at.face + (back ? Math.PI : 0),
            z = at.z - deep + seat[1] + bob,
            x = at.x + Math.cos(at.face) * s,
            y = at.y + Math.sin(at.face) * s,
            [first, count, fps] = list[who.kind].acts[lessonOf(name, n)],
            beat = crewBeat(b.pace / boatRow[name].pace);
          who.act[0] = first;
          who.act[1] = count;
          who.act[2] = fps * beat;
          who.act[3] = b.crew[0].seed % count;
          folk.put(who.kind, x, y, z, face, 1, who.act, who.seed);
          const m = blades[tool];
          if (Math.hypot(x - me.x, y - me.y) > crews.seen) return;
          strokeAt(name, n, (now * who.act[2] + who.act[3]) / count, when);
          seated.compose(at3.set(x, z, -y), turn.setFromAxisAngle(up, face + Math.PI / 2), one);
          const size = tool === "oars" ? 1 : (sizes[list[who.kind].id.replace(/_\d+$/, "")] ?? 1);
          for (const side of inHands(name, when.side))
            if (m.count < rules.room * 2)
              m.setMatrixAt(
                m.count++,
                toolAt(heldAt(name, "pulls", side, when.u, held), size, inHand).premultiply(seated),
              );
          m.instanceMatrix.needsUpdate = true;
          return;
        }
        folk.put(
          b.crew[n].kind,
          at.x + Math.cos(at.face) * s,
          at.y + Math.sin(at.face) * s,
          at.z - deep + (isPaddled(name) ? paddled[name].seat[1] - SITS : -0.16) + bob,
          at.face,
          1,
          b.crew[n].act,
          b.crew[n].seed,
        );
      });
    }
    if (active && his) {
      const at = his.now();
      world.wake?.(at.x, at.y, at.z, at.face, at.v, boatRow[his.model].long);
    }
    pier.step();
    if (open)
      for (const [model, p] of [
        ...kept,
        ...[...pier.boats(rules.reach)].map((b): [BoatKind, Helm] => [b.kind, b.at]),
      ]) {
        if (!afloatHere(model) || gone(p)) continue;
        const k = rules.kinds.findIndex((row) => row.name === model),
          m = fleet[k];
        if (m.count >= rules.room) continue;
        m.setMatrixAt(
          m.count++,
          place.compose(at3.set(p.x, p.z - rules.kinds[k].deep, -p.y), turn.setFromAxisAngle(up, p.face), one),
        );
        m.instanceMatrix.needsUpdate = true;
        if (model !== "rowing" || (active && his?.model === model && kept.get(model) === p)) continue;
        seated.compose(at3, turn.setFromAxisAngle(up, p.face + Math.PI / 2), one);
        for (const oar of SHIPPED)
          if (blades.oars.count < rules.room * 2)
            blades.oars.setMatrixAt(blades.oars.count++, toolAt(oar, 1, inHand).premultiply(seated));
        blades.oars.instanceMatrix.needsUpdate = true;
      }
    words.count = cutters.count;
  };
  const stay = (open: boolean, month: number, now: number) => {
    if (!open) return;
    const [from, to] = rules.swimming,
      warm = month >= from && month <= to;
    for (const p of settled()) {
      if (Math.hypot(p.x - me.x, p.y - me.y) > rules.stay) continue;
      if (p.does === "moor") {
        const m = fleet[0];
        if (m.count < rules.room) {
          m.setMatrixAt(
            m.count,
            place.compose(at3.set(p.x, p.z - rules.kinds[0].deep, -p.y), turn.setFromAxisAngle(up, p.face), one),
          );
          m.count += 1;
          m.instanceMatrix.needsUpdate = true;
        }
        continue;
      }
      if (p.does === "swim" && !warm) continue;
      let who = poses.get(p);
      if (!who) {
        const kind = Math.floor(chance() * list.length);
        who = {
          kind,
          act: pose(kind, p.does === "sit" ? "sit" : chance() < 0.5 ? "talk" : "hear"),
          size: between(rules.skaters.size),
          seed: anyone(),
        };
        poses.set(p, who);
      }
      const deep =
        p.does === "swim" ? list[who.kind].tall * who.size - rules.head - Math.sin(now * 1.1 + p.x) * 0.02 : 0;
      folk.put(who.kind, p.x, p.y, p.z - deep, p.face, who.size, who.act, who.seed);
    }
  };
  const rest = (open: boolean) => {
    if (open)
      for (const g of guests) {
        if (Math.hypot(g.x - me.x, g.y - me.y) > rules.winter.stay) continue;
        let who = poses.get(g);
        if (!who) {
          const kind = Math.floor(chance() * folk.grown);
          who = { kind, act: pose(kind, g.does), size: between(rules.skaters.size), seed: anyone() };
          poses.set(g, who);
        }
        folk.put(who.kind, g.x, g.y, g.z, g.face, who.size, who.act, who.seed);
      }
  };
  let frozen = false,
    busy = false;
  banks.set("ice", {
    near: () => (frozen ? near.flatMap(seatsAt).map((s) => ({ ...s, z: s.z + SITS })) : []),
    sat: () => (busy ? guests.filter((g) => g.does === "sit") : []),
  });
  const lamps = () => {
    const lit = afloat.flatMap((b) => {
      const at = b.at,
        name = rules.kinds[b.what].name;
      if (!at || !isBoatKind(name)) return [];
      const { long } = boatRow[name];
      return [{ x: at.x, y: at.y, z: at.z, dx: Math.cos(at.face), dy: Math.sin(at.face), front: long / 2 }];
    });
    if (active && his) {
      const at = his.now(),
        { long } = boatRow[his.model];
      lit.push({ x: at.x, y: at.y, z: at.z, dx: Math.cos(at.face), dy: Math.sin(at.face), front: long / 2 });
    }
    return lit;
  };
  const step = (dt: number, now: number) => {
    if (active && now - tended > boatRules.stroke) active = rowed.now = null;
    look();
    boots.begin();
    const shown = me.lift < 90 && layers().people,
      snow = world.snow(),
      month = world.month();
    frozen = openIce(snow);
    busy = frozen && shown;
    course(snow, month);
    warm.tend(frozen, iceForms(snow));
    skate(dt, now, shown && openIce(snow));
    rest(shown && openIce(snow));
    float(dt, now, shown && navigable(month, snow));
    stay(shown && Boolean(me.dream) && snow < 0.05, month, now);
    for (const m of [...fleet, ...Object.values(blades), words]) {
      m.visible = m.count > 0;
      m.boundingSphere = null;
    }
  };
  return Object.assign(step, {
    offers,
    borrow,
    openWater,
    afloat,
    water,
    folk,
    sizes: boatRow,
    wake: world.wake,
    his: () => (active ? his : null),
    lamps,
  });
};
