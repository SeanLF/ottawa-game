import * as THREE from "three";
import { cityOf } from "../../base/city-styles/city.ts";
import type { Board } from "../../base/contracts/board.ts";
import { input } from "../../base/core/controls.ts";
import { happen, onHappen } from "../../base/core/game-events.ts";
import { heard } from "../../base/core/hearing.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { hush, note, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { lights } from "../../interface/hud/beacon-state.ts";
import { learning } from "../../interface/hud/tutorial-state.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { CLOSED } from "../../life/aircraft/airspace-limits.ts";
import { row as blast, ignites } from "../../life/aircraft/crash-explosions.ts";
import { FIGHTER, HELI, heliOf, KINDS as PLANES } from "../../life/aircraft/helicopter-kinds.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { dents, wronged } from "../../life/damage/dents-and-panes.ts";
import { jolted, standing } from "../../life/damage/parked-damage.ts";
import { aftermath } from "../../life/people/aftermath.ts";
import { rowOf } from "../../life/people/clothes.ts";
import type { Folk, Order, Person } from "../../life/people/crowd.ts";
import { deeds } from "../../life/people/harm.ts";
import { blowOf, isLight, isShaped, tumbling } from "../../life/physics/city-physics-bridge.ts";
import { hurls, mayBeHit } from "../../life/physics/hit-detection.ts";
import { rearOf } from "../../life/public-transport/articulation.ts";
import { type BusOffer, busTake, helmed } from "../../life/public-transport/bus-takeover.ts";
import { alarm } from "../../life/traffic/alarm.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { heft, share, weightOf } from "../../life/traffic/vehicle-weight.ts";
import { plume } from "../../life/traffic/water-spray.ts";
import { clops } from "../../place/buildings/old-town/hoof-sounds.ts";
import { fare } from "../../place/buildings/old-town/tram-boarding.ts";
import { boatRow, boatRules, isBoat } from "../../place/nature/water/boat-rules.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import { costs } from "../../place/nature/water/dock.ts";
import { loan } from "../../place/street/props/loaned-props.ts";
import type { Seat } from "../../place/street/sitting/seat-registry.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { crossed, manners, speeding } from "../../place/street/street-life/manners.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import {
  pulled as asked,
  holding,
  type Offence,
  offences,
  type Rolls,
  rolled,
  type Stop,
  stopping,
  wrong,
} from "../../place/street/street-life/tickets.ts";
import { mayFall, unseat } from "../../place/street/street-life/unseated.ts";
import { workModel } from "../../place/street/street-life/works.ts";
import { escorting } from "../air-combat/escort-mission.ts";
import { hunting } from "../air-combat/helicopter-chase.ts";
import { mayRide, TOO_SMALL } from "../character/age-limits.ts";
import { chosen, tiny, years, young } from "../character/current-character.ts";
import { engined, glass } from "../drinking/drink-state.ts";
import { filled, table } from "../drinking/rules.ts";
import { sky } from "../flying/balloon-controls.ts";
import { register } from "../games/game-table.ts";
import { purse } from "../money/index.ts";
import { money } from "../money/rules.ts";
import { aces } from "../player/aerobatics.ts";
import { met as onHis } from "../player/bridge-levels.ts";
import { crouched } from "../player/crouch.ts";
import { type Mount, taken, worn } from "../player/current-vehicle.ts";
import { leaving } from "../player/dismount-request.ts";
import { chooseOut, coasts, SLOW } from "../player/getout.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { small } from "../player/shrink-state.ts";
import { hum, voiceOf } from "../rides/engine-sound.ts";
import { signal } from "../rides/horn-signals.ts";
import { skid } from "../rides/skid-marks.ts";
import { kit } from "../shops/owned-items.ts";
import { hundred, made, makeOf, lineOf as tellsOf } from "./car-makes.ts";
import { wreckOf } from "./charges.ts";
import { cruisers } from "./cruisers.ts";
import { damage } from "./damage.ts";
import { behindIt, mayGo, type Sort, table as stays } from "./despawn-rules.ts";
import { lineOf, whoOf } from "./drivers.ts";
import { drones } from "./drones.ts";
import { firstOf } from "./garage.ts";
import { shelf } from "./garage-storage.ts";
import { guards } from "./guards.ts";
import { health } from "./health.ts";
import { keeps } from "./jail-timer.ts";
import { drones as fleet, rules } from "./law.ts";
import { wanted } from "./law-enforcement.ts";
import { type Fire, medics } from "./medics.ts";
import { misses } from "./near-misses.ts";
import { nearestTo } from "./nearest.ts";
import { fair, oath } from "./officer-costume.ts";
import { launches } from "./police-boat.ts";
import { nothingStolen, refusal } from "./protected-places.ts";
import { type Body, type Build, leapt, pushed, ram, under, WRECK, wears } from "./ram.ts";
import { changes, fits, KINDS, type Stand, waiting } from "./ride-stands.ts";
import { kept, keeps as notes, read as readUnder, write as writeUnder } from "./saved-ride.ts";
import { startState } from "./theft-state.ts";
import type { Left, Loose, Prize, Site } from "./theft-types.ts";
import { hoist } from "./tow-lift.ts";
import { halts, jumps, struck } from "./vehicle-hit.ts";
import { beside, headway, landing, meant, rides, type Spot } from "./vehicle-theft.ts";
import { byGrave, GRAVE } from "./war-memorial.ts";
import { armed } from "./weapon-reactions.ts";

const ASIDE = [3, -3, 5, -5];
const alongside = ({ x, y, look }: Spot & { look: number }): (Spot & { face: number })[] =>
  ASIDE.map((k) => ({ x: x - Math.sin(look) * k, y: y + Math.cos(look) * k, face: look }));
const cargo = (): Stand[] => loan.map(({ x, y, turn }, seed) => ({ kind: "cargo", x, y, face: turn, seed }));
const LATELY = 0.7,
  CURB = 3.4,
  REMINDS = 7,
  SIGNALS = 8,
  STANDS = 0.4,
  TELLS = 1.2,
  STOCKS = 2,
  SHOUTS = 2.5,
  BESIDE = 0.6,
  ROOM = 5,
  NEXT = 0.6,
  SHOW = 1600,
  GONE = 120,
  GUIDES = 7,
  HORNS = 45,
  STOREY = 2.2,
  EMPTY: Board = { counts: [], sight: "off", hits: 0, hurts: 0, line: "", again: false };
const BLACK = "#303133",
  PERCHES = 0.8,
  KERB = 45,
  APART = 3,
  GRAVEL = 8,
  LOFTY = 260,
  OVER = 150,
  PUT_OUT = 0.4,
  BROKE = 30,
  HUSH = 250,
  NOSED = 0.5,
  ACCIDENTS = new Set(["ran", "knocked", "killed", "bump", "crowd"]),
  CITY = new Set(["sign", "lamp", "signal", "fence", "thing", "mailbox"]),
  ROOMS = new Set(["riding", "fighter", "dogfight", "armed", "wheel", "thumb", ...Object.keys(register)]);
