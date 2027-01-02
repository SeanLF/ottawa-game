import * as THREE from "three";
import { z } from "zod";
import type { Board } from "../../../base/contracts/board.ts";
import { input } from "../../../base/core/controls.ts";
import { happen } from "../../../base/core/game-events.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { note, see } from "../../../base/core/ui-store.ts";
import { lights } from "../../../interface/hud/beacon-state.ts";
import type { Order, Person } from "../../../life/people/crowd.ts";
import type { Ride } from "../../../life/traffic/traffic.ts";
import { unseat } from "../../../place/street/street-life/unseated.ts";
import { crouched } from "../../player/crouch.ts";
import { rumble } from "../../player/haptics.ts";
import type { Module } from "..";
import { placeRules } from "../game-table.ts";
import { marker } from "../objective-marker.ts";
import { choosePlace, distance, type Place, shielded, solemn } from "../protected-places.ts";
import { firstMet } from "../shared/first-hit.ts";
import { poseTargets } from "../shared/pose-targets.ts";
import { liftSitter, type Sitter } from "../shared/seated-targets.ts";
import type { Hull } from "../shared/vehicle-list.ts";
import type { Body, Triple } from "../zombies/gun-state.ts";
import { guns } from "../zombies/guns.ts";
import { noise as gunNoise } from "../zombies/melee-sounds.ts";
import { type Field, field } from "../zombies/pathfinding-field.ts";
import { shooter } from "../zombies/shooter.ts";
import { balls } from "./balls.ts";
import { flags, holdFlag } from "./capture-the-flag.ts";
import type { Met } from "./cover-hits.ts";
import { goggles } from "./goggles.ts";
import { puffs } from "./paint-puffs.ts";
import { splats } from "./paint-splats.ts";
import { type Mark, type Player, players, type Rules } from "./players.ts";
import { aimed, type Shot, type Team } from "./shot-flight.ts";
import { noise } from "./sounds.ts";

const amount = z.number().positive(),
  numbers = z.strictObject({
    each: amount.int(),
    places: z.union([z.literal(3), z.literal(5)]),
    firstRange: amount,
    placeNear: amount,
    placeFar: amount,
    radius: amount,
    capture: amount,
    keep: amount,
    routeAttempts: amount.int(),
    least: amount,
    starts: amount,
    near: amount,
    far: amount,
    pace: amount,
    runs: amount,
    out: amount,
    safe: amount,
    hidesLeast: amount,
    hidesMost: amount,
    aimsLeast: amount,
    aimsMost: amount,
    peeks: amount.int(),
    settles: amount,
    everyLeast: amount,
    everyMost: amount,
    miss: amount,
    speed: amount,
    rounds: amount.int(),
    every: amount,
    reloads: amount,
    helps: amount,
    reaches: amount,
    waits: amount,
  });
const TEAMS = ["Blue", "Orange"] as const,
  TONES = [0x1677d2, 0xf2641a] as const,
  DOTS = ["#1677d2", "#f2641a"] as const,
  HELLO = 9,
  MOVED = 1.6,
  ASIDE = 3.2,
  AGAIN = 9,
  POSTS = 2.5,
  HINT = { mouse: "The left mouse button fires.", touch: "Tap to fire.", pad: "{fire} fires." } as const;
