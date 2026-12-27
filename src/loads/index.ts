import * as THREE from "three";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import { bodyOf, type Crashing, type Other } from "../crash/cars.ts";
import { mended } from "../crash/rule.ts";
import type { Throws } from "../crash/thrown.ts";
import type { Person } from "../people/folk";
import { sounds } from "../games/sounds";
import { happen } from "../core/happens";
import { clash, type Clashing } from "../physics/clash.ts";
import { BED } from "../physics/rides.ts";
import { type Mount, taken } from "../player/taken";
import { recorded } from "../sound/recorded";
import { lost, weightOf } from "../traffic/weight.ts";
import { bed } from "./bed.ts";
import { pile, type Pile } from "./drawn.ts";
import {
  apart,
  around,
  type Bar,
  type Bed,
  boxOf,
  comes,
  forgotten,
  isLow,
  type Load,
  loads,
  looks,
  numbers,
  type Piece,
  piecesOf,
  spares,
  touches,
  weighs,
  yard,
} from "./rule.ts";

interface Spot {
  x: number;
  y: number;
}
/** A round piece of ground that is taken. What lies is driven round; before what still rolls a car only brakes. */
export interface Round extends Spot {
  z: number;
  r: number;
  stuck: boolean;
}
/** One time that he let a load go. */
interface Fall {
  row: Load;
  model: string;
  many: number;
  pile: number;
  hurt: boolean;
  told: boolean;
}
interface Loose extends Bar {
  z: number;
  vx: number;
  vy: number;
  falls: number;
  place: THREE.Matrix4;
  half: THREE.Vector3;
  kilos: number;
  tone: number;
  since: number;
  of: Fall;
  /** Its row in the physics while it moves. */
  slot: number | null;
  /** Where it is on the truck until the physics has told of it. */
  rides: THREE.Matrix4 | null;
  /** Until then no car and nothing of his meets it again. */
  deaf: number;
  mine: number;
  /** It lies against his truck, or on it, and falls when that drives off. */
  leans: boolean;
  rounds: Round[];
}
export interface Site {
  scene: THREE.Scene;
  pose: () => {
    ride: string | null;
    x: number;
    y: number;
    z: number;
    face: number;
    ahead: number;
    speed: number;
    goes: { x: number; y: number };
  };
  out: () => boolean;
  world: Throws;
  ready: () => boolean;
  level: (x: number, y: number) => number | null;
  others: () => readonly Other[];
  crashed: Pick<Crashing, "strikes">;
  body: (ride: string | null) => { front: number; rear: number; wide: number; steel: boolean };
  people: () => readonly Person[] /** It comes at somebody on foot, or at somebody on two wheels. True when that hurts him. */;
  meets: (p: Person, from: Spot, wide: number, vx: number, vy: number) => boolean;
  tips: (box: Other, vx: number, vy: number) => boolean;
  /** He himself is brought down, or his ride is held back by so much. */
  spills: (vx: number, vy: number, up: number) => boolean;
  rams: (keeps: number, into: number, side: number) => void;
  peace: (at: Spot) => boolean;
  /** Gets something ready to be drawn, so that nobody waits when it is needed. */
  warm: (things: readonly THREE.Object3D[]) => void;
}
const LEANS = 0.12,
  TALL = 1.9,
  LOW = 0.6,
  EACH = 0.9,
  SOON = 0.12,
  AGAIN = 0.4,
  /** So long nothing that left his truck hits that truck. */ LEAVES = 3,
  STOREY = 1.6,
  LOOKS = 0.5,
  SHY = 1.2,
  MARGIN = 45,
  CARRIES = 4,
  HEARS = 40;
const spot = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  size = new THREE.Vector3(),
  now2 = new THREE.Quaternion();