export const taking = (
  site: Site,
  buses: (x: number, y: number) => Iterable<BusOffer> = () => [],
  boats?: { canal: () => Awaited<ReturnType<typeof waterside>> | null; board: (seat: Seat) => boolean },
) => {
  const state = startState(site);

  let stocked = -99,
    took = -99,
    added: string | null = null,
    aboard: string | null = null,
    ruled: Folk | null = null,
    told = "null",
    drawn = -99;

  const place = new THREE.Matrix4(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    whole = new THREE.Vector3(1, 1, 1),
    spot3 = new THREE.Vector3();
  const engine = hum();
  let tyres: ReturnType<typeof skid> | null = null,
    smoke: ReturnType<typeof plume> | null = null;
  const posts = guards(site, (p) => state.gun?.fallen(p) ?? false);
  const air = drones(site.view, site.above?.top ?? (() => 0), state.sound),
    chopper = hunting(site),
    force = escorting(site, (leaves) => {
      law.eases(leaves);
    }),
    river = launches(site, () => boats?.canal() ?? null);
  const law = wanted(
    site,
    state.sound,
    () => {
      const own = taken.now;
      if (glass.drove()) glass.bars();
      state.gun?.calm();
      if (jet.now) {
        const thing = jets.says();
        jets.drops(site.free);
        return thing;
      }
      if (offered.carried) {
        offered.off = true;
        return boats?.canal()?.his() ? "boat" : "tram";
      }
      if (!own) return "";
      leave();
      world.set({ ride: "walk" });
      return rides.takes[own.model].says;
    },
    (p) => state.gun?.fallen(p) ?? false,
    {
      ...posts,
      serves: (p) => posts.serves(p) || state.robbed.police.get(p) === true,
      wears: (p) => state.robbed.police.has(p),
    },
  );
  const fires = (): Fire[] => [
    ...[...state.wrecks.keys()].map((one) => {
      const front = (motorOf(one.model)?.front ?? 2) * 0.62;
      return {
        of: one,
        x: one.x + Math.cos(one.face) * front,
        y: one.y + Math.sin(one.face) * front,
        z: one.z,
        room: ROOM,
      };
    }),
    ...jet.left.filter((p) => p.wreck).map((p) => ({ of: p, x: p.x, y: p.y, z: p.z, room: ROOM * 2 })),
    ...jet.blasts.filter((b) => b.into !== "water").map((b) => ({ of: b, x: b.x, y: b.y, z: b.floor, room: ROOM * 2 })),
  ];
  const NOBODY: ReadonlyMap<Person, number> = new Map(),
    help = medics(site, {
      hurt: () => state.gun?.lying() ?? NOBODY,
      fires,
      heals: (p) => {
        state.gun?.rises(p);
      },
      called: posts.called,
      officer: (p) => law.is(p),
      crew: state.robbed.crew,
    });
  const roams = (): boolean => world.get().game === "none";
  const minded = (): boolean => {
    const { mounties, crime, game } = world.get();
    return mounties && crime && game === "none";
  };
  const did = (...deed: Parameters<typeof law.did>): void => {
    if (minded() && !(learning.on && ACCIDENTS.has(deed[0])) && (deed[0] === "memorial" || !oath())) law.did(...deed);
  };
  const refuses = (): boolean => {
    note({ symbol: "", says: refusal(nothingStolen(me) ? "theft" : "outfit", world.get().who.costume) }, 3600);
    return true;
  };
  const broken = (deed: "sign" | "lamp" | "signal" | "fence" | "thing" | "mailbox" | "window" | "vehicle"): void => {
    const t = uni.uT.value;
    if (oath()) return;
    if (t - broke > BROKE) {
      broke = t;
      law.did(deed, false);
    } else law.notes(deed);
  };
  const dented = damage(site, {
    robbed: state.robbed,
    bills: (car, cost, meant) => {
      if (
        minded() &&
        !oath() &&
        (meant || !learning.on) &&
        !state.left.some((s) => s.thing === car && s.sort === "own") &&
        law.harms(car, cost, meant)
      )
        broken("vehicle");
    },
    says: (p, line) => {
      state.sound.shout(heard(p, me), site.crowd()?.nameOf(p).startsWith("Female") ?? false);
      note({ symbol: "", says: line }, SHOW * 2);
    },
  });
  const modelOf = ({ bus, ride, stands, small }: Prize): string =>
    bus ? bus.model : ((ride ?? stands)?.model ?? small?.fleet ?? "horse");
  const mountOf = (p: Prize): Mount => {
    const model = modelOf(p);
    return {
      ride: rides.takes[model].ride as Vehicle,
      model,
      joint: p.stands?.joint,
      paint: p.ride ? `#${p.ride.paint.getHexString()}` : (p.stands?.paint ?? (p.bus ? "#ededec" : "")),
      harm: p.ride?.harm ?? p.stands?.car?.harm,
      team: p.ride?.team,
      bare: p.stands?.bare,
    };
  };
  const thing = ({ bus, ride, stands, rider, loose, small }: Prize): object | undefined =>
    bus?.key ?? ride ?? stands ?? small ?? rider ?? loose;
  const same = (a: Prize | null, b: Prize): boolean => a !== null && thing(a) === thing(b);
  const motorOf = (model: string) =>
    rows[rides.takes[model]?.ride as Vehicle]?.found ? (site.street()?.make(model) ?? null) : null;
  const side = (at: Spot, dx: number, dy: number, body: { front: number; rear: number; wide: number } | null): Spot =>
    body ? beside(at, dx, dy, body, me) : { x: at.x, y: at.y };
  const offers = (): Prize[] => {
    const street = site.street(),
      open = (model: string): boolean => model in rides.takes && (!workModel(model) || cityOf(world.get().style).works);
    return [
      ...(street?.ready(busTake.coach.id) ? Array.from(buses(me.x, me.y), (bus) => ({ x: bus.x, y: bus.y, bus })) : []),
      ...(street
        ? [
            ...street.rides
              .filter(
                (r) =>
                  open(r.model) &&
                  (r.rider ? !r.rider.child && !rowOf(street.who(r)).spared : r.yard !== null && !r.team?.gone),
              )
              .map((ride) => ({
                ...side(ride, ride.dx, ride.dy, ride.rider ? null : ride),
                ride,
                ...(ride.team && { reach: rides.kerb }),
              })),
            ...street.parked
              .filter((s) => open(s.model) && !state.wrecks.has(s))
              .map((stands) => ({
                ...side(stands, Math.cos(stands.face), Math.sin(stands.face), motorOf(stands.model)),
                stands,
              })),
          ]
        : []),
      ...site
        .machines()
        .filter((m) => typeof m.his !== "function" && open(m.fleet))
        .map((small) => ({ ...side(small, small.dx, small.dy, small), small })),
      ...(site.crowd()?.herd ?? []).map((loose) => ({ x: loose.x, y: loose.y, loose })),
    ];
  };
  const robs = (p: Prize): boolean =>
    me.dream <= 0 && !empty(p) && !p.loose && known(thing(p)) === undefined && (nothingStolen(me) || oath());
  const far = (p: Spot): boolean => Math.hypot(p.x - me.x, p.y - me.y) > GONE;
  let era = past(),
    noted: string | null | undefined;
  const STILL = new URLSearchParams(location.search).has("still");
  const stay = (thing: Spot, says: string, there: () => boolean, clear: () => void, as: Sort): void => {
    state.left.push({ sort: as, since: uni.uT.value, thing, says, there, clear, held: 0, told: false });
  };
  const parks = (at: Omit<Parked, "kind" | "draw" | "yard">, as: Sort): Parked | null => {
    const street = site.street(),
      one = street?.park(at, as !== "lies") ?? null;
    if (street && one)
      stay(
        one,
        as === "lies" ? "" : (rides.takes[one.model]?.says ?? "car"),
        () => street.parked.includes(one),
        () => {
          street.unpark(one);
        },
        as,
      );
    return one;
  };
  const clears = (s: Left): void => {
    state.left.splice(state.left.indexOf(s), 1);
    s.clear();
  };
  const known = (o: object | undefined): Left | undefined => state.left.find((s) => s.thing === o);
  const blocks = (s: Left, all: readonly Ride[]): void => {
    if (s.told || !s.says || !behindIt(s.thing, all).length) return;
    s.held += STOCKS;
    if (s.held < stays.blocks.tow) return;
    s.told = true;
    note({ symbol: "", says: `Somebody has called a tow truck about the ${s.says} you left in the road` }, SHOW * 3);
  };
  const stock = (): void => {
    const street = site.street(),
      herd = site.crowd()?.herd ?? [],
      t = uni.uT.value;
    if (!street || t - stocked < STOCKS) return;
    stocked = t;
    const { room } = rides.stands,
      { put, away } = changes(
        state.locked,
        waiting(past() ? [] : [...site.stands(KINDS, me.x, me.y, room * 1.3), ...cargo()], me, {
          dream: me.dream > 0,
          snow: uni.uSeason.value.x,
        }),
        state.gone,
      );
    for (const key of away) {
      const one = state.locked.get(key);
      state.locked.delete(key);
      if (one) street.unpark(one);
    }
    for (const { key, ...w } of put) {
      const one = fits(w, site.free, site.posts) && street.park({ ...w, z: site.ground(w.x, w.y) });
      if (one) state.locked.set(key, one);
    }
    if (era !== past()) {
      era = past();
      for (const s of [...state.left]) if (s.sort !== "own") clears(s);
    }
    for (const s of [...state.left]) if (!s.there()) state.left.splice(state.left.indexOf(s), 1);
    for (const s of mayGo(state.left, me, t)) clears(s);
    for (const s of state.left) blocks(s, street.rides);
    state.robbed.near(
      site.crowd(),
      new Set([
        busTake.coach.id,
        ...street.rides.filter((r) => !r.team).map((r) => r.model),
        ...site.machines().map((m) => m.fleet),
      ]),
    );
    const k = herd.findIndex((b) => !b.home && far(b));
    if (k >= 0) herd.splice(k, 1);
  };

  const hoofs: Ride[] = [];
  const empty = ({ ride }: Prize): boolean => ride?.team !== undefined && !ride.team.sits.length;
  const leave = (roll?: { vx: number; vy: number }): void => {
    const own = taken.now,
      street = site.street(),
      crowd = site.crowd(),
      horse = state.steed ?? law.horse(),
      as = state.sort;
    taken.now = null;
    state.steed = null;
    state.sort = "took";
    if (!own) return;
    const beside2 = (x: number, y: number): boolean =>
      site.free(x, y) && !crowd?.people.some((p) => Math.abs(p.x - x) < NEXT && Math.abs(p.y - y) < NEXT);
    const { x, y, z, face } = state.last,
      side = [1, -1]
        .map((s) => ({ x: x + Math.sin(face) * BESIDE * s, y: y - Math.cos(face) * BESIDE * s }))
        .find((p) => site.free(p.x, p.y)) ?? { x, y };
    if (state.his) {
      const m = state.his;
      state.his = null;
      Object.assign(m, { his: "stands" });
      stay(
        m,
        rides.takes[m.fleet].says,
        () => site.machines().includes(m),
        () => {
          m.his = "goes";
        },
        as === "own" ? "own" : "took",
      );
      const out = landing(
        { x, y, face },
        { x: x - Math.sin(face), y: y + Math.cos(face) },
        m.wide / 2 + BESIDE,
        beside2,
      );
      me.x = out.x;
      me.y = out.y;
      worn.now = 0;
      return;
    }
    if (state.wagon) {
      const w = state.wagon,
        out = landing({ x, y, face }, { x: x - Math.sin(face), y: y + Math.cos(face) }, w.wide / 2 + BESIDE, beside2);
      state.wagon = null;
      if (street?.returns(w, { x, y, z, face }))
        stay(
          w,
          rides.takes[own.model].says,
          () => street.rides.includes(w),
          () => {
            street.clears(w);
          },
          "took",
        );
      me.x = out.x;
      me.y = out.y;
      worn.now = 0;
      return;
    }
    if (own.ride === "horse") {
      if (crowd && horse !== null) {
        const b: Loose = { kind: horse, ...side, z, face, home: side };
        crowd.herd.push(b);
        stay(
          b,
          "",
          () => crowd.herd.includes(b),
          () => {
            crowd.herd.splice(crowd.herd.indexOf(b), 1);
          },
          "took",
        );
      }
      return;
    }
    const motor = motorOf(own.model),
      one = parks(
        {
          model: own.model,
          paint: own.paint,
          harm: worn.harm,
          joint: own.joint,
          bare: own.bare,
          ...(motor || roll ? { x, y } : side),
          z,
          face,
        },
        as,
      );
    if (roll && one) state.rolling.push({ one, ride: own.ride, vx: roll.vx, vy: roll.vy });
    if (motor) {
      const out = landing(
        { x, y, face },
        { x: x - Math.sin(face), y: y + Math.cos(face) },
        motor.wide / 2 + BESIDE,
        beside2,
      );
      me.x = out.x;
      me.y = out.y;
    }
    if (one && worn.flat) state.flats.add(one);
    if (one) {
      if (worn.now >= WRECK) state.wrecks.set(one, uni.uT.value);
      else state.suffered.set(one, worn.now);
    }
    worn.now = 0;
  };
  const askOut = (force = false, then?: () => void): boolean => {
    const pose = site.pose(),
      ride = pose.ride;
    if (!ride || ride === "walk" || pose.sits || offered.carried) return false;
    const row = rows[ride as Vehicle];
    if (!row) return false;
    const was = leaving.brake === ride,
      water = ride === "boat" || row.kind === "boat";
    const finish = (): void => {
      leaving.brake = null;
      leaving.then = null;
      if (taken.now) leave();
      world.set({ ride: "walk" });
      then?.();
    };
    if (force) {
      finish();
      return true;
    }
    const choice = chooseOut(row.kind, Math.abs(pose.speed), was, water, sky.up);
    if (choice === "as now" || choice === "steps out") {
      finish();
      return true;
    }
    if (choice === "brakes") {
      leaving.brake = ride;
      leaving.gas = true;
      leaving.then = then ?? null;
      return true;
    }
    leaving.brake = null;
    leaving.then = null;
    const { face } = pose,
      speed = Math.abs(pose.speed),
      c = Math.cos(face),
      s = Math.sin(face),
      side = row.arms === "window" ? 1 : -1,
      vx = c * speed - s * side * speed * 0.6,
      vy = s * speed + c * side * speed * 0.6;
    if (taken.now) leave({ vx, vy });
    world.set({ ride: "walk" });
    site.thrownOut?.(vx, vy, speed);
    then?.();
    return true;
  };
  leaving.ask = askOut;
  const rollEmpty = (dt: number): void => {
    const street = site.street();
    if (!street) return;
    for (let k = state.rolling.length - 1; k >= 0; k -= 1)
      if (!street.parked.includes(state.rolling[k].one)) state.rolling.splice(k, 1);
    for (const r of state.rolling) {
      const v = Math.hypot(r.vx, r.vy);
      if (v <= 0) continue;
      const ux = r.vx / v,
        uy = r.vy / v,
        nv = coasts(v, rows[r.ride], dt),
        nx = r.one.x + ux * nv * dt,
        ny = r.one.y + uy * nv * dt,
        hit = [...street.rides, ...street.parked].some((o) => o !== r.one && Math.hypot(o.x - nx, o.y - ny) < 1.5);
      if (nv === 0 || !site.free(nx, ny) || site.ground(nx, ny) === null || hit) {
        r.vx = r.vy = 0;
        continue;
      }
      r.vx = ux * nv;
      r.vy = uy * nv;
      street.moves(r.one, nx, ny, r.one.face);
    }
  };
  const getsOut = (
    crowd: Folk,
    { model, own, x, y, z, face }: { model: string; own: number; x: number; y: number; z: number; face: number },
    folks: readonly string[],
    ride: string,
    wide: number | null,
  ): { who: Person | null; says: string | null } => {
    let first: Person | null = null,
      says: string | null = null;
    for (const [k, id] of folks.entries()) {
      const back = k > 1 ? k - 1 : 0,
        at = { x: x - Math.cos(face) * back, y: y - Math.sin(face) * back, face },
        by = k ? { x: at.x * 2 - me.x, y: at.y * 2 - me.y } : me,
        to = landing(at, by, wide === null ? rides.aside : wide / 2 + BESIDE, site.free),
        p = crowd.alight(
          id,
          { ...to, z, face: Math.atan2(y - to.y, x - to.x) },
          whoOf(model).officer ? "officer" : undefined,
        ),
        line = p && state.robbed.lost(p, model, own, ride, k === 0);
      if (k || !p) continue;
      first = p;
      says = line;
      state.sound.shout(heard(p, me), id.startsWith("Female"));
    }
    return { who: first, says };
  };
  const keepsIt = (one: { model: string; paint: string }, quiet = false): void => {
    const first = shelf.gains(one),
      make = past() ? undefined : makeOf(one.model, one.paint);
    if (make)
      post({ title: make.name, line: tellsOf(make, hundred(made(rows.car, one.model, one.paint))), least: SHOW * 2 });
    if (first && !quiet) note({ symbol: "", says: "Yours now, it's on the wheel" }, SHOW * 3);
  };
  const standable = (x: number, y: number): boolean =>
    site.free(x, y) ||
    (me.lift > 1 && site.above !== undefined && Math.abs(site.above.top(x, y) - site.pose().z) < PERCHES);
  const boards = (): boolean => {
    const no = glass.no();
    if (no && !jet.now && jets.hint()) {
      note({ symbol: "airplane", says: no });
      return true;
    }
    if (!jet.now && !state.near && !state.last.ride && oath() && jets.hint()) return refuses();
    const got = jet.now || (!state.near && !state.last.ride) ? jets.use(standable) : null;
    if (!got) return false;
    if (got === "took") {
      const what = heliOf(jet.now?.kind ?? 0)?.gives ?? (jet.now?.kind === FIGHTER ? "fighter" : "jet");
      did(what, true);
      if (what !== "jet") happen("took", what);
      force.steals();
    }
    if (jet.now) {
      state.gun?.away();
      site.turn(jet.run.face);
      keepsIt({ model: PLANES[jet.now.kind].says, paint: "" }, jet.now.kind < 2);
    }
    return true;
  };
  const mounts = (
    mount: Mount,
    at: { x: number; y: number; z: number; face: number },
    as: Sort,
    small: Small | null,
    had: number,
  ): void => {
    state.sort = as;
    state.his = small;
    if (small)
      small.his = () => {
        const p = site.pose();
        return { x: p.x, y: p.y, z: p.z, face: p.face, v: p.speed, works: true };
      };
    state.gun?.away();
    state.near = state.lately = null;
    hush();
    state.began = uni.uT.value;
    taken.now = mount;
    worn.now = had;
    state.rode = mount.ride;
    me.x = at.x;
    me.y = at.y;
    site.turn(at.face);
    world.set({ ride: mount.ride });
    state.last = { ...at, speed: 0, ahead: 0, stands: true, drift: 0, ride: mount.ride };
  };
  const strong = hoist({
    street: () => site.street() ?? null,
    yard: (x, y, d) => site.yard?.(x, y, d) ?? null,
    free: (x, y) => site.free(x, y),
    ground: (x, y) => site.ground(x, y),
    people: () => site.crowd()?.people ?? [],
    may: (model) => rides.takes[model]?.ride === "car",
    stays: (one) => {
      stay(
        one,
        rides.takes[one.model].says,
        () => site.street()?.parked.includes(one) ?? false,
        () => {
          site.street()?.unpark(one);
        },
        "took",
      );
    },
  });
  const mighty = (pose = site.pose()): boolean =>
    tiny() && !pose.ride && !pose.sits && !me.indoors && me.lift < 0.3 && world.get().game === "none";
  let lifted: string | null = null;
  const tooSmall = (): boolean => {
    note({ symbol: "", says: TOO_SMALL }, SHOW);
    if (minded()) law.small();
    return true;
  };
  const take = (): boolean => {
    if (strong.holds() || mighty()) {
      const done = strong.press(site.pose());
      if (done === null) note({ symbol: "", says: "No room for it here" }, SHOW);
      else if (done) {
        hush();
        if (strong.holds()) happen("power", "lift");
      }
      if (done !== false) return true;
    }
    if (
      young() &&
      !jet.now &&
      ((!state.near && !state.last.ride && jets.hint()) ||
        (state.near && !mayRide(chosen().age, mountOf(state.near).ride)))
    )
      return tooSmall();
    if (!state.near && state.nearBoat && boats) {
      if (young()) return tooSmall();
      const { model, rent = null } = state.nearBoat,
        pays = costs({ rent }, purse.get().money);
      if (oath() && !pays && !state.nearBoat.his) return refuses();
      const got = state.nearBoat.take(boats.board);
      if (!got) return false;
      const crowd = site.crowd(),
        shore = got.shore;
      if (crowd && shore)
        for (const id of got.people) {
          const face = Math.atan2(shore.y - me.y, shore.x - me.x),
            p = crowd.alight(id, { ...shore, face });
          if (p) runaway.from(p, me);
        }
      if (got.first) {
        if (pays) purse.trade({ sum: -pays, says: `Rented a ${boatRow[model].says}` });
        else {
          did(
            model === "tour" ? "tourboat" : model === "police-boat" ? "policeboat" : "boat",
            true,
            boatRow[model].says,
          );
          happen("took", model);
        }
        keepsIt({ model, paint: "" });
        if (got.people.length && shore) note({ symbol: "", says: "I was using that." }, SHOW);
      }
      state.nearBoat = null;
      return true;
    }
    if (boards()) return true;
    if (state.wagon) {
      world.set({ ride: "walk" });
      hush();
      return true;
    }
    const street = site.street(),
      crowd = site.crowd(),
      prize = state.near ?? (state.lately && uni.uT.value - state.lately.t < LATELY ? state.lately.prize : null);
    if (!prize || !street || !crowd) return false;
    const no = glass.no();
    if (no && engined(mountOf(prize).ride)) {
      note({ symbol: "steeringwheel", says: no });
      return true;
    }
    const mount = mountOf(prize),
      from = { x: me.x, y: me.y },
      bare = empty(prize),
      again = known(thing(prize)),
      own = me.dream > 0 || bare || !!prize.loose || again !== undefined,
      mine = prize.loose?.kind ?? null;
    if (!own && (nothingStolen(me) || oath())) return refuses();
    let at: { x: number; y: number; z: number; face: number },
      had = 0,
      got2: Small | null = null,
      got3: Ride | null = null,
      shouts: string | null = null;
    if (prize.bus) {
      if (young()) return tooSmall();
      const got = prize.bus.take();
      if (!got) return false;
      const { model } = mount,
        { says, deed = "ride" } = rides.takes[model];
      const driver = getsOut(crowd, { ...got, model }, state.robbed.crew(model, got.own), says, busTake.coach.wide);
      shouts = lineOf(whoOf(model), got.own, says);
      if (driver.who) state.alighted.set(driver.who, uni.uT.value + busTake.curb.grace);
      did(model === "bendy" ? "bendy" : deed, true, says);
      const dx = Math.cos(got.face),
        dy = Math.sin(got.face),
        { first, step, across } = busTake.curb;
      got.passengers.forEach((id, n) => {
        const back = Math.floor(n / 2) * step,
          side = first + (n % 2) * across;
        const x = got.door.x - dx * back + dy * side,
          y = got.door.y - dy * back - dx * side;
        const to = site.free(x, y) ? { x, y } : landing({ ...got.door, face: got.face }, got, first, site.free);
        const p = crowd.alight(id, { ...to, z: site.ground(to.x, to.y), face: got.face - Math.PI / 2 });
        if (p) {
          state.alighted.set(p, uni.uT.value + busTake.curb.grace);
          runaway.from(p, got);
        }
      });
      mount.joint = got.joint;
      at = got;
    } else if (prize.ride) {
      const helped = help.empty(prize.ride) || dented.empty(prize.ride),
        got = street.take(prize.ride);
      if (!got) return false;
      if (helped) {
        const { says, deed = "ride" } = rides.takes[got.model];
        shouts = lineOf(whoOf(got.model), got.own, says);
        did(deed, true, says);
      } else if (!bare) {
        const { says, deed = "ride" } = rides.takes[got.model],
          left2 = getsOut(
            crowd,
            got,
            got.rider ? [got.rider] : got.people.length ? got.people : state.robbed.crew(got.model, got.own),
            says,
            motorOf(got.model)?.wide ?? null,
          );
        shouts = left2.says;
        did(deed, left2.who !== null, says);
      }
      got3 = got.wagon ?? null;
      at = got;
    } else if (prize.small) {
      got2 = prize.small;
      at = { x: got2.x, y: got2.y, z: got2.z, face: got2.face };
      if (!got2.his) {
        const { says } = rides.takes[got2.fleet],
          left2 = getsOut(
            crowd,
            { ...at, model: got2.fleet, own: got2.slot },
            state.robbed.crew(got2.fleet, got2.slot),
            says,
            got2.wide,
          );
        shouts = left2.says;
        did("ride", left2.who !== null, says);
      }
    } else if (prize.stands) {
      at = prize.stands;
      const key = [...state.locked].find(([, one]) => one === prize.stands)?.[0];
      if (key) {
        state.locked.delete(key);
        state.gone.add(key);
        if (me.dream <= 0)
          did(rides.takes[prize.stands.model].deed ?? "ride", false, rides.takes[prize.stands.model].says);
      }
      const { model, driver } = prize.stands;
      if (driver !== undefined) {
        const { says, deed = "ride" } = rides.takes[model];
        const left2 = getsOut(
          crowd,
          { ...at, model, own: driver },
          state.robbed.crew(model, driver),
          says,
          motorOf(model)?.wide ?? null,
        );
        shouts = left2.says;
        did(deed, left2.who !== null, says);
      }
      street.unpark(prize.stands);
      had = state.suffered.get(prize.stands) ?? 0;
      mount.flat = state.flats.has(prize.stands);
    } else if (prize.rider) {
      const { x, y, z, face } = prize.rider;
      at = { x, y, z, face };
      law.unhorse(prize.rider, landing(at, from, rides.aside * 1.3, site.free));
      did("horse", true);
    } else if (prize.loose) {
      at = prize.loose;
      crowd.herd.splice(crowd.herd.indexOf(prize.loose), 1);
    } else return false;
    if (!own) happen("took", mount.model);
    if (taken.now) leave();
    if (again) state.left.splice(state.left.indexOf(again), 1);
    state.steed = mine;
    state.wagon = got3;
    mounts(
      mount,
      { ...at, face: prize.bus ? at.face : headway(at, site.free) },
      again?.sort === "own" ? "own" : "took",
      got2,
      had,
    );
    keepsIt({ model: mount.model, paint: mount.paint });
    if (shouts) {
      state.said = state.began + SHOUTS;
      note({ symbol: "", says: shouts }, SHOW * 2);
    }
    return true;
  };
  input.on("take", take);
  shelf.sees = (models) => {
    const street = site.street();
    return nearestTo(models, me, [
      ...(street?.rides ?? []),
      ...(street?.parked ?? []),
      ...site.machines().map(({ fleet, x, y }) => ({ model: fleet, x, y })),
    ]);
  };
  const parkedOwn = (w: { model: string; paint: string }): Left | undefined =>
    state.left.find(({ sort: as, thing: one }) => {
      const p = site.street()?.parked.find((q) => q === one),
        m = site.machines().find((q) => q === one);
      return as !== "lies" && (p ? p.model === w.model && p.paint === w.paint : m?.fleet === w.model);
    });
  const brings = (out: boolean): void => {
    const { asks, lends } = shelf,
      own = lends ?? (asks === null ? null : (shelf.of(asks) ?? firstOf(asks))),
      street = site.street(),
      pose = site.pose(),
      says = (line: string): void => {
        note({ symbol: "", says: line }, SHOW * 2);
      };
    shelf.asks = null;
    shelf.lends = null;
    if (!own || !street || law.held() || (workModel(own.model) && !cityOf(world.get().style).works)) return;
    if (!out) {
      says("Go outside first");
      return;
    }
    if (pose.sits || offered.carried) {
      says("Get up first");
      return;
    }
    if (isBoat(own.model)) {
      if (young()) {
        tooSmall();
        return;
      }
      const water = boats?.canal();
      if (!water?.openWater()) {
        says("The boats are out from May to October");
        return;
      }
      if (!boats || !water.borrow(own.model, boats.board)) says("You are too far from the water");
      return;
    }
    const no = glass.no(),
      plane = PLANES.findIndex((p) => p.says === own.model);
    if (no) {
      says(no);
      return;
    }
    if (plane >= 0) {
      if (jet.now) return;
      if (taken.now) leave();
      const closed = Math.hypot(me.x - CLOSED.x, me.y - CLOSED.y) < CLOSED.far + OVER;
      if (plane < HELI || closed) me.lift = Math.max(me.lift, closed ? CLOSED.high + OVER : LOFTY);
      state.gun?.away();
      jets.given(me.look, me.lift, plane);
      return;
    }
    if (jet.now) {
      says(jet.run.down ? "Get out first" : "Land first");
      return;
    }
    const { ride, says: name } = rides.takes[own.model],
      kind = ride as Vehicle,
      { long, wide: half } = rows[kind],
      body = motorOf(own.model) ?? { front: long, rear: -long, wide: half * 2 },
      was = lends ? undefined : parkedOwn(own),
      as: Sort = lends ? "took" : "own",
      small = rows[kind].draw === "none";
    if (!small && !street.ready(own.model)) {
      Object.assign(shelf, { asks, lends });
      return;
    }
    const room = ({ x, y, face }: Spot & { face: number }): boolean => {
      const c = Math.cos(face),
        s = Math.sin(face);
      return (
        !byGrave({ x, y }, GRAVE.far + GRAVEL) &&
        [body.front, (body.front + body.rear) / 2, body.rear].every((a) =>
          [-1, 0, 1].every((b) => site.free(x + c * a - (s * b * body.wide) / 2, y + s * a + (c * b * body.wide) / 2)),
        ) &&
        ![...street.rides, ...street.parked].some(
          (r) => r !== was?.thing && Math.hypot(r.x - x, r.y - y) < body.front + APART,
        )
      );
    };
    const { on, spots } = past()
        ? { on: true, spots: lends ? alongside(me) : [] }
        : street.kerb(me.x, me.y, KERB, body.wide),
      mount: Mount = { ride: kind, model: own.model, paint: own.paint };
    const here =
        !lends && me.lift < 1 && !pose.ride && (on || !spots.length)
          ? [...(spots[0] ? [spots[0].face] : []), ...[0, 0.5, 1, 1.5].map((k) => me.look + k * Math.PI)]
              .map((face) => ({ x: me.x, y: me.y, face }))
              .find(room)
          : undefined,
      spot = here ?? spots.find(room);
    if (!spot) {
      says("No room for it here");
      return;
    }
    const lent = small ? (site.lends?.(own.model, spot) ?? null) : null,
      z = site.ground(spot.x, spot.y) ?? pose.z;
    if (small && !lent) {
      says(uni.uSeason.value.x > 0 ? "No room for it here" : "It only comes out when there is snow");
      return;
    }
    if (was) clears(was);
    if (here) {
      state.steed = null;
      state.wagon = null;
      mounts(mount, { ...here, z }, "own", lent, 0);
      return;
    }
    if (lent)
      stay(
        lent,
        name,
        () => site.machines().includes(lent),
        () => {
          lent.his = "goes";
        },
        as,
      );
    else if (!parks({ model: own.model, paint: own.paint, x: spot.x, y: spot.y, z, face: spot.face }, as)) {
      says("No room for it here");
      return;
    }
    says(
      `${lends ? "One" : "Your"} ${name} is at the roadside, ${Math.max(1, Math.round(Math.hypot(spot.x - me.x, spot.y - me.y)))} m away`,
    );
  };
  const spotted = (): void => {
    const own = taken.now,
      t = uni.uT.value,
      deed =
        own && state.sort === "own" ? (whoOf(own.model).officer ? "cruiser" : rides.takes[own.model].deed) : undefined;
    if (
      !deed ||
      t - noticed < manners.radar.again ||
      !(posts.watched().seen || site.street()?.patrol(me, manners.radar.sees))
    )
      return;
    noticed = t;
    did(deed, true);
  };
  const build = (ride: Vehicle): Build =>
    ride === "truck" || ride === "bus" || ride === "carriage"
      ? "heavy"
      : rows[ride].engine || rows[ride].motor
        ? "motor"
        : "light";
  const bodyOf = (ride: Vehicle): Body => {
    const own = taken.now && motorOf(taken.now.model),
      { long, wide } = rows[ride];
    return own || { front: long + 0.2, rear: -0.6, wide: Math.min(wide * 2, 0.9) };
  };
  const burns = (one: Parked | null | undefined): void => {
    if (!one) return;
    const ahead = (motorOf(one.model)?.front ?? 0) * 0.62;
    state.wrecks.set(one, uni.uT.value);
    jet.flames = [
      ...jet.flames,
      {
        of: one,
        x: one.x + Math.cos(one.face) * ahead,
        y: one.y + Math.sin(one.face) * ahead,
        z: one.z + (ahead ? 0.7 : 0.35),
        t: uni.uT.value,
        size: blast.rides.size * (ahead ? 1 : 0.7),
      },
    ];
  };
  const breaks = (ride: Vehicle, into: number): void => {
    const own = taken.now,
      team = state.wagon?.team,
      says = own ? rides.takes[own.model].says : rows[ride].label.toLowerCase();
    const hot = ignites(into) && engined(ride) && !past() && !hallowed(me, HUSH),
      { x, y, z, face } = state.last,
      had = new Set(state.wrecks.keys());
    if (own) leave();
    else worn.now = 0;
    if (hot)
      burns(
        own
          ? [...state.wrecks.keys()].find((w) => !had.has(w))
          : ride in rides.takes
            ? parks({ model: ride, paint: rows[ride].paint ?? BLACK, harm: worn.harm, x, y, z, face }, "took")
            : null,
      );
    if (team) frees(team, state.last.face);
    world.set({ ride: "walk" });
    note(
      { symbol: "", says: own ? `The ${says} is a wreck` : `The ${says} is broken. There is a new one on the wheel` },
      SHOW * 2,
    );
  };
  const suffers = (much: number, into = 0): void => {
    const { ride } = site.pose();
    if (ride && much > 0) {
      worn.now = Math.min(WRECK, worn.now + much);
      if (worn.now >= WRECK) breaks(ride as Vehicle, into);
    }
  };
  onHappen(({ what, kind, much }) => {
    const { ride } = state.last,
      street = site.street();
    if (what === "took" && isBoat(kind)) return;
    if (what === "took" && kind === "train") {
      did("ride", true, kind);
      return;
    }
    if (what === "took" && offered.carried && !(kind in rides.takes)) {
      const crowd = site.crowd(),
        z = site.ground(me.x, me.y),
        way = me.look - Math.PI / 2,
        to = { x: me.x + Math.cos(way) * CURB, y: me.y + Math.sin(way) * CURB },
        [id] = state.robbed.crew(kind, Math.floor(uni.uT.value)),
        who = crowd?.alight(id, { ...to, z, face: way + Math.PI }) ?? null;
      if (who) {
        state.robbed.lost(who, kind, who.own, kind);
        state.sound.shout(heard(who, me), id.startsWith("Female"));
      }
      did("ride", who !== null, kind);
      return;
    }
    if (what === "felled" && CITY.has(kind) && minded() && !learning.on) {
      broken(kind as Parameters<typeof broken>[0]);
      return;
    }
    if (what === "dropped") {
      did("load", true);
      return;
    }
    if (what === "broke" && minded() && !learning.on) {
      broken(kind === "window" ? "window" : "thing");
      return;
    }
    if (what === "burst") {
      if (minded()) law.notes(wreckOf(jet.blasts.at(-1)?.kind));
      return;
    }
    if (what === "honked" && kind === "too much") {
      did("noise", true);
      return;
    }
    if (what !== "hurt" || !ride) return;
    if (kind === "shot") {
      suffers(ram.bullet);
      return;
    }
    if (kind === "crash" && (rows[ride as Vehicle].engine || rows[ride as Vehicle].motor) && street) {
      const body = bodyOf(ride as Vehicle),
        c = Math.cos(state.last.face) * state.last.speed * ram.shove,
        s = Math.sin(state.last.face) * state.last.speed * ram.shove,
        met = street.rides.find(
          (r) =>
            !r.rider &&
            onHis(state.last.z, r.z) &&
            under({ ...me, face: state.last.face }, { ...body, front: body.front + r.front }, 0, r, r.wide / 2 + 0.6),
        );
      if (met) {
        street.shove(met, c, s, ram.stands);
        dents(met, me, much);
        wronged.push({ car: met, by: "crash" });
      }
      const still = met
        ? null
        : standing().find(
            (r) =>
              onHis(state.last.z, r.z) &&
              under({ ...me, face: state.last.face }, { ...body, front: body.front + r.front }, 0, r, r.wide / 2 + 0.6),
          );
      if (still) {
        dents(still, me, much);
        wronged.push({ car: still, by: "crash" });
        jolted(still, uni.uT.value);
      }
    }
    state.sound.crash(Math.min(1, much / 16));
    suffers(wears(build(ride as Vehicle), much), much);
  });
  const SHOVED = 0.6;
  const cops = cruisers(site, {
    pops: () => {
      if (worn.flat) return;
      worn.flat = true;
      if (taken.now) taken.now.flat = true;
      note({ symbol: "", says: "Flat tires. Find another car" }, SHOW * 2);
    },
    driver: state.robbed.driver,
    enlist: state.robbed.enlist,
    dents: (ride, into) => {
      dents(ride, me, into);
    },
    hurts: (into) => {
      const { ride } = state.last;
      if (ride) suffers(wears(build(ride as Vehicle), into) * SHOVED, into);
    },
  });
  const blows = (ride: Vehicle, speed: number): ReturnType<typeof blowOf> =>
    isLight(weightOf(ride)) || !rows[ride].engine
      ? blowOf(weightOf(ride), Math.cos(state.last.face) * speed, Math.sin(state.last.face) * speed)
      : undefined;
  const hittable = (crowd: Folk, p: Person, grave = false): boolean =>
    !young() &&
    fair(p) &&
    mayBeHit({ child: crowd.child(p), spared: crowd.spared(p), pram: crowd.parts.get(p)?.shown === "pram", grave });
  alarm.on(({ kind, x, y }) => {
    const crowd = site.crowd(),
      size = jet.blasts.at(-1)?.size ?? 1,
      z = site.ground(x, y) ?? me.lift;
    if (kind !== "blast" || !crowd || !state.gun?.taught()) return;
    const riders = law.riders();
    for (const p of crowd.people) {
      const push = hurls(Math.hypot(p.x - x, p.y - y), size);
      if (
        !push ||
        !onHis(z, p.z) ||
        state.gun.fallen(p) ||
        aftermath.suffers(p) ||
        riders.includes(p) ||
        !hittable(crowd, p, byGrave(p))
      )
        continue;
      const harm = law.is(p) ? "hurt" : aftermath.ran(p, "car", push),
        far = Math.hypot(p.x - x, p.y - y) || 1;
      if (harm !== "stumbles")
        state.gun.knock(p, ((p.x - x) / far) * push, ((p.y - y) / far) * push, harm === "dead", () =>
          tumbling.burst(p, { x, y, z }, push),
        );
    }
  });
  const unhorsed = (street: Traffic, crowd: Folk, r: Ride, at: Spot & { face: number }, body: Body): Person | null => {
    const got = street.take(r),
      to = got && leapt(at, body, got);
    if (!got || !to) return null;
    parks(
      {
        model: got.model,
        paint: got.paint,
        x: to.x + Math.cos(at.face),
        y: to.y + Math.sin(at.face),
        z: got.z,
        face: got.face + 0.7,
      },
      "lies",
    );
    return crowd.alight(got.rider, { ...to, z: got.z, face: got.face });
  };
  const falls = (p: Person, vx: number, vy: number): void => {
    const v = Math.hypot(vx, vy) || 1,
      speed = Math.min(v, ram.rolls.most),
      harm = law.is(p) ? null : aftermath.ran(p, "car", speed),
      x = (vx / v) * speed,
      y = (vy / v) * speed;
    if (harm !== "stumbles")
      state.gun?.knock(p, x * 0.7, y * 0.7, harm ? harm === "dead" : undefined, () =>
        tumbling.met(p, blowOf(ram.rolls.kilos, x, y)),
      );
    state.sound.thud();
    did(harm ? deeds[harm] : "ran", true);
  };
  const rams = (crowd: Folk, ride: Vehicle, speed: number, dt: number): void => {
    const { face } = state.last,
      front = { x: me.x, y: me.y, face },
      motor = bodyOf(ride),
      joint = taken.now?.joint,
      rear = joint === undefined ? null : rearOf(front, joint),
      street = site.street(),
      riders = law.riders();
    if (speed < ram.swift || !state.gun?.taught()) return;
    for (const [at, body] of [[front, motor] as const, ...(rear ? [[rear, rear] as const] : [])]) {
      for (const p of crowd.people) {
        if (
          (state.alighted.get(p) ?? 0) > uni.uT.value ||
          !onHis(state.last.z, p.z) ||
          state.gun.fallen(p) ||
          aftermath.suffers(p) ||
          Math.abs(p.x - at.x) + Math.abs(p.y - at.y) > 14 ||
          !under(at, body, speed * dt * 2, p)
        )
          continue;
        if (!hittable(crowd, p)) {
          const to = leapt(at, body, p);
          if (site.free(to.x, to.y)) Object.assign(p, to);
          continue;
        }
        if (riders.includes(p)) law.bolts(p, face);
        const harm = law.is(p) ? null : aftermath.ran(p, ride, speed);
        if (harm !== "dead" && !crowd.quiet(p)) happen("ran", law.is(p) ? "officer" : "person", speed);
        if (harm === "stumbles") {
          const to = leapt(at, body, p);
          if (site.free(to.x, to.y)) Object.assign(p, to);
        } else
          state.gun.knock(p, ...pushed(at, p, speed), harm ? harm === "dead" : undefined, () =>
            tumbling.met(p, blows(ride, speed)),
          );
        state.sound.thud();
        did(harm ? deeds[harm] : "ran", true);
        suffers(ram.body);
      }
      for (const b of crowd.herd)
        if (
          !b.bolts &&
          onHis(state.last.z, b.z) &&
          Math.abs(b.x - at.x) + Math.abs(b.y - at.y) < 14 &&
          under(at, body, speed * dt * 2, b, 1)
        ) {
          b.bolts = { since: uni.uT.value, way: face };
          state.sound.thud();
          suffers(ram.body);
        }
      if (!street || young()) return;
      for (const r of [...street.rides]) {
        if (
          !onHis(state.last.z, r.z) ||
          share(weightOf(ride), heft(r)) > 0 ||
          !r.rider ||
          r.rider.child ||
          oath() ||
          rowOf(street.who(r)).spared ||
          Math.abs(r.x - at.x) + Math.abs(r.y - at.y) > 14 ||
          !under(at, body, speed * dt * 2, r, 0.8)
        )
          continue;
        const who = unhorsed(street, crowd, r, at, body);
        const harm = who && aftermath.ran(who, ride, speed);
        if (who && harm !== "dead") happen("ran", "person", speed);
        if (who && harm !== "stumbles")
          state.gun.knock(who, ...pushed(at, who, speed), harm === "dead", () => tumbling.met(who, blows(ride, speed)));
        state.sound.thud();
        did(harm ? deeds[harm] : "ran", true);
        suffers(ram.body);
      }
    }
  };
  let lit: readonly number[] = [],
    flown: readonly Spot[] = [],
    noticed = -99,
    singed = -99,
    flashed = -99,
    radar = -99,
    landed = -99,
    judged = 0,
    held = 0,
    hooted = -99,
    doing: Offence | null = null,
    halted: Stop | null = null,
    rolls: Rolls = { near: false, slowest: Infinity },
    broke = -99,
    checks = -99;
  const minds = (pose: ReturnType<typeof site.pose>): void => {
    const row = pose.ride ? rows[pose.ride as Vehicle] : null,
      street = site.street(),
      t = uni.uT.value;
    if (pose.trips) landed = t;
    if (t - landed < 1.5) {
      lit = street?.lights.at(me.x, me.y) ?? [];
      return;
    }
    if (!street || !row || !(row.engine || row.motor) || me.lift > 1 || me.dream > 0) {
      lit = [];
      return;
    }
    const dx = Math.cos(pose.face),
      dy = Math.sin(pose.face),
      now = street.lights.at(me.x, me.y),
      k = crossed(now, lit, pose.speed, (one) => street.lights.red(one, dx, dy));
    lit = now;
    if (k !== null && t - flashed > manners.camera.again) {
      flashed = t;
      happen("flashed", undefined, manners.camera.fine);
    }
    if (past()) return;
    const dt = Math.min(0.2, t - judged),
      on = holding(street.streets(me.x, me.y, dx, dy)),
      allowed = street.limit(me.x, me.y);
    judged = t;
    const [next, ran] = rolled(rolls, on?.sign ?? null, pose.speed),
      does = ran
        ? ("stop" as const)
        : wrong({
            on,
            crossing: street.crossing(me.x, me.y),
            slab: site.under?.(me.x, me.y) === "slab",
            speed: pose.speed,
            speeds: allowed !== null && speeding(pose.speed, allowed),
          });
    rolls = next;
    held = does !== null && does === doing ? held + dt : 0;
    doing = does;
    const done = does && held >= offences[does].for && !signal.wails && !law.leaves() ? does : null,
      seen = done && !halted && t - radar > stopping.again ? street.patrol(me, stopping.sees) : null;
    if (done && !seen && !halted && (done === "wrong" || done === "walk") && t - hooted > 6) {
      hooted = t;
      street.hoots(me.x, me.y);
    }
    const about = halted,
      [after, turn] = asked(halted, { t, seen: seen ? done : null, speed: pose.speed });
    halted = after;
    if (turn) radar = t;
    if (turn === "asked" && halted) {
      post({
        title: "Police: pull over",
        line: offences[halted.what].says,
        symbol: "exclamationmark.triangle.fill",
        least: stopping.waits * 1000,
      });
    }
    if (turn === "ticket" && about) {
      const { says, fine } = offences[about.what];
      happen("ticketed", about.what, fine);
      post({ title: says, line: `Ticket: ${money(fine, false)}. Drive safely, eh.`, ...purse.news });
    }
    if (turn === "fled") did("fled", true);
  };
  const tested = (pose: ReturnType<typeof site.pose>): void => {
    const t = uni.uT.value,
      { looks, pace, bars } = table.drives,
      street = site.street();
    if (t < checks || pose.speed < pace || !engined(pose.ride) || !glass.drives()) return;
    checks = t + looks;
    if (!posts.watched().seen && !street?.patrol(me, manners.radar.sees)) return;
    const sum = law.stops("impaired"),
      { title, line } = table.says.stopped;
    checks = t + bars;
    if (sum === null) return;
    glass.bars();
    state.sound.call({ left: 0, far: 6 });
    site.turn(pose.face);
    if (taken.now) leave();
    world.set({ ride: "walk" });
    post({ title, line: filled(line, { money: money(sum, past()) }), symbol: "steeringwheel", least: SHOW * 4 });
  };
  const spared = (him: Parameters<typeof struck>[1], z: number): void => {
    for (const b of site.rolling()) {
      if (Math.abs(b.x - me.x) + Math.abs(b.y - me.y) > 30 || Math.abs(b.z - z) > STOREY || !halts(b, him)) continue;
      const v = b.v;
      b.v = 0;
      if (v < ram.struck.least || !struck({ ...b, v }, him)) continue;
      const to = jumps(b, him).find((p) => site.free(p.x, p.y));
      if (to) {
        me.x = to.x;
        me.y = to.y;
      }
    }
  };
  const close = misses(),
    HIM = { front: 0.3, rear: -0.3, wide: 0.6 };
  const runsOver = (pose: ReturnType<typeof site.pose>): void => {
    const ride = pose.ride as Vehicle | null,
      street = site.street();
    for (const r of street?.rides ?? [])
      if (r.eyes?.honks) {
        r.eyes.honks = false;
        if (r.fleet !== "bikes" && Math.hypot(r.x - me.x, r.y - me.y) < HORNS) state.sound.horn(heard(r, me));
      }
    if (offered.carried || jet.now || (ride && rows[ride].found)) return;
    const him = { x: me.x, y: me.y, vx: Math.cos(pose.face) * pose.speed, vy: Math.sin(pose.face) * pose.speed };
    if (young()) {
      spared(him, pose.z);
      return;
    }
    for (const b of site.rolling()) {
      if (
        (b as Ride).free ||
        b.v < ram.struck.least ||
        Math.abs(b.x - me.x) + Math.abs(b.y - me.y) > 30 ||
        Math.abs(b.z - pose.z) > STOREY
      )
        continue;
      const blow = struck(b, him);
      if (!blow) continue;
      if (ride) {
        if (taken.now) leave();
        world.set({ ride: "walk" });
      }
      if (!site.throws(blow.vx, blow.vy, blow.up, undefined, isShaped(b))) return;
      const driver = street?.rides.find((r) => r === b);
      if (driver) driver.eyes = { since: 0, last: 0, slow: 0, honks: false };
      state.sound.thud();
      if (blow.speed > 8) state.sound.crash(0.3);
      happen("hurt", "struck", blow.speed);
      close.clear();
      return;
    }
    const drives = ride !== null && !isLight(weightOf(ride)),
      own = drives ? bodyOf(ride) : HIM,
      near = close.step(
        { ...own, x: me.x, y: me.y, z: pose.z, dx: Math.cos(pose.face), dy: Math.sin(pose.face), v: pose.speed },
        site.rolling().filter((b) => !(b as Ride).free),
        drives ? "ride" : "foot",
      );
    if (near !== null && !byGrave(me)) happen("close", drives ? "pass" : "traffic", near);
  };
  const smokes = (): void => {
    const all: (Omit<Parked, "yard" | "kind" | "draw"> & { much: number })[] = [...state.wrecks]
        .filter(([one]) => !jet.flames.some((f) => f.of === one))
        .map(([one]) => ({ ...one, much: help.burns(one) }))
        .filter(({ much }) => much > 0),
      own = taken.now;
    if (own && rows[own.ride].engine && worn.now > ram.smokes)
      all.push({ ...state.last, model: own.model, paint: "", much: (worn.now - ram.smokes) / (WRECK - ram.smokes) });
    if (!smoke) {
      if (!all.length || !site.view) return;
      smoke = plume(site.view.scene, 6);
    }
    smoke.begin();
    for (const { x, y, z, face, model, much } of all) {
      const body = motorOf(model);
      if (body)
        smoke.put(
          place.compose(spot3.set(x, z, -y), turned.setFromAxisAngle(up, face + Math.PI / 2), whole),
          { at: [0, 0.95, body.front * 0.62], to: [0, 1, 0], fume: true },
          0.35 + 0.65 * much,
          z,
          0,
          0,
        );
    }
    smoke.end();
  };
  const of = (p: Person): Order | null => {
    const helps = help.order(p);
    if (helps) return helps;
    const beat =
      (state.gun?.fallen(p) ? null : ((posts.sentry(p) ? null : law.order(p)) ?? posts.order(p))) ??
      state.gun?.order(p) ??
      null;
    return beat ?? state.robbed.order(p) ?? dented.order(p);
  };
  const by = (): string =>
    input.device() === "pad" &&
    (state.gun?.state()?.up || !input.active.some((c) => c.action === "arms" && c.gamepad.length))
      ? "board"
      : "arms";
  const hint = (p: Prize, swaps: boolean): string =>
    p.bus ? busTake.says : `${swaps ? "Swap for" : "Take"} the ${rides.takes[modelOf(p)].says}`;
  const shows = (): void => {
    const now = state.gun?.state(),
      up = now?.up ?? false,
      t = uni.uT.value;
    if (!up) drawn = t;
    if (!jet.now) took = t;
    const leaves = law.board(),
      hurt = Math.round(jet.now ? (jet.now.harm ?? 0) * WRECK : worn.now),
      aerial = force.hint() ?? aces.hint(t, me.lift),
      rings =
        aerial ??
        (jet.now
          ? t - took < SIGNALS
            ? jet.now.kind >= HELI
              ? [
                  { action: "rise", says: "Climb" },
                  { action: "sink", says: "Come down" },
                ]
              : input.device() === "pad"
                ? [
                    { action: "rise", says: "Faster" },
                    { action: "look", says: "Climb" },
                  ]
                : [
                    { action: "walk", says: "Faster" },
                    { action: "rise", says: "Climb" },
                  ]
            : []
          : signal.says && (signal.siren || t - signal.since < SIGNALS)
            ? [{ action: "signal", says: signal.says }]
            : []),
      board =
        leaves || up || hurt || rings.length
          ? {
              ...(leaves ?? EMPTY),
              ...(now &&
                up && {
                  counts: now.rounds === null ? [] : [{ says: now.loads ? "Loading" : now.says, value: now.rounds }],
                  ...(t - drawn < GUIDES && {
                    keys: [
                      now.rounds === null
                        ? { action: "fire", says: now.id === "fingergun" ? "Pew" : "Swing" }
                        : { action: input.device() === "pad" ? "arms" : "board", says: "Load" },
                      { action: "wheel", says: "Put away" },
                    ],
                  }),
                }),
              ...(hurt && { steel: Math.round(((WRECK - hurt) / WRECK) * 100) }),
              ...(rings.length && !(up && t - drawn < GUIDES) && { keys: rings }),
              sight:
                !now || !up || !now.free
                  ? ("off" as const)
                  : now.scope && now.aim > 0.85
                    ? ("scope" as const)
                    : now.aim > 0.5
                      ? ("aim" as const)
                      : ("hip" as const),
              hits: now?.hits ?? 0,
            }
          : null,
      next = JSON.stringify(board);
    if (next !== told) {
      told = next;
      show("game", board);
    }
  };
  const beat = (at: Spot, lasts: number): void => state.sound.hooves(heard(at, me), lasts);
  const pulled = (): Loose[] => (site.street()?.rides ?? []).flatMap(({ team }) => (team && !team.gone ? [team] : []));
  const frees = (horse: object, way: number): boolean => {
    const street = site.street(),
      r = street?.rides.find(({ team }) => team === horse),
      b = r ? street?.unhitch(r, way) : null;
    if (!b) return false;
    site.crowd()?.herd.push(b);
    state.sound.whinny(heard(b, me));
    for (let k = 0; k < 6; k += 1)
      state.sound.hooves(heard({ x: b.x + Math.cos(way) * k * 5, y: b.y + Math.sin(way) * k * 5 }, me), 0.4 + k * 0.4);
    return true;
  };
  return {
    rolled: (p: Person, from: Spot, wide: number, vx: number, vy: number): boolean => {
      const crowd = site.crowd();
      if (!crowd || state.gun?.fallen(p) || aftermath.suffers(p) || (state.alighted.get(p) ?? 0) > uni.uT.value)
        return false;
      if (wide && state.gun?.taught() && hittable(crowd, p, byGrave(p)) && !crowd.parts.get(p)?.dog) {
        falls(p, vx, vy);
        return true;
      }
      const to = leapt({ ...from, face: Math.atan2(vy, vx) }, { front: 0, rear: 0, wide }, p);
      if (Math.hypot(to.x - p.x, to.y - p.y) < ram.rolls.leaps && site.free(to.x, to.y)) Object.assign(p, to);
      return false;
    },
    tipped: (box: object, vx: number, vy: number): boolean => {
      const street = site.street(),
        crowd = site.crowd(),
        r = street?.rides.find((o) => o === box);
      if (
        !street ||
        !crowd ||
        !r ||
        young() ||
        oath() ||
        !state.gun?.taught() ||
        byGrave(r) ||
        !mayFall(r, r.rider !== null && !!rowOf(street.who(r)).spared)
      )
        return false;
      const who = unhorsed(
        street,
        crowd,
        r,
        { x: r.x, y: r.y, face: Math.atan2(vy, vx) },
        { front: 0, rear: 0, wide: r.wide },
      );
      if (who) falls(who, vx, vy);
      return who !== null;
    },
    law,
    hunt: chopper.now,
    force: force.now,
    duel: force.duel,
    river: river.now,
    spills: (vx: number, vy: number, up: number): boolean => {
      if (young()) return false;
      if (taken.now) leave();
      world.set({ ride: "walk" });
      return site.throws(vx, vy, up);
    },
    thrownOut: (vx: number, vy: number, speed: number): boolean => site.thrownOut?.(vx, vy, speed) ?? false,
    rises: (p: Person): void => {
      state.gun?.rises(p);
    },
    high: (p: Person): number => state.gun?.high(p) ?? 0,
    drives: (r: Ride): string | null => (r.rider || r.team ? null : state.robbed.driver(r.model, r.own)),
    enlist: state.robbed.enlist,
    help,
    cars: cops.cars,
    body: (ride: string | null): Body & { steel: boolean } => {
      const kind = (ride ?? "walk") as Vehicle,
        own = bodyOf(kind);
      return { ...own, front: Math.max(NOSED, own.front), steel: Boolean(rows[kind].engine) };
    },
    his: (w: Omit<Parked, "kind" | "draw" | "yard" | "z">): boolean => {
      const z = site.ground(w.x, w.y),
        was = parkedOwn(w);
      if (!site.street()?.ready(w.model) || z === null) return false;
      if (was) clears(was);
      return parks({ ...w, z }, "own") !== null;
    },
    step: (dt: number, out: boolean): void => {
      if (!STILL && site.street()) {
        if (noted === undefined) {
          noted = kept();
          const was = taken.now ? null : readUnder(noted, world.get().ride, (model) => rides.takes[model]?.ride);
          if (was) {
            taken.now = was.mount;
            state.sort = was.own ? "own" : "took";
          }
        }
        const text = writeUnder(taken.now, state.sort === "own");
        if (text !== noted) {
          noted = text;
          notes(text);
        }
      }
      const crowd = site.crowd(),
        pose = site.pose(),
        own = taken.now,
        here = site.player();
      rollEmpty(dt);
      if (leaving.brake && leaving.brake !== pose.ride) {
        leaving.brake = null;
        leaving.then = null;
      }
      if (leaving.brake && pose.ride === leaving.brake && Math.abs(pose.speed) <= SLOW) {
        const then = leaving.then;
        leaving.brake = null;
        leaving.then = null;
        if (taken.now) leave();
        world.set({ ride: "walk" });
        then?.();
      }
      if (strong.holds())
        strong.step(
          dt,
          pose,
          years().size,
          tiny() &&
            !pose.ride &&
            !pose.sits &&
            !small.led &&
            !me.indoors &&
            world.get().game === "none" &&
            !past() &&
            !me.dream,
          uni.uT.value,
        );
      if (crowd && ruled !== crowd) {
        ruled = crowd;
        crowd.minds({ least: 0, begin: () => {}, of, placed: () => law.placed() });
        state.gun = armed(
          crowd,
          site.view,
          {
            ...law,
            flyers: () => [...air.bodies(), ...chopper.bodies(), ...river.bodies()],
            grounds: (id, way, push) => {
              if (id === river.id) {
                if (river.down()) did("shotboat", true);
                return;
              }
              if (id === chopper.id) {
                if (chopper.down()) did("shotheli", true);
                return;
              }
              air.down(id, way, push);
              if (minded()) law.notes("drone");
            },
            drawn: pulled,
            frees,
            cyclists: () =>
              (site.street()?.rides ?? []).filter(
                (r) =>
                  r.fleet === "bikes" && mayFall(r, r.rider !== null && !!rowOf(site.street()?.who(r) ?? "").spared),
              ),
            unseats: (r, way) => {
              const street = site.street(),
                off = street && unseat(street, crowd, r, way);
              if (street && off?.bike) {
                const one = off.bike;
                stay(
                  one,
                  "",
                  () => street.parked.includes(one),
                  () => {
                    street.unpark(one);
                  },
                  "lies",
                );
              }
              return off?.who ?? null;
            },
          },
          (what) => {
            if (what === "bang" && law.leaves()) law.notes(what);
            else did(what, true);
            if (what !== "memorial" || !minded()) return;
            state.gun?.calm();
            keeps(rules.most, uni.uT.value);
            note({ symbol: "", says: "Not here. A soldier is buried here." }, SHOW * 4);
          },
          site.free,
          { ground: site.ground, street: site.street, buses: site.above?.buses, vehicles: site.vehicles },
        );
      }
      if (own && workModel(own.model) && !cityOf(world.get().style).works) world.set({ ride: "walk" });
      if (own && world.get().ride !== own.ride) leave();
      state.last = pose;
      if (shelf.asks !== null || shelf.lends) brings(out);
      if (offered.carried) site.street()?.ready(busTake.coach.id);
      if (helmed.asks && !pose.sits && site.street()?.ready(busTake.coach.id)) {
        const bus = helmed.asks;
        helmed.asks = null;
        state.near = { x: me.x, y: me.y, bus };
        take();
      }
      const { pulls, calls } = state.robbed.step(
        dt,
        own && pose.ride
          ? { x: me.x, y: me.y, wide: bodyOf(pose.ride as Vehicle).wide, speed: Math.abs(pose.speed) }
          : null,
      );
      if (calls) did("cruiser", true);
      if (pulls && taken.now) {
        const { says } = rides.takes[taken.now.model];
        leave();
        world.set({ ride: "walk" });
        note({ symbol: "", says: `They pulled you out of the ${says}` }, SHOW * 2);
      }
      if (pose.ride !== state.rode) {
        state.rode = pose.ride;
        worn.now = 0;
      }
      if (pose.ride && roams() && crowd) {
        state.gun?.teach();
        rams(crowd, pose.ride as Vehicle, pose.speed, dt);
      }
      if (jet.now) state.gun?.teach();
      for (const [one] of state.wrecks) if (!site.street()?.parked.includes(one)) state.wrecks.delete(one);
      help.step(roams() && !learning.on);
      if (jet.flames.length) {
        jet.flames = jet.flames.filter((f) => state.wrecks.has(f.of as Parked) && help.burns(f.of) > PUT_OUT);
        for (const f of jet.flames) f.left = help.burns(f.of);
      }
      if (
        out &&
        !pose.ride &&
        me.lift < 1 &&
        uni.uT.value - singed > health.flames.every &&
        jet.flames.some((f) => Math.hypot(f.x - me.x, f.y - me.y) < health.flames.near * f.size)
      ) {
        singed = uni.uT.value;
        happen("singed", undefined, health.flames.takes);
      }
      dented.step(roams());
      for (const p of jet.left) if (p.wreck) p.burns = help.burns(p);
      smokes();
      if (out && here && roams() && !learning.on) runsOver(pose);
      if (out && here && minded() && !learning.on) {
        minds(pose);
        tested(pose);
        spotted();
      }
      const row = pose.ride ? rows[pose.ride as Vehicle] : null,
        kind = row?.motor ? "bike" : row?.engine ? build(pose.ride as Vehicle) : null;
      engine.step(
        dt,
        kind && kind !== "light"
          ? voiceOf(kind, kind === "motor" && own ? makeOf(own.model, own.paint) : undefined)
          : null,
        pose.speed,
        Math.max(input.hold("rise"), input.stick("walk")[1]),
        kind ? pose.drift : 0,
        { ahead: pose.ahead, hand: kind !== null && input.hold("jump") > 0.5, scrape: pose.grinds },
      );
      if (kind && site.view) tyres ??= skid(site.view.scene);
      if (tyres) {
        const body = kind ? bodyOf(pose.ride as Vehicle) : null;
        tyres(body && pose, body?.rear ?? 0, body?.wide ?? 0);
      }
      if (out) {
        stock();
        posts.step(did);
        if (past()) clops(site.rolling(), beat);
      }
      if (pose.ride === "carriage" && !past()) {
        state.wagon = null;
        taken.now = null;
        worn.now = 0;
        world.set({ ride: "walk" });
      }
      if (state.wagon) {
        state.wagon.v = Math.abs(pose.ahead);
        hoofs[0] = state.wagon;
        clops(hoofs, beat);
      }
      const steel = pose.ride !== null && rows[pose.ride as Vehicle].engine !== undefined,
        looks = {
          ride: own ? `${own.model} ${own.paint}` : (pose.ride ?? ""),
          suit: steel || jet.now ? null : kit.lent() ? "lent" : (kit.worn() ?? "own"),
        },
        noticed = crouched().seen * law.known(looks);
      const over = air.step(dt, {
        seen: noticed,
        z: pose.z,
        leaves: minded() && !past() && !law.held() && !byGrave(me, GRAVE.far + fleet.shy) ? law.leaves() : 0,
        covered: !out || (site.above?.covered() ?? false),
      });
      const above = chopper.step(dt, {
          z: pose.z,
          seen: noticed,
          covered: !out || (site.above?.covered() ?? false),
          leaves:
            minded() && !past() && !law.held() && !(jet.now && jet.now.kind < HELI && !jet.run.down) ? law.leaves() : 0,
        }),
        wing = force.step(dt, {
          on: minded() && !past() && !young() && !law.held(),
          z: pose.z,
          leaves: law.leaves(),
          vx: pose.goes?.x ?? 0,
          vy: pose.goes?.y ?? 0,
        });
      const sails = river.step(dt, {
        leaves: !minded() || past() || law.held() || !out ? 0 : young() ? Number(law.tried()) : law.leaves(),
        z: pose.z,
        face: pose.face,
        child: young(),
      });
      const motor = steel,
        hides = !out || me.lift > 6 || (offered.carried && !sails.his) || jet.now !== null;
      const road = cops.step(dt, {
          leaves: minded() && !past() && cityOf(world.get().style).police.car && !law.held() ? law.leaves() : 0,
          also: over.seen || above.seen || sails.seen || law.sees(),
          z: pose.z,
          sits: motor ? "car" : pose.ride ? "light" : "foot",
          heavy: weightOf(pose.ride),
          body: bodyOf((pose.ride ?? "walk") as Vehicle),
          face: pose.face,
          vx: pose.goes?.x ?? 0,
          vy: pose.goes?.y ?? 0,
          gone: hides,
          seen: noticed,
        }),
        all = {
          seen:
            over.seen ||
            above.seen ||
            wing.seen ||
            sails.seen ||
            road.seen ||
            road.told ||
            (state.gun?.known() ?? false),
          knows: road.knows,
          hits: over.hits,
          arrows: [...over.arrows, ...above.arrows, ...wing.arrows, ...sails.arrows, ...road.arrows],
          held: sails.held ?? road.held,
        };
      if (minded())
        law.step(dt, {
          looks,
          above: all,
          siege: state.gun?.siege() ?? null,
          here: here !== null,
          speed: pose.speed,
          riding: pose.ride !== null,
          carried: offered.carried || !!pose.sits,
          inside: jet.now !== null || (own !== null && rows[own.ride].engine !== undefined),
          robbed: state.robbed.angry(),
        });
      else law.drop(dt);
      const spots = [...over.spots, ...above.spots, ...wing.spots, ...sails.spots, ...road.spots];
      if (spots.length || flown.length) {
        lights.now = [...lights.now.filter((l) => !flown.includes(l)), ...spots];
        flown = spots;
      }
      const roofed = out && !jet.now && !pose.ride && site.above !== undefined && me.lift > 1 && pose.stands;
      const { game } = world.get(),
        ready = out && input.layers.every((l) => ROOMS.has(l));
      state.gun?.rest(game !== "none", true);
      const house = game === "none" ? (site.house?.() ?? null) : null;
      if (game === "none") {
        state.gun?.step(dt, ready && (here !== null || roofed) && !law.held(), {
          house,
          may: house !== null && input.layers.every((l) => ROOMS.has(l)) && !law.held() && !pose.sits,
          stands: pose.stands,
        });
        shows();
      } else told = "";
      const was = state.near,
        eye = { x: me.x, y: me.y, look: me.look },
        riders = law.riders(),
        known = (all: Prize[]): Prize[] =>
          all.map((p) => (was && same(was, p) ? Object.assign(was, { x: p.x, y: p.y }) : p));
      state.near =
        ready &&
        here &&
        !offered.carried &&
        !state.wagon &&
        !jet.now &&
        !pose.sits &&
        !law.held() &&
        pose.speed < rules.swift
          ? (meant(eye, known(offers()), rides.reach, was) ??
            meant(eye, known(riders.map((rider): Prize => ({ x: rider.x, y: rider.y, rider }))), rides.leaps, was))
          : null;
      taken.near = state.near
        ? mountOf(state.near)
        : riders.length || crowd?.herd.length
          ? { ride: "horse", model: "horse", paint: "" }
          : null;
      const wasBoat = state.nearBoat;
      state.nearBoat =
        ready && here && !state.near && !pose.ride && !pose.sits && !offered.carried && !law.held()
          ? meant(eye, boats?.canal()?.offers(me.x, me.y) ?? [], boatRules.reach, wasBoat)
          : null;
      const plane =
        ready &&
        (here || jet.now || roofed) &&
        !state.near &&
        !state.nearBoat &&
        !offered.carried &&
        !pose.ride &&
        !pose.sits &&
        !law.held()
          ? jets.hint()
          : null;
      if (!plane && aboard && !offered.ride) hush();
      const other = plane !== aboard;
      aboard = plane;
      offered.prize = state.near !== null || state.nearBoat !== null;
      if (state.near) state.lately = { prize: state.near, t: uni.uT.value };
      const cab = state.near?.ride,
        place = cab?.team && !pose.ride && !empty(state.near as Prize) ? rides.takes[cab.model].seat : undefined;
      offered.fare =
        cab && place && (place.x === 0 || (cab.team?.sits.length ?? 0) < 2)
          ? () =>
              fare(
                cab,
                place,
                me,
                () =>
                  site.street()?.rides.includes(cab) === true && cab.team?.gone === false && cab.team.sits.length > 0,
              )
          : null;
      if (offered.ride) {
        state.said = 0;
        return;
      }
      if (state.wagon && ready) {
        if (
          (uni.uT.value - state.began < REMINDS || Math.abs(pose.ahead) < STANDS) &&
          uni.uT.value - state.said > TELLS
        ) {
          state.said = uni.uT.value;
          note({ symbol: "", says: "Get off", action: by() }, SHOW);
        }
        return;
      }
      if (plane) {
        if (other || uni.uT.value - state.said > TELLS) {
          state.said = uni.uT.value;
          note({ symbol: "", says: plane, action: by() }, SHOW);
        }
        return;
      }
      if (tiny()) {
        const lifts = mighty(pose) ? (strong.holds() ? "Put it down" : strong.near(me)) : null,
          says = typeof lifts === "string" ? lifts : lifts ? `Lift the ${rides.takes[lifts.says].says}` : null;
        if (says) {
          if (uni.uT.value - state.said > TELLS || says !== lifted) {
            state.said = uni.uT.value;
            note({ symbol: "", says, action: by() }, SHOW);
          }
          lifted = says;
          return;
        }
        if (lifted) {
          lifted = null;
          hush();
        }
      }
      if (state.nearBoat) {
        if (state.nearBoat.key !== wasBoat?.key || uni.uT.value - state.said > TELLS) {
          state.said = uni.uT.value;
          note(
            {
              symbol: "",
              says:
                state.nearBoat.model === "police-boat"
                  ? "Steal the police boat"
                  : ((pays) =>
                      pays
                        ? `Rent the ${boatRow[state.nearBoat.model].says}, ${money(pays, past())}`
                        : `Take the ${boatRow[state.nearBoat.model].says}`)(
                      costs({ rent: state.nearBoat.rent ?? null }, purse.get().money),
                    ),
              action: by(),
            },
            SHOW,
          );
        }
        return;
      }
      if (!state.near || robs(state.near)) {
        if (was || wasBoat) hush();
        state.said = 0;
        return;
      }
      const more = offered.second ?? (offered.fare ? "Ride along" : null);
      if (state.near !== was || more !== added || uni.uT.value - state.said > TELLS) {
        added = more;
        state.said = uni.uT.value;
        note(
          {
            symbol: "",
            says: hint(state.near, pose.ride !== null),
            action: by(),
            ...(more && { other: { says: more, action: "board" } }),
          },
          SHOW,
        );
      }
    },
  };
};
