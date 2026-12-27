import { balks } from "../taking/oath";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { company } from "../people/bodies";
import { me, uni } from "../core/core";
import type { Shy } from "../people/beside.ts";
import { sounds } from "../games/sounds";
import { recorded } from "../sound/recorded";
import { oldWave, past } from "../core/past";
import { drives as ways, kerbs } from "../road/roads";
import { keep, type Pace } from "../transit/pace";
import { type Person, type Plan, queue } from "../transit/queue";
import { type Box, sight } from "../transit/sight";
import { type Moment, spot, type Spot, type Trip } from "../transit/timetable";
import { garage, packed, type Vehicle } from "../traffic/wheels";
import { type Berth, placed } from "../seats/aboard.ts";
import { besides, HEARD, OFFERS } from "../transit/along.ts";
import { eases, hailed, hails, NODS } from "../seats/hail.ts";
import { type Aboard, banks, offered, type Seat } from "../seats/places.ts";
import { world } from "../core/world";
import { happen } from "../core/happens.ts";
import { type Drawn, footed } from "./drawn.ts";
import { bends, driven } from "./drive.ts";
import { guide, type Guided, leading, TAKES, unled } from "./led.ts";
import { type Car, linesOf, meeting, raised, type Rule, roundOf, whereAt } from "./line.ts";
import { lines } from "./street";
import { type Team, teams } from "./teams";
import rules from "./trams.json" with { type: "json" };

type Land = Parameters<typeof queue>[2] & { cars: () => Box[] };
type Walker = Person & { shy?: Shy };
interface Post {
  x: number;
  y: number;
  r: number;
  moving: boolean;
}
interface Pair extends Guided {
  teams: [Team, Team];
  slot: number;
}
type Coach = Box & { team?: Team };
interface Tram extends Car {
  by: "electric" | "horse";
  rule: Rule;
  nose: number;
  pair: Pair | null;
  trip: Trip | null;
  now: Moment;
  pace: Pace;
  gap: number;
  held: number;
  bold: number;
  load: number;
  full: number;
  roll: number;
  slot: number;
  paint: number;
  crew: number;
  boxes: Coach[];
  rung: number /** How it climbs, and -1 while its front end goes last: the people stay where they are when it goes back. */;
  rise: number;
  flip: 1 | -1 /** When it was last offered to him, and for how long while it stood. */;
  called: number;
  told: number /** He took it from its driver, and how fast it goes. It keeps no timetable until he has left it far behind. */;
  own: { v: number } | null /** Its driver has seen him. */;
  nods: boolean /** It has moved already in this frame. */;
  moved: boolean;
}
/** How far beside the rails somebody is still in its way, and how far one hears that it means him. */
const BODY = 1.6,
  HEARS = 1.9,
  NOWHERE: readonly Post[] = [];
const NEAR = 60,
  SHADE = 170,
  HALF = 1,
  DOORS = 1.3,
  AGAIN = 0.61803,
  { floor, pitch, benches, motorman, places } = rules.electric.car,
  stall = rules.horse.car,
  MUZZLE = 1.25,
  REAR = 2.66,
  LEADS = 2.85,
  STANDS = 0.3,
  PLATFORM = 3.42,
  ACROSS = 14,
  ENDS = 0.5,
  BENDS = 9,
  LEAVES = 150,
  STEPS = 2.4,
  NIGH = 8,
  HOPS = 5.7,
  FORGETS = 32;