interface Fun {
  act: string;
  since: number;
  from: { x: number; y: number };
  lasts: number;
}
interface Passer extends Body {
  p: Person;
  seat?: Sitter;
  ride?: Ride;
}
export const start: Module["start"] = async (stage, row) => {
  const n = numbers.parse(row.numbers),
    rules: Rules = {
      each: n.each,
      starts: n.starts,
      band: [n.near, n.far],
      keep: n.keep,
      radius: n.radius,
      pace: n.pace,
      runs: n.runs,
      out: n.out,
      safe: n.safe,
      hides: [n.hidesLeast, n.hidesMost],
      aims: [n.aimsLeast, n.aimsMost],
      peeks: n.peeks,
      settles: n.settles,
      every: [n.everyLeast, n.everyMost],
      miss: n.miss,
      speed: n.speed,
      tones: TONES,
    };
  if (!stage.view) throw new Error("paintball needs a picture");
  const { view } = stage,
    { scene, camera } = view,
    crowd = stage.crowd(),
    sounds = noise(),
    all = await players(stage, scene, rules),
    paint = splats(scene, TONES),
    air = balls(scene, TONES, rules.speed),
    mist = puffs(scene),
    glass = goggles(scene, paint.map),
    fun = new Map<Person, Fun>(),
    muzzle = new THREE.Vector3(),
    from3 = new THREE.Vector3(),
    way3 = new THREE.Vector3(),
    tint = new THREE.Color();
  const got = { hits: 0, hurts: 0 },
    mark = marker(scene);
  const address = new URLSearchParams(location.search),
    preview = address.has("still") && address.get("paintPlace") === "2";
  const rejected: Place[][] = Array.from({ length: n.places }, () => []);
  let origin = { x: me.x, y: me.y };
  const chain: { place: Place; map: Field }[] = [];
  let match = preview ? { ...flags(1), score: [1, 0] as const } : flags(),
    planned = -Infinity;
  const open = (x: number, y: number): boolean =>
    stage.built(x, y) && stage.free(x, y) && !stage.highway(x, y) && !solemn({ x, y });
  const route = (p: Place): Field => field(open, p.x, p.y, n.placeFar + n.starts, placeRules.routeCell, 2 * n.placeFar);
  const target = () => chain[match.place];
  const pick = (t: number): void => {
    if (chain.length === n.places || t < planned) return;
    planned = t + n.waits;
    if (distance(origin, me) > n.firstRange) {
      chain.length = 0;
      rejected.forEach((spots) => {
        spots.length = 0;
      });
      origin = { x: me.x, y: me.y };
    }
    const last = chain.at(-1),
      skipped = rejected[chain.length];
    const site = { ...stage, walks: stage.walks(), names: stage.roads() };
    const place = last
      ? choosePlace(
          site,
          last.place,
          [n.placeNear, n.placeFar],
          [...chain.map((p) => p.place), ...skipped],
          (p) => last.map.far(p.x, p.y) <= n.placeFar,
        )
      : choosePlace(site, origin, [0, n.firstRange], skipped);
    if (!place) {
      if (last) {
        chain.pop();
        skipped.length = 0;
        rejected[chain.length].push(last.place);
      }
      if (rejected[0].length >= n.routeAttempts) rejected[0].length = 0;
      return;
    }
    chain.push({ place, map: route(place) });
    if (chain.length === n.places) {
      const next = target();
      all.flag(next.place, next.map);
      if (preview) stage.brings(next.place.x, next.place.y);
    }
  };
  let out = -99,
    safeUntil = -99,
    over = "",
    won: Team | null = null,
    begun = -1,
    told = "",
    stopped = false;
  const heard = (x: number, y: number): { left: number; far: number } => ({
    left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
    far: Math.hypot(x - me.x, y - me.y),
  });
  const spray = (x: number, y: number, height: number, team: Team, many: number, wide: number): void => {
    tint.set(TONES[team]);
    mist.burst(x, y, height, [tint.r, tint.g, tint.b], many, wide);
  };
  const amuse = (x: number, y: number, room: number): void => {
    const t = uni.uT.value;
    for (const p of crowd.people) {
      if (
        solemn(p) ||
        Math.abs(p.x - x) > room ||
        Math.abs(p.y - y) > room ||
        all.is(p) ||
        crowd.parts.get(p)?.lead ||
        crowd.parts.get(p)?.shown === "pram"
      )
        continue;
      const was = fun.get(p);
      if (was && t - was.since < AGAIN) continue;
      const small = crowd.child(p),
        cross = !small && p.own % 3 === 0;
      fun.set(p, {
        act: small ? "paint-cheer" : cross ? "fist" : "paint-laugh",
        since: t,
        from: { x, y },
        lasts: 1.4 + (p.own % 7) * 0.12,
      });
      const high = crowd.nameOf(p).startsWith("Female");
      if (cross) sounds.hey(heard(p.x, p.y), high);
      else if (!small) sounds.laugh(heard(p.x, p.y), high);
    }
  };
  const touch = (body: Passer, way: Triple): void => {
    const t = uni.uT.value;
    if (body.seat) {
      const born = liftSitter(crowd, body.seat, t);
      if (born) fun.delete(born.p);
      return;
    }
    if (body.ride) {
      const street = stage.street(),
        off = street && unseat(street, crowd, body.ride, { x: way[0], y: way[1] });
      if (off?.who) fun.delete(off.who);
    }
  };
  const mine = (): boolean => out !== -99;
  const gun = await shooter<Mark>(
    view,
    { ...guns.marker, id: "marker" },
    { ...gunNoise(), shot: () => sounds.pop(), empty: sounds.empty, load: sounds.load },
    () => {},
    () => [],
    (from, way, reach) => {
      gun.own.muzzle(muzzle);
      const own: Triple = [muzzle.x, -muzzle.z, muzzle.y],
        far = Math.min(reach, n.reaches),
        to = aimed(own, [from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far], rules.speed);
      if (to) air.send(own, to, 0, -1);
    },
  );
  const finger = await shooter<Passer>(
    view,
    { ...guns.fingergun, id: "fingergun" },
    gunNoise(),
    (body, _part, blow) => {
      touch(body, [blow.way.x, blow.way.y, blow.way.z]);
      amuse(body.x, body.y, 5);
    },
    () => [
      ...crowd.people
        .filter((p) => !solemn(p) && !shielded(p) && !all.is(p))
        .map((p) => ({ x: p.x, y: p.y, z: p.z, face: p.face, size: p.size, lean: 0.03, p })),
      ...poseTargets(stage.street(), uni.uT.value),
    ],
  );
  const meets = (from: Triple, way: Triple, far: number, shot: Shot): boolean => {
    if (solemn({ x: from[0], y: from[1] })) return true;
    const foes = all.marks(shot.team ? 0 : 1).map((body) => ({ ...body, foe: true as const })),
      you = shot.team === 1 && !mine() && !solemn(me) && uni.uT.value >= safeUntil ? stage.player() : null,
      t = uni.uT.value,
      wide = shot.team ? 0.4 : 0.55,
      self =
        you && !over
          ? {
              ...{
                x: you.x,
                y: you.y,
                z: stage.ground(you.x, you.y),
                face: me.look,
                size: 1.08 * crouched().high,
                lean: 0,
              },
              self: true as const,
            }
          : null,
      passers: Passer[] = crowd.people
        .filter(
          (p) =>
            Math.abs(p.x - from[0]) < 4 &&
            Math.abs(p.y - from[1]) < 4 &&
            !shielded(p) &&
            !all.is(p) &&
            !crowd.child(p) &&
            !crowd.spared(p) &&
            crowd.parts.get(p)?.shown !== "pram",
        )
        .map((p) => ({ x: p.x, y: p.y, z: p.z, face: p.face, size: p.size, lean: 0.03, p, passer: true as const })),
      rides = (stage.vehicles?.() ?? []).filter(
        (r) =>
          r.fleet !== "bikes" &&
          Math.hypot(r.x - from[0], r.y - from[1]) < far + Math.max(r.front - r.rear, r.wide) + 1,
      ),
      wall = firstMet({
        from,
        way,
        reach: far,
        bodies: [...foes, ...(self ? [self] : []), ...passers, ...poseTargets(stage.street(), uni.uT.value)],
        cars: rides,
        posts: stage.posts(from[0], from[1], POSTS),
        ground: (x, y) => stage.ground(x, y),
        wall: (reach) => view.ray(from3.set(from[0], from[2], -from[1]), way3.set(way[0], way[2], -way[1]), reach),
      });
    if (!wall) return false;
    const reach = wall.far,
      x = from[0] + way[0] * reach,
      y = from[1] + way[1] * reach,
      height = from[2] + way[2] * reach;
    if (solemn({ x, y })) return true;
    let does: (() => void) | null = null;
    const met: Met | null = wall.of === "car" || wall.of === "post" ? wall.met : null,
      ride = wall.of === "car" ? wall.car : undefined;
    if (wall.of === "body")
      if ("self" in wall.body.body) {
        does = () => {
          out = t;
          got.hurts += 1;
          glass.hit(TONES[1]);
          sounds.ouch();
          rumble("hit", 0.8, 0.6, 180);
        };
      } else if ("foe" in wall.body.body) {
        does = () => {
          const b = (wall.body.body as { who: Player }).who;
          all.hit(b, way);
          if (shot.who === -1) {
            got.hits += 1;
            rumble("shot", 0.4, 0.3, 60);
          }
        };
      } else if ("seat" in wall.body.body || "ride" in wall.body.body)
        does = () => touch(wall.body.body as Passer, way);
      else does = () => fun.delete((wall.body.body as Passer).p);
    else if (wall.of === "wall" && !solemn(wall.wall))
      paint.lands(wall.wall.x, wall.wall.y, wall.wall.z, wall.wall.normal, shot.team, wide);
    does?.();
    if (wall.of === "car" || wall.of === "post")
      paint.lands(
        x,
        y,
        height,
        [met!.normal[0], met!.normal[2], -met!.normal[1]],
        shot.team,
        ride ? wide * 0.8 : wide * 0.6,
        ride,
      );
    spray(x, y, height, shot.team, does ? 12 : 6, does ? 0.34 : 0.2);
    sounds.splat(heard(x, y));
    amuse(x, y, does ? 5 : 3);
    return true;
  };
  const of = (p: Person): Order | null => {
    if (shielded(p) && !all.is(p)) return null;
    const own = all.order(p, won);
    if (own) return own;
    const part = crowd.parts.get(p),
      f = fun.get(p) ?? (part?.lead && fun.get(part.lead)),
      age = f ? uni.uT.value - f.since : 99;
    if (!f || age > f.lasts + ASIDE) return null;
    if (age < f.lasts) return { act: crowd.child(p) ? "paint-cheer" : f.act, since: f.since };
    return part?.lead ? null : { act: "walk", pace: MOVED, from: f.from };
  };
  crowd.rule({
    least: n.least,
    of,
    begin: (_, dt) => {
      const you = stage.player(),
        here = you && !over && !solemn(you) ? { x: you.x, y: you.y, z: stage.ground(you.x, you.y) } : null;
      if (chain.length !== n.places) return;
      all.begin(dt, mine() ? null : here, begun >= 0 && uni.uT.value - begun > n.waits && !over, (from, way, b) => {
        air.send(from, way, b.team, 0);
        sounds.pop(heard(b.p.x, b.p.y));
      });
    },
    placed: () => {
      all.placed(paint);
    },
  });
  const lineOf = (t: number): string =>
    over ||
    (mine()
      ? `You are hit. Back in ${Math.max(1, Math.ceil(n.out - (t - out)))}.`
      : begun < 0
        ? "Looking for places to play."
        : t - begun < HELLO
          ? `You are on the blue team. Hold the flag. ${HINT[input.device()]}`
          : "");
  return {
    step: (dt, ready) => {
      const t = uni.uT.value,
        you = stage.player();
      if (ready && you && begun < 0) {
        pick(t);
        if (chain.length === n.places) begun = t;
      }
      const point = begun >= 0 ? target() : null;
      if (mine() && t - out >= n.out && ready) {
        const spot = all.respawn(0, me);
        if (spot) stage.brings(spot.x, spot.y);
        out = -99;
        safeUntil = t + n.safe;
      }
      const may = !!point && ready && !over && !!you && !solemn(you) && !you.rides && !mine(),
        hand = see("hand"),
        points = hand === "fingergun";
      if (points) {
        gun.step(dt, false, all.marks(1));
        finger.step(dt, may && gun.own.out() === 0, []);
      } else {
        finger.step(dt, false, []);
        gun.step(dt, hand === "marker" && may && finger.own.out() === 0, all.marks(1));
      }
      air.step(dt, (from, way, far, shot) => !!over || meets(from, way, far, shot));
      if (point && ready && !over && t - begun >= n.waits) {
        const people = all.list().map(({ p, team, mind }) => ({ x: p.x, y: p.y, team, alive: mind.does !== "out" }));
        if (you) people.push({ ...you, team: 0, alive: !mine() });
        const prior = match;
        match = holdFlag(prior, point.place, people, dt, n);
        if (match.winner !== null) {
          won = match.winner;
          const [blue, orange] = match.score;
          over = won === 0 ? `Blue wins ${blue} to ${orange}.` : `Orange wins ${orange} to ${blue}.`;
          if (won === 0 && !preview) happen("over", "paintball won", Math.floor(t - begun));
          sounds.cheers({ left: 0, far: 4 });
        } else if (match.place !== prior.place) {
          air.clear();
          const next = target();
          all.flag(next.place, next.map);
          note({ symbol: "", says: "Move to the next flag." });
        }
      }
      const flag = begun >= 0 && !over ? target().place : null;
      mark.show(flag, stage.ground, match.team === null ? undefined : DOTS[match.team]);
      const rides = (stage.vehicles?.() ?? []) as readonly Hull[];
      paint.drive((r) => rides.includes(r as Hull));
      mist.step();
      glass.step(camera);
      lights.now = [
        ...all
          .list()
          .filter((b) => b.mind.does !== "out")
          .map((b) => ({ x: b.p.x, y: b.p.y, tone: DOTS[b.team] })),
        ...(flag ? [{ ...flag, tone: match.team === null ? "#3a3d42" : DOTS[match.team] }] : []),
      ];
      const { up, aim } = (see("hand") === "fingergun" ? finger : gun).state(),
        { rounds } = gun.state(),
        now: Board = {
          ...(flag && {
            capture: {
              name: flag.name,
              place: match.place + 1,
              total: n.places,
              share: Math.round((match.held / n.capture) * 100),
              tone: match.team === null ? undefined : DOTS[match.team],
            },
          }),
          counts: [
            { says: "Paint", value: rounds ?? 0 },
            { says: TEAMS[0], value: match.score[0], tone: DOTS[0] },
            { says: TEAMS[1], value: match.score[1], tone: DOTS[1] },
          ],
          sight: up ? (aim > 0.5 ? "aim" : "hip") : "off",
          hits: got.hits,
          hurts: got.hurts,
          line: lineOf(t),
          again: over !== "",
        },
        key = JSON.stringify(now);
      if (key !== told) {
        told = key;
        stage.board(now);
      }
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      lights.now = [];
      crowd.rule(null);
      gun.stow();
      finger.stow();
      all.stow();
      mark.stop();
      air.stow();
      mist.stow();
      glass.stow();
      paint.stow();
      sounds.stop();
    },
  };
};