const SOUND = { logs: { goes: "blow metal", lands: "axe wall", rate: 0.62 } } as const;
/** What the working trucks let go, from the moment he holds the signal until nobody sees it any more. The rules are in rule.ts, the numbers in loads.json; the bodies are in the physics as long as they move, and this keeps them afterwards. */
export const loading = (site: Site) => {
  const { say, wants } = recorded(sounds()),
    all: Loose[] = [],
    piles = new Map<string, Pile>(),
    hull = {};
  let state: Bed = { does: "full" },
    carried: Mount | string | null = null,
    waits: { piece: Piece; at: number; tone: number }[] = [],
    fall: Fall | null = null,
    count = 0,
    changed = 0,
    stale = false,
    moved = false,
    looked = 0,
    filled = 0,
    sounded = -99,
    struck = -99,
    rounds: Round[] = [],
    box: [number, number, number, number] | null = null;
  const now = (): number => uni.uT.value,
    modelOf = (): string => {
      const { ride } = site.pose();
      return taken.now?.model ?? ride ?? "";
    },
    heard = (p: Spot) => ({
      left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look),
      far: Math.hypot(p.x - me.x, p.y - me.y),
    });
  const seen = (p: Spot): boolean => !mended(Infinity, p.x - me.x, p.y - me.y, me.look);
  const barOf = (one: Loose): void => {
    const m = one.place.elements;
    Object.assign(one, { x: m[12], y: -m[14], z: m[13], ax: m[8], ay: -m[10] });
    one.rounds.forEach((d, k) => {
      const on = one.rounds.length > 1 ? (k / (one.rounds.length - 1)) * 2 - 1 : 0;
      d.x = one.x + one.ax * on;
      d.y = one.y + one.ay * on;
      d.z = one.z - one.r;
      d.stuck = one.slot === null;
    });
  };
  /** What he drives as a box, with some room round it. */
  const hisHull = (room: number): Parameters<typeof touches>[1] | null => {
    const { ride, face } = site.pose(),
      body = ride ? site.body(ride) : null;
    return (
      body && {
        x: me.x,
        y: me.y,
        dx: Math.cos(face),
        dy: Math.sin(face),
        front: body.front + room,
        rear: body.rear - room,
        wide: body.wide + room * 2,
      }
    );
  };
  const drops = (one: Loose): void => {
    if (one.slot !== null) site.world.leaves(one.slot);
    all.splice(all.indexOf(one), 1);
    stale = true;
  };
  /** Gives one to the physics as it lies or hangs there. */
  const throws = (one: Loose, speed: readonly [number, number, number], group: number, rode: boolean): boolean => {
    one.place.decompose(spot, turn, size);
    const from = turn.clone(),
      at: [number, number, number] = [spot.x, spot.y, spot.z],
      { row } = one.of;
    let was = spot.y,
      at0 = now();
    const slot = site.world.throws(
      {
        at,
        boxes: [boxOf({ half: [one.half.x, one.half.y, one.half.z] }, [from.x, from.y, from.z, from.w])],
        kilos: one.kilos,
        speed,
        hit: at,
        dense: row.dense,
        round: true,
        rode,
        pile: group,
      },
      (lies, out, o) => {
        const t = now(),
          dt = t - at0,
          fell = one.falls;
        one.rides = null;
        one.place.compose(
          spot.set(out[o], out[o + 1], out[o + 2]),
          turn.set(out[o + 3], out[o + 4], out[o + 5], out[o + 6]).multiply(from),
          one.half,
        );
        one.vx = lies ? 0 : out[o + 7];
        one.vy = lies ? 0 : -out[o + 8];
        if (dt > 0) {
          one.falls = (out[o + 1] - was) / dt;
          was = out[o + 1];
          at0 = t;
        }
        if (fell < -1.5 && one.falls > fell / 3) thuds(one, -fell / 7);
        if (lies) {
          one.slot = null;
          one.falls = 0;
        }
        barOf(one);
        if (lies)
          one.leans =
            one.z - one.r > (site.level(one.x, one.y) ?? one.z) + LEANS &&
            hisHull(0.6) !== null &&
            touches(one, hisHull(0.6)!) !== null;
      },
    );
    if (slot === null) return false;
    one.slot = slot;
    return true;
  };
  const thuds = (one: Loose, much: number): void => {
    const t = now();
    if (t - sounded < numbers.quiet / 1000) return;
    sounded = t;
    const row = SOUND[one.of.row.kind];
    say(row.lands, heard(one), { much: Math.min(1, 0.25 + much), rate: row.rate * (0.9 + (one.tone % 3) * 0.1) });
  };
  /** What lies moves again, and with it all that lies on it or against it. */
  const wakes = (one: Loose, vx: number, vy: number, up: number): void => {
    count += 1;
    const group = [one];
    for (const a of group)
      for (const b of all)
        if (
          b.slot === null &&
          !b.rides &&
          !group.includes(b) &&
          Math.abs(a.z - b.z) < 1 &&
          Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 12 &&
          apart(a, b) < 0.08
        )
          group.push(b);
    for (const [k, a] of group.entries())
      if (throws(a, k ? [0, 0, 0] : [vx, up, -vy], count, false) && !k) {
        a.vx = vx;
        a.vy = vy;
      }
  };
  const makes = (piece: Piece, tone: number, of: Fall): void => {
    const half = new THREE.Vector3(...piece.half),
      rides = new THREE.Matrix4().makeTranslation(...piece.at),
      t = now(),
      { goes } = site.pose(),
      r = half.x;
    const one: Loose = {
      x: 0,
      y: 0,
      z: 0,
      ax: 0,
      ay: 0,
      r,
      vx: goes.x,
      vy: goes.y,
      falls: 0,
      place: new THREE.Matrix4().multiplyMatrices(bed.place, rides),
      half,
      kilos: piece.kilos,
      tone,
      since: t,
      of,
      slot: null,
      rides,
      deaf: t + AGAIN,
      mine: t + LEAVES,
      leans: false,
      rounds: Array.from({ length: 1 + 2 * Math.ceil(half.z / EACH / 2) }, () => ({
        x: 0,
        y: 0,
        z: 0,
        r: r + 0.12,
        stuck: false,
      })),
    };
    const [left, up, ahead] = piece.leaves;
    now2.setFromRotationMatrix(bed.place);
    spot.set(left, up, ahead).applyQuaternion(now2);
    const speed: [number, number, number] = [spot.x + goes.x, spot.y, spot.z - goes.y];
    all.push(one);
    /** Without the physics it lies beside the truck at once. */
    if (!throws(one, speed, of.pile, true)) {
      const c = 2.4 + all.length * 0.05;
      one.rides = null;
      one.place.decompose(spot, turn, size);
      spot.x -= Math.sin(site.pose().face) * c;
      spot.z -= Math.cos(site.pose().face) * c;
      spot.y = (site.level(spot.x, -spot.z) ?? spot.y) + r;
      one.place.compose(spot, turn, size);
    }
    one.place.scale(half);
    barOf(one);
    stale = true;
  };
  const begins = (row: Load, model: string): void => {
    const { goes } = site.pose(),
      t = now();
    if (around(me, goes.x, goes.y, MARGIN, CARRIES).some(site.peace)) {
      note({ symbol: "", says: "Not here" }, 1600);
      return;
    }
    if (!site.ready()) return;
    const pieces = piecesOf(row);
    for (const one of spares(all, pieces.length, seen, me)) drops(one);
    count += 1;
    fall = { row, model, many: pieces.length, pile: count, hurt: false, told: false };
    state = { does: "drops", since: t };
    waits = pieces.map((piece, tone) => ({ piece, tone, at: t + row.opens * row.begins }));
    if (taken.now) taken.now.bare = true;
    wants(SOUND[row.kind].lands);
    say(SOUND[row.kind].goes, undefined, { much: 0.7, rate: 0.7 });
    happen("dropped", row.kind, pieces.length);
  };
  /** Whoever is in the way of what rolls gets out of it, or is brought down. */
  const people = (): void => {
    const rolls = all.filter((o) => o.slot !== null && Math.hypot(o.vx, o.vy) > numbers.hits);
    if (!rolls.length) return;
    for (const p of site.people())
      for (const o of rolls) {
        const v = Math.hypot(o.vx, o.vy),
          far = numbers.near + v * numbers.warns;
        if (Math.abs(p.x - o.x) > far || Math.abs(p.y - o.y) > far || o.z - o.r > p.z + TALL || o.z < p.z - LOW)
          continue;
        const t = comes(o, o.vx, o.vy, p, LOOKS);
        if (t === null || t > numbers.warns) continue;
        if (t > SOON) {
          p.shy = { x: o.x, y: o.y, dx: o.vx / v, dy: o.vy / v, left: SHY };
          continue;
        }
        if (site.meets(p, o, 2 * Math.hypot(o.ax, o.ay), o.vx, o.vy)) {
          o.of.hurt = true;
          thuds(o, 0.4);
        }
        break;
      }
    if (now() - struck < 2 || me.lift > 1) return;
    const { ride, z } = site.pose();
    if (ride && site.body(ride).steel) return;
    for (const o of rolls) {
      const t = comes(o, o.vx, o.vy, me, LOOKS);
      if (t === null || t > SOON || o.z - o.r > z + TALL || o.z < z - LOW) continue;
      struck = now();
      o.of.hurt = site.spills(o.vx * 0.5, o.vy * 0.5, 1) || o.of.hurt;
      break;
    }
  };
  const bodied = (o: Loose): Clashing => {
    const long = Math.hypot(o.ax, o.ay);
    return bodyOf(
      {
        x: o.x,
        y: o.y,
        face: long ? Math.atan2(o.ay, o.ax) : 0,
        vx: o.vx,
        vy: o.vy,
        front: Math.max(o.r, long),
        rear: -Math.max(o.r, long),
        wide: 2 * o.r,
      },
      o.kilos,
    );
  };
  /** Cars and buses that run into it, or that it rolls into. Whoever rides a bicycle falls off. */
  const wheeled = (): void => {
    if (!box) return;
    const [x0, y0, x1, y1] = box,
      t = now(),
      near = site.others().filter((c) => c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1);
    if (near.length)
      for (const o of [...all]) {
        if (t < o.deaf || o.rides) continue;
        for (const c of near) {
          const hit =
            Math.abs(c.z - o.z) < STOREY && Math.abs(c.x - o.x) + Math.abs(c.y - o.y) < 16 ? touches(o, c) : null;
          if (!hit) continue;
          if ((c as { fleet?: string }).fleet === "bikes") {
            if (o.slot !== null && Math.hypot(o.vx, o.vy) > numbers.hits && site.tips(c, o.vx, o.vy)) o.of.hurt = true;
            continue;
          }
          const got = site.crashed.strikes(c, bodied(o), hit, hit.n, numbers.wakes);
          if (!got) continue;
          o.deaf = t + AGAIN;
          if (o.slot === null) wakes(o, got.by.vx, got.by.vy, 0.3);
          break;
        }
      }
  };
  /** What he drives runs into what lies there: it moves, and he feels it. */
  const his = (): void => {
    const pose = site.pose(),
      t = now(),
      v = Math.abs(pose.ahead);
    if (v > 0.2 && pose.ride)
      for (const o of all)
        if (o.leans && o.slot === null) {
          o.leans = false;
          wakes(o, 0, 0, 0);
        }
    if (!pose.ride || !site.out() || me.lift > 1.6 || v < numbers.wakes) return;
    const body = site.body(pose.ride),
      hull2 = hisHull(0)!,
      way = pose.ahead < 0 ? pose.face + Math.PI : pose.face;
    for (const o of [...all]) {
      if (
        t < o.mine ||
        o.rides ||
        Math.abs(o.z - pose.z) > STOREY ||
        Math.hypot(o.vx, o.vy) > 1 ||
        Math.abs(o.x - me.x) + Math.abs(o.y - me.y) > 16
      )
        continue;
      const hit = touches(o, hull2);
      if (!hit) continue;
      if (!body.steel) {
        if (o.slot !== null) continue;
        if (v > numbers.slow) {
          site.spills(pose.goes.x * 0.6, pose.goes.y * 0.6, 1.4);
          return;
        }
        site.rams(0, 0, way);
        return;
      }
      const him = bodyOf(
          { x: me.x, y: me.y, face: pose.face, vx: pose.goes.x, vy: pose.goes.y, ...body },
          weightOf(pose.ride),
        ),
        r = clash(bodied(o), him, hit, hit.n);
      if (r.into < numbers.wakes) continue;
      o.mine = t + AGAIN;
      const keeps = Math.max(0, Math.min(1, 1 + (r.b.vx * Math.cos(way) + r.b.vy * Math.sin(way)) / v));
      site.rams(keeps, v * (1 - keeps), way);
      thuds(o, r.into / 14);
      if (o.slot === null) wakes(o, r.a.vx, r.a.vy, 0.3);
    }
  };
  const pileOf = (model: string): Pile => {
    let own = piles.get(model);
    if (!own) {
      own = pile(site.scene, loads[model]);
      piles.set(model, own);
      site.warm([own.all]);
    }
    return own;
  };
  const draws = (moving: boolean): void => {
    if (!moving && !moved && !stale) return;
    if (moving !== moved) {
      moved = moving;
      stale = true;
    }
    for (const model of new Set([...piles.keys(), ...all.map((o) => o.of.model)])) {
      const own = pileOf(model);
      own.draws(
        all.filter((o) => o.of.model === model),
        stale,
      );
      /** The picture of the shadows is not made anew in every frame, so what rolls has none. */
      own.all.castShadow = !moving;
    }
    if (stale) {
      rounds = all.flatMap((o) => o.rounds);
      changed += 1;
    }
    stale = false;
    box = all.length
      ? all.reduce<[number, number, number, number]>(
          (b, o) => [
            Math.min(b[0], o.x - 9),
            Math.min(b[1], o.y - 9),
            Math.max(b[2], o.x + 9),
            Math.max(b[3], o.y + 9),
          ],
          [Infinity, Infinity, -Infinity, -Infinity],
        )
      : null;
  };
  /** The truck under him now: another one brings its own load along, and beside the tracks of the station an empty one is loaded again. */
  const minds = (dt: number): void => {
    const { ride, speed } = site.pose(),
      model = modelOf(),
      t = now(),
      mount = ride ? (taken.now ?? ride) : null,
      row = ride ? (loads[model] as Load | undefined) : undefined;
    if (mount !== carried) {
      carried = mount;
      state = taken.now?.bare ? { does: "bare" } : { does: "full" };
      waits = [];
      filled = 0;
    }
    if (!row) {
      lost.ride = null;
      bed.open = bed.gone = 0;
      return;
    }
    pileOf(model);
    if (state.does === "drops") {
      while (waits.length && waits[0].at <= t && fall) {
        const { piece, tone } = waits.shift()!;
        makes(piece, tone, fall);
      }
      if (!waits.length && t - state.since > row.opens) {
        state = { does: "bare" };
        note({ symbol: "", says: "Empty. Wait by the tracks at the station to load again" }, 4200);
      }
    }
    if (state.does === "bare") {
      filled = speed < yard.still && Math.hypot(me.x - yard.x, me.y - yard.y) < yard.far ? filled + dt : 0;
      if (filled > yard.seconds) {
        state = { does: "full" };
        if (taken.now) taken.now.bare = undefined;
        filled = 0;
        note({ symbol: "", says: "Loaded again" }, 2400);
      }
    }
    Object.assign(bed, looks(row, state, t));
    lost.ride = bed.gone >= 1 ? ride : null;
    lost.kilos = weighs(row);
  };
  return {
    all,
    /** What the button of the signal does when he holds it, or null when there is nothing to let go. */
    load: (): { says: string; goes: () => void } | null => {
      const model = modelOf(),
        row = site.pose().ride ? (loads[model] as Load | undefined) : undefined;
      return row && state.does === "full"
        ? {
            says: row.says,
            goes: () => {
              begins(row, model);
            },
          }
        : null;
    },
    /** Once his timber truck is open, the physics has it low behind its cab until it is loaded again: a high one would throw the logs that still lie on it into the air. */
    hull: (): { of: object; model: string } | null =>
      isLow(state) && site.pose().ride && modelOf() in loads ? { of: hull, model: BED } : null,
    /** What lies in the street, as circles: for whoever drives there, and those near a spot for whoever walks there. */
    rounds: (): readonly Round[] => rounds,
    posts: (x: number, y: number): readonly Round[] =>
      box && x > box[0] && x < box[2] && y > box[1] && y < box[3]
        ? rounds.filter((d) => Math.abs(d.x - x) < HEARS / 10 && Math.abs(d.y - y) < HEARS / 10)
        : [],
    /** Counts what came to lie and what went away, for whoever keeps a picture of the street. */
    mark: (): number => changed,
    step: (dt: number): void => {
      minds(dt);
      if (!all.length && !stale) return;
      const t = now();
      for (const o of all)
        if (o.rides) {
          o.place.multiplyMatrices(bed.place, o.rides).scale(o.half);
          barOf(o);
        }
      people();
      wheeled();
      his();
      const moving = all.some((o) => o.slot !== null);
      if (t - looked > LOOKS) {
        looked = t;
        for (const o of [...all])
          if (forgotten(o, t, seen(o), Math.hypot(o.x - me.x, o.y - me.y)) || site.peace(o)) drops(o);
        if (fall && !fall.told && !waits.length && !all.some((o) => o.of === fall && o.slot !== null)) {
          fall.told = true;
          if (!fall.hurt && all.some((o) => o.of === fall)) happen("settled", fall.row.kind, fall.many);
        }
      }
      draws(moving);
    },
  };
};