const HORSES = [stall.apart, -stall.apart].map(
  (aside): Drawn => ({ horse: 0, pin: null, floor: 0, seat: 0, at: [], pace: 1, aside }),
);
const part = (v: number): number => v - Math.floor(v);
/** The trams of 1893. The electric ones are open cars in summer and closed ones with a stove in the snow; the horse trams are small closed cars behind two horses, and stand on runners in the snow. They follow the rails and a timetable, ring for whoever is in their way, and take up the people at their stops. */
export const trams = async (scene: THREE.Scene, land: Land, soon: (dt: number) => number) => {
  const lists = await Promise.all(
      ["tram-1", "horsecar-1"].map((name) =>
        fetch(`/models/rides/${name}.json`).then((r) => {
          if (!r.ok) throw new Error(`${name}.json ${r.status}`);
          return r.json() as Promise<Vehicle[]>;
        }),
      ),
    ),
    list = lists.flat(),
    kindOf = (id: string): number => list.findIndex((v) => v.id === id);
  const [yard, town, net, drives] = await Promise.all([
    garage(scene, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), list, rules.most, false),
    company(scene),
    ways(),
    teams(scene),
  ]);
  const near = kerbs(net.ways),
    over = raised(net.ways),
    meets = meeting(net),
    rides: Coach[] = [],
    close: Box[] = [],
    { say, wants } = recorded(sounds()),
    first = { electric: kindOf("tram"), horse: kindOf("horsecar") },
    bars = kindOf("yoke");
  wants("tram gong", "horsecar bell", "rail squeal");
  const men = town.list.flatMap(({ id }, k) => (id.startsWith("Male") ? [k] : []));
  const harness = (): Pair => {
    const one = drives.harness(HORSES[0], Math.random),
      two = drives.harness(HORSES[1], Math.random);
    two.hide = one.hide;
    two.points = one.points;
    return { ...unled(), teams: [one, two], slot: -1 };
  };
  const sorts = (["electric", "horse"] as const).map((by) => {
      const rule: Rule = rules[by],
        body = list[first[by]],
        front = by === "horse" ? stall.team + MUZZLE : body.front,
        { book, cars } = linesOf(
          lines.filter((l) => l.by === by),
          over,
          rule,
          { front, rear: body.rear, meets },
        ),
        paints = rule.paints.map((c) => packed(new THREE.Color(c))),
        fleet = new Map<Trip, Tram>();
      return {
        by,
        book,
        fleet,
        cars: cars.map((c, k): Tram => {
          const pair = by === "horse" ? harness() : null;
          return {
            ...c,
            by,
            rule,
            nose: front,
            pair,
            trip: null,
            now: { s: 0, v: 0, stop: 0, door: 0 },
            pace: { late: 0, rate: 1 },
            gap: Infinity,
            held: 0,
            bold: 0,
            load: 0.2 + c.seed * 0.5,
            full: 0.4,
            roll: 0,
            slot: -1,
            paint: paints[(by === "horse" ? k : c.line) % paints.length],
            crew: k + (by === "horse" ? 40 : 0),
            boxes: [
              {
                ...(by === "electric" && { model: "tram", tall: 3.5 }),
                id: by === "horse" ? "horsecar" : "tram",
                x: 1e9,
                y: 0,
                z: 0,
                dx: 1,
                dy: 0,
                front,
                rear: body.rear,
                wide: body.wide,
                v: 0,
                team: pair?.teams[0],
              },
            ],
            rung: -99,
            rise: 0,
            flip: 1,
            called: -99,
            told: 0,
            own: null,
            nods: false,
            moved: false,
          };
        }),
      };
    }),
    all = sorts.flatMap(({ cars }) => cars),
    fleetOf = (t: Tram): Map<Trip, Tram> => sorts[t.by === "horse" ? 1 : 0].fleet;
  const beside = (x: number, y: number, dx: number, dy: number): number => {
    for (let d = 2.7; d < 13; d += 0.4) if ((near(x + dy * d, y - dx * d)?.off ?? 9) > 0.6) return d;
    return 3;
  };
  const planOf = (by: Tram["by"]): Plan => ({
    ...rules.wait,
    inside: false,
    dream: false,
    old: true,
    place: (path, s, k) => {
      const p = spot(path, Math.max(0.5, s - (by === "horse" ? 4.2 : 1.6) + k * 0.85)),
        d = beside(p.x, p.y, p.dx, p.dy) + (k % 2) * 0.7;
      return { x: p.x + p.dy * d, y: p.y - p.dx * d, face: Math.atan2(p.dx, -p.dy) };
    },
    door: ({ boxes: [b] }, x, y) => {
      const along = by === "horse" ? -REAR : Math.max(-2.3, Math.min(2.3, (x - b.x) * b.dx + (y - b.y) * b.dy));
      return [b.x + b.dx * along + b.dy * DOORS, b.y + b.dy * along - b.dx * DOORS];
    },
  });
  const queues = await Promise.all(sorts.map(({ by, book, fleet }) => queue(book, fleet, land, planOf(by))));
  const place = new THREE.Matrix4(),
    bar = new THREE.Matrix4(),
    seat = new THREE.Matrix4(),
    move = new THREE.Matrix4(),
    ahead = new THREE.Vector3(),
    up = new THREE.Vector3(),
    left = new THREE.Vector3(),
    tint = new THREE.Vector4(),
    act = [0, 1, 0, 0],
    mid: Spot = { x: 0, y: 0, dx: 1, dy: 0, kind: 0 },
    fore = { ...mid },
    aft = { ...mid },
    him: Box = { x: 0, y: 0, z: 0, dx: 1, dy: 0, front: 0.4, rear: -0.4, wide: 0.8, v: 0 };
  const floorAt = (x: number, y: number, kind: number): number | null =>
    (kind === 1 ? land.deck(x, y) : null) ?? land.height(x, y);
  let frame = 0,
    clock = -1e9,
    his: { t: Tram; n: number; seat: Seat; on: Aboard } | null = null;
  const gong = (t: Tram, far: number, every = 2.2): void => {
    if (uni.uT.value - t.rung < every || far > rules.bell) return;
    t.rung = uni.uT.value;
    const [b] = t.boxes,
      way = { left: Math.sin(Math.atan2(b.y - me.y, b.x - me.x) - me.look), far };
    if (t.by === "horse") say("horsecar bell", way);
    else for (const after of [0, 0.26]) say("tram gong", way, { after });
  };
  const gives = (slot: number): -1 => {
    if (slot >= 0) {
      yard.cars.setVisibleAt(slot, false);
      yard.shade.setVisibleAt(slot, false);
      yard.slots.push(slot);
    }
    return -1;
  };
  /** He is put down where he is. */
  const drops = (): void => {
    if (his) his.on.gone = true;
    his = null;
  };
  const leaves = (t: Tram): void => {
    t.slot = gives(t.slot);
    if (t.pair) t.pair.slot = gives(t.pair.slot);
  };
  const rests = (t: Tram): void => {
    if (his?.t === t) drops();
    t.own = null;
    if (t.trip) fleetOf(t).delete(t.trip);
    t.trip = null;
    t.boxes[0].x = 1e9;
    leaves(t);
  };
  /** Whoever walks on the rails steps aside when it rings; it brakes for those who are still there. */
  const rings = (t: Tram, nose: number, v: number): void => {
    const [b] = t.boxes,
      reach = Math.min(24, 5 + v * 2.6);
    for (const p of land.crowd() ?? []) {
      const ahead = (p.x - b.x) * b.dx + (p.y - b.y) * b.dy - t.nose;
      if (ahead < -0.4 || ahead > reach) continue;
      spot(t.path, Math.min(t.path.long, nose + ahead), mid);
      const side = Math.abs((p.y - mid.y) * mid.dx - (p.x - mid.x) * mid.dy);
      if (side > HEARS || Math.abs(p.z - b.z) > 2) continue;
      (p as Walker).shy = { x: mid.x, y: mid.y, dx: mid.dx, dy: mid.dy, left: 1.6 };
      if (side < BODY) {
        t.gap = Math.min(t.gap, Math.max(0.05, ahead - 0.4));
        gong(t, Math.hypot(p.x - me.x, p.y - me.y), 5);
      }
    }
  };
  /** What is ahead of it: carts, other trams, people, and he himself. */
  const mind = (t: Tram, dt: number): void => {
    const [b] = t.boxes,
      nose = t.now.s + t.nose,
      v = t.now.v * t.pace.rate;
    if ((frame + t.crew) % 3) t.gap -= v * dt;
    else {
      close.length = 0;
      for (const c of land.cars()) if (Math.abs(c.x - b.x) < 45 && Math.abs(c.y - b.y) < 45) close.push(c);
      for (const o of all)
        if (o !== t && Math.abs(o.boxes[0].x - b.x) < 45 && Math.abs(o.boxes[0].y - b.y) < 45) close.push(o.boxes[0]);
      const seen = sight(t.path, nose, v, b.wide / 2, close, null, t.bold > 0);
      t.gap = seen.gap;
      t.held = seen.what === "vehicle" && (t.own ? t.own.v < STANDS : t.pace.rate < 0.05) ? t.held + dt * 3 : 0;
      if (t.held > 9) {
        t.bold = 5;
        t.held = 0;
      }
      if (t.now.stop < 0) rings(t, nose, v);
      if (me.lift < 2 && !me.indoors && !offered.carried && Math.hypot(me.x - b.x, me.y - b.y) < 30) {
        him.x = me.x;
        him.y = me.y;
        him.z = b.z;
        close.length = 0;
        close.push(him);
        const he = sight(t.path, nose, v, b.wide / 2, close, null, false).gap;
        if (he < t.gap) {
          t.gap = he;
          gong(t, Math.hypot(me.x - b.x, me.y - b.y));
        }
      }
    }
    t.bold -= dt;
  };
  /** Somebody on a car or beside it: `turn` to the left of its way, `pace` when he walks. */
  const sit = (
    b: Box,
    who: number,
    x: number,
    y: number,
    z: number,
    name: string,
    own: number,
    turn = 0,
    base = place,
    pace = 0,
  ): void => {
    const [first, count, fps, speed] = town.all[who].acts[name] ?? town.all[who].acts.stand;
    act[0] = first;
    act[1] = count;
    act[2] = pace && speed ? (fps * pace) / speed : fps;
    act[3] = own % count;
    town.set(
      who,
      b.x,
      b.y,
      seat.copy(base).multiply(move.makeRotationY(turn).setPosition(x, y, z)),
      act,
      own,
      false,
      0,
      0,
      null,
      false,
    );
  };
  const sitter = (t: Tram, n: number): [who: number, own: number] | null => {
    const own = part((n + 1) * AGAIN + t.seed);
    return own < t.load
      ? [Math.floor(part((n + 3) * 0.7549 + t.seed) * town.list.length), Math.floor(own * 4096)]
      : null;
  };
  const benchAt = (n: number): number => (Math.floor(n / places.length) - (benches - 1) / 2) * pitch;
  const aboard = (t: Tram, open: boolean): void => {
    const b = t.boxes[0],
      driver = men[(t.crew * 3) % men.length];
    if (t.pair) {
      const { pair } = t,
        ahead = (pair.x - b.x) * b.dx + (pair.y - b.y) * b.dy >= 0 ? 1 : -1;
      if (leading(pair)) sit(b, driver, 0, 0, -LEADS, "walk", t.crew * 97, 0, bar, stall.led);
      else if (!t.own)
        sit(b, driver, 0.05, stall.floor, stall.driver * ahead, "stand", t.crew * 97, ahead > 0 ? 0 : Math.PI);
      for (let n = 0; n < stall.rows * 2; n += 1) {
        const one = sitter(t, n),
          left = n % 2 ? -1 : 1;
        if (one && n > 1 && n < stall.rows * 2 - 2)
          sit(
            b,
            one[0],
            left * stall.side * t.flip,
            stall.floor,
            (Math.floor(n / 2) - (stall.rows - 1) / 2) * stall.pitch * t.flip,
            "sit",
            one[1],
            (-left * t.flip * Math.PI) / 2,
          );
      }
      return;
    }
    if (!t.own) sit(b, driver, 0.02, floor, motorman, "stand", t.crew * 97);
    if (!open) return;
    sit(b, men[(t.crew * 5 + 1) % men.length], -0.55, floor, -motorman - 0.1, "stand", t.crew * 61);
    for (let n = 0; n < benches * places.length; n += 1) {
      const one = sitter(t, n);
      if (one && !(his?.t === t && his.n === n))
        sit(b, one[0], places[n % places.length] * t.flip, floor, benchAt(n) * t.flip, "sit", one[1]);
    }
  };
  const draws = (t: Tram, p: Pair, far: number, dt: number): void => {
    guide(p, t, t.boxes[0], dt);
    if (p.slot < 0) p.slot = yard.slots.pop() ?? -1;
    if (p.slot < 0) return;
    const c = Math.cos(p.face),
      s = Math.sin(p.face),
      kind = spot(t.path, t.now.s, mid).kind,
      base = t.boxes[0].z,
      front = floorAt(p.x + c, p.y + s, kind) ?? base,
      rear = floorAt(p.x - c, p.y - s, kind) ?? base,
      shape = (bars + Number(leading(p))) * 2 + (far < NEAR ? 0 : 1),
      z = (front + rear) / 2;
    ahead.set(c, (front - rear) / 2, -s).normalize();
    left.set(-s, 0, -c);
    up.crossVectors(ahead, left).normalize();
    bar.makeBasis(left, up, ahead).setPosition(p.x, z + 0.02, -p.y);
    yard.cars.setGeometryIdAt(p.slot, yard.shapeAt[shape]).setMatrixAt(p.slot, bar).setVisibleAt(p.slot, true);
    yard.cars.setColorAt(p.slot, tint.set(t.paint, 0, 0, 0) as unknown as THREE.Color);
    p.teams.forEach((team, k) => {
      drives.show(team, HORSES[k], bar, Math.abs(p.v), p.face, c, s, z, dt);
    });
  };
  /** Puts its box where it is now. It says no where there is no ground yet, or too far away. */
  const stands = (t: Tram): boolean => {
    spot(t.path, t.now.s, mid);
    spot(t.path, Math.min(t.path.long, t.now.s + HALF), fore);
    spot(t.path, Math.max(0, t.now.s - HALF), aft);
    const [b] = t.boxes;
    if (Math.hypot(mid.x - me.x, mid.y - me.y) > rules.see) {
      b.x = 1e9;
      return false;
    }
    const ex = fore.x - aft.x,
      ey = fore.y - aft.y,
      l = Math.hypot(ex, ey),
      straight = l > HALF * 1.3,
      dx = straight ? ex / l : mid.dx,
      dy = straight ? ey / l : mid.dy,
      za = floorAt(mid.x - dx * 2, mid.y - dy * 2, mid.kind),
      zb = floorAt(mid.x + dx * 2, mid.y + dy * 2, mid.kind);
    if (za === null || zb === null) {
      b.x = 1e9;
      return false;
    }
    if (dx * b.dx + dy * b.dy < -0.5) t.flip = t.flip > 0 ? -1 : 1;
    b.x = mid.x;
    b.y = mid.y;
    b.z = (za + zb) / 2;
    b.dx = dx;
    b.dy = dy;
    b.v = t.now.v * t.pace.rate;
    t.rise = (zb - za) / 4;
    return true;
  };
  const show = (t: Tram, dt: number, closed: number): void => {
    const [b] = t.boxes,
      { dx, dy } = b,
      far = Math.hypot(b.x - me.x, b.y - me.y);
    if (!past(b.x, b.y)) {
      if (his?.t === t) drops();
      leaves(t);
      return;
    }
    if (t.slot < 0) {
      t.slot = yard.slots.pop() ?? -1;
      if (t.slot < 0) {
        b.x = 1e9;
        return;
      }
    }
    const kind = footed(first[t.by], closed),
      shape = kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
    ahead.set(dx, t.rise, -dy).normalize();
    left.set(-dy, 0, -dx);
    up.crossVectors(ahead, left).normalize();
    place.makeBasis(left, up, ahead).setPosition(b.x, b.z + 0.02, -b.y);
    t.roll += b.v * dt;
    yard.cars.setGeometryIdAt(t.slot, yard.shapeAt[shape]).setMatrixAt(t.slot, place).setVisibleAt(t.slot, true);
    yard.shade
      .setGeometryIdAt(t.slot, yard.shadeAt[kind * 2 + 1])
      .setMatrixAt(t.slot, place)
      .setVisibleAt(t.slot, far < SHADE && uni.uNight.value < 0.8);
    yard.cars.setColorAt(t.slot, tint.set(t.paint, t.roll, 0, 0) as unknown as THREE.Color);
    if (t.pair) draws(t, t.pair, far + me.lift * 0.6, dt);
    if (far + me.lift < rules.people) aboard(t, kind === first.electric);
    if (far < rules.watch) rides.push(b);
  };
  /** He drives it along its rails. It brakes by itself for what stands on them, and when nobody holds the handle. At the end of the line the horses are led round before it can go back. */
  const driving = (t: Tram, own: { v: number }, dt: number): boolean => {
    mind(t, dt);
    const { s } = t.now,
      end = (s < t.turns ? t.turns : t.path.long) - s,
      wish = his?.t === t ? (his.on.wish ?? -1) : -1,
      led = t.pair !== null && leading(t.pair),
      waits = end < ENDS && own.v < 0.2,
      ready = waits && !led && wish > 0 && (!t.pair || t.pair.since >= TAKES);
    spot(t.path, s, fore);
    spot(t.path, Math.min(t.path.long, s + BENDS), aft);
    const corner = Math.acos(Math.max(-1, Math.min(1, fore.dx * aft.dx + fore.dy * aft.dy)));
    own.v = Math.min(
      driven(own.v, wish, t.rule.drive, waits ? 0 : Math.min(t.gap - 0.6, end - ENDS / 2), dt),
      Math.max(own.v - t.rule.drive.brake * dt, end > BENDS ? bends(corner, BENDS) : Infinity),
    );
    if (led) own.v = 0;
    if (waits && !ready && t.now.stop < 0 && t.pair) t.pair.since = 0;
    const on = ready ? (s < t.turns ? t.turns + ENDS : ENDS) : s + own.v * dt;
    t.now = { s: on, v: own.v, stop: led || (waits && !ready) ? 0 : -1, door: 0 };
    t.pace = { late: 0, rate: 1 };
    if (stands(t)) return true;
    rests(t);
    return false;
  };
  /** One tram goes on to where it is at `now`. */
  const goes = (t: Tram, now: number, dt: number): boolean => {
    if (t.own && his?.t !== t && Math.hypot(t.boxes[0].x - me.x, t.boxes[0].y - me.y) > LEAVES) {
      t.own = null;
      if (t.pair) Object.assign(t.pair, unled());
    }
    if (t.own) return driving(t, t.own, dt);
    const trip = roundOf(t, now - t.pace.late);
    if (trip !== t.trip) {
      const fleet = fleetOf(t);
      if (t.trip) fleet.delete(t.trip);
      t.trip = trip;
      if (trip) fleet.set(trip, t);
    }
    if (!trip) {
      rests(t);
      return false;
    }
    const was = t.now,
      here = Math.hypot(t.boxes[0].x - me.x, t.boxes[0].y - me.y) < rules.watch;
    if (here) mind(t, dt);
    else t.gap = Infinity;
    /** It stops for him when he looks at it from the side of the street, waits while it is offered to him, and until he is on it. */
    const [b] = t.boxes,
      over = t.told >= OFFERS,
      left =
        !here || his || over
          ? null
          : hailed(hails.him, b, t.pair ? -REAR : 0, ACROSS, undefined, t.nods ? NODS : undefined),
      stops =
        his?.t === t ? offered.boards : left !== null || (!over && b.v <= STANDS && uni.uT.value - t.called < HEARD),
      waits = stops && b.v <= STANDS;
    t.nods = left !== null;
    t.told = Math.hypot(b.x - me.x, b.y - me.y) > FORGETS ? 0 : waits && !his ? t.told + dt : t.told;
    t.pace = waits
      ? { late: t.pace.late + dt, rate: 0 }
      : keep(t.pace, was.v, dt, { gap: stops ? Math.min(t.gap, eases(b.v, left ?? 0)) : t.gap, goal: 0 });
    t.now = whereAt(t, trip, now - t.pace.late);
    if (t.now.stop >= 0) {
      if (was.stop < 0 && t.pair) t.pair.since = 0;
      if (was.stop < 0)
        t.full =
          t.now.stop === 0 || t.now.stop === trip.stops.length - 1
            ? 0.15
            : 0.15 + 0.7 * part((trip.id + t.now.stop * 31) * AGAIN);
      if (t.now.door > 0.5) t.load += Math.max(-0.12 * dt, Math.min(0.12 * dt, t.full - t.load));
    } else if (was.stop >= 0 && here) gong(t, Math.hypot(t.boxes[0].x - me.x, t.boxes[0].y - me.y));
    if (stands(t)) return true;
    if (his?.t === t) drops();
    leaves(t);
    return false;
  };
  const step = (now: number, dt: number): void => {
    const on = (past() || oldWave()) && world.get().layers.today.transit && me.lift < 400,
      jumped = Math.abs(now - clock) > 5;
    clock = now;
    frame += 1;
    rides.length = 0;
    yard.cars.visible = yard.shade.visible = on;
    if (!on || jumped || (his && !his.t.moved)) drops();
    if (!on) {
      for (const t of all) if (t.trip || t.own) rests(t);
      for (const q of queues) q.step(now, dt);
      return;
    }
    town.begin();
    const closed = uni.uSeason.value.x;
    for (const t of all) {
      if (jumped) {
        t.pace.late = 0;
        t.pace.rate = 1;
        if (t.pair) Object.assign(t.pair, unled());
      }
      if ((t.moved && !jumped) || goes(t, now, dt)) show(t, dt, closed);
      t.moved = false;
    }
    for (const q of queues) q.step(now, dt);
  };
  /** His seat goes with the tram: `x` to the left and `z` ahead in the car as it first stood, `side` the way he looks from it, 0 for ahead. */
  const seatOn = (
    t: Tram,
    n: number,
    x: number,
    z: number,
    stepX: number,
    stepZ: number,
    deck: number,
    side: number,
    stands: boolean,
  ): Seat => {
    const [b] = t.boxes,
      seat: Seat = { x: 0, y: 0, z: 0, face: 0 },
      on: Aboard = {
        goes: (dt) => {
          const now = soon(dt);
          if (on.gone || !(t.trip || t.own) || Math.abs(now - clock) > 5) {
            on.gone = true;
            return;
          }
          his = { t, n, seat, on };
          if (t.moved || goes(t, now, dt)) {
            t.moved = true;
            puts(dt);
          }
        },
        gone: false,
        says: "Ride along",
        what: "tram",
        stands,
        step: { x: 0, y: 0 },
        mid: { x: 0, y: 0 },
        side: -1,
        floor: 0,
        road: 0,
        dx: 1,
        dy: 0,
        v: 0,
        holds: () => {
          t.called = uni.uT.value;
        },
      };
    const berth: Berth = { x: 0, z: 0, stepX: 0, stepZ: 0, floor: deck + 0.02, road: 0, turn: 0 };
    let atX = x,
      atZ = z,
      flipped: 1 | -1 = 1;
    /** Its driver gets down, and he goes to the front, where the handle or the reins are. */
    on.takes = {
      says: t.rule.drive.says,
      go: () => {
        if (!t.own && balks()) return;
        const first = !t.own;
        t.own ??= { v: b.v };
        if (t.trip) fleetOf(t).delete(t.trip);
        t.trip = null;
        on.takes = undefined;
        on.wish = 0;
        on.stands = true;
        on.rings = () => gong(t, 0, 0.5);
        if (first) happen("took", t.by === "horse" ? "horse tram" : "tram");
      },
    };
    const puts = (dt: number): void => {
      const { flip } = t,
        { stand: ahead, stoop } = t.rule.drive;
      if (flip !== flipped) {
        atX = -atX;
        atZ = -atZ;
        flipped = flip;
      }
      if (on.wish !== undefined && Number.isFinite(dt)) {
        const far = Math.hypot(atX, ahead - atZ),
          goes = far > 0 ? Math.min(1, (STEPS * dt) / far) : 0;
        atX -= atX * goes;
        atZ += (ahead - atZ) * goes;
      }
      berth.x = atX;
      berth.z = atZ;
      berth.stepX = on.wish === undefined ? stepX * flip : -DOORS;
      berth.stepZ = on.wish === undefined ? stepZ * flip : atZ;
      berth.floor = deck + 0.02 - (on.wish === undefined ? 0 : stoop);
      berth.turn = on.wish === undefined ? side * flip : 0;
      placed(seat, on, { ...b, rise: t.rise }, berth, dt);
    };
    puts(Infinity);
    return seat;
  };
  /** Any tram that stands or goes slowly takes him: on an open one a free place at the side, in a horse tram the last place by the door, on a closed one the platform at the back. */
  const free = function* (x: number, y: number): Generator<Seat> {
    if (!past(x, y)) return;
    for (const t of all) {
      const [b] = t.boxes,
        { flip } = t,
        ex = x - b.x,
        ey = y - b.y;
      if (t.slot < 0 || b.v > HOPS) continue;
      const away = b.v > STANDS ? NIGH : ACROSS;
      if (!besides(b, 1, x, y, away) && !besides(b, -1, x, y, away)) continue;
      const s = (ey * b.dx - ex * b.dy) * flip < 0 ? -1 : 1;
      if (t.pair) {
        const back = ((t.pair.x - b.x) * b.dx + (t.pair.y - b.y) * b.dy >= 0 ? -1 : 1) * flip;
        yield seatOn(
          t,
          -1,
          s * stall.side,
          (back * (stall.rows - 1) * stall.pitch) / 2,
          s * 0.2,
          back * LEADS,
          stall.floor,
          -s,
          false,
        );
      } else if (footed(first.electric, uni.uSeason.value.x) !== first.electric)
        yield seatOn(t, -1, s * 0.5, -flip * PLATFORM, s, -flip * PLATFORM, floor, s, true);
      else
        for (let n = s > 0 ? places.length - 1 : 0; n < benches * places.length; n += places.length)
          if (!sitter(t, n))
            yield seatOn(t, n, places[n % places.length], benchAt(n), s * 1.02, benchAt(n), floor, 0, false);
    }
  };
  banks.set("trams", { near: free });
  /** Where the trams near a place are, as circles, and a little ahead of them: nobody walks through one, and nobody stays standing before it. */
  const posts = (x: number, y: number): readonly Post[] => {
    let out: Post[] | null = null;
    for (const {
      boxes: [b],
      now,
    } of all) {
      if (Math.abs(b.x - x) > 14 || Math.abs(b.y - y) > 14) continue;
      out ??= [];
      for (let d = b.rear + 0.8; d < b.front + (now.stop < 0 ? 5 : 0); d += 1.4)
        out.push({ x: b.x + b.dx * d, y: b.y + b.dy * d, r: now.stop < 0 ? 1.15 : 0.5, moving: true });
    }
    return out ?? NOWHERE;
  };
  return { step, rides, posts, all };
};
