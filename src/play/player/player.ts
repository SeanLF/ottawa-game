import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { around, type Body, type Post, postStops, wallsNear } from "../../base/core/body-collision.ts";
import { cheat } from "../../base/core/cheat-code.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { CELL, me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { tall } from "../../base/core/solid-registry.ts";
import { world } from "../../base/core/world-settings.ts";
import { spare } from "../../base/quality/settings.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { thronged } from "../../life/events/crowd-days/crowd-areas.ts";
import { lost, seat, weightOf } from "../../life/traffic/vehicle-weight.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { inner } from "../../place/buildings/passages/index.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import { raised } from "../../place/ground/bridges/raised-surfaces.ts";
import { cheeks } from "../../place/ground/house-steps/index.ts";
import { spiralAt } from "../../place/ground/stairs/spiral-stairs.ts";
import { down, held } from "../../place/ground/underground/index.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { young } from "../character/current-character.ts";
import { glass } from "../drinking/drink-state.ts";
import { softens } from "../drinking/rules.ts";
import { emotes } from "../emotes/index.ts";
import { flyers } from "../flying/flight-physics.ts";
import { made } from "../police/car-makes.ts";
import { waits } from "../rides/surface-needs.ts";
import { ridden } from "../skills/index.ts";
import { arrivals, type Placement } from "./arrival.ts";
import { playerBalloonAndParachute } from "./balloon-and-parachute.ts";
import { over } from "./bridge-levels.ts";
import { rig, type Shot } from "./camera-rig.ts";
import { cameraSubject } from "./camera-subject.ts";
import { type Far, zooms } from "./camera-zoom.ts";
import { type Facts as Afoot, crouched, dip, lying, slopes } from "./crouch.ts";
import { taken, worn } from "./current-vehicle.ts";
import { eased, limps } from "./damaged-handling.ts";
import { dogTeam } from "./dog-team.ts";
import { dash, wake } from "./fast-travel.ts";
import { widensView } from "./flight-distance.ts";
import { followingCamera } from "./following-camera.ts";
import { gaze } from "./gaze.ts";
import { playerGoingPlaces } from "./going-places.ts";
import { groundChecks } from "./ground.ts";
import { rumble } from "./haptics.ts";
import { hold } from "./held-item.ts";
import { playerJetFlight } from "./jet-flight.ts";
import { playerJumpingAndCrouching } from "./jumping-and-crouching.ts";
import { PULL } from "./leaps.ts";
import { startMoment } from "./moment.ts";
import { G, parked, rowOn, rows, type Vehicle, type Wheels, type Wish } from "./move.ts";
import { nearbyScene } from "./nearby.ts";
import { photography } from "./photo.ts";
import { playerAfflictions } from "./player-afflictions.ts";
import { playerBail } from "./player-bail.ts";
import { playerBlownUp } from "./player-blown-up.ts";
import { playerCollisions } from "./player-collisions.ts";
import { playerCrossing } from "./player-crossing.ts";
import { playerFooting } from "./player-footing.ts";
import { playerImpacts } from "./player-impacts.ts";
import { playerIntent } from "./player-intent.ts";
import { ABOVE, brow, HARSH, LOW, ROOM, STEP_UP, steady } from "./player-limits.ts";
import { playerModes } from "./player-modes.ts";
import { playerPose } from "./player-pose.ts";
import { playerPosture } from "./player-posture.ts";
import { playerPropulsion } from "./player-propulsion.ts";
import { playerStance } from "./player-stance.ts";
import { startState } from "./player-state.ts";
import { playerSubsteps } from "./player-substeps.ts";
import type { Ways } from "./player-surroundings.ts";
import { playerThrows } from "./player-throws.ts";
import { playerTricks } from "./player-tricks.ts";
import { playerTumbling } from "./player-tumbling.ts";
import { playerWalking } from "./player-walking.ts";
import { playerWallPower } from "./player-wall-power.ts";
import { playerWheels } from "./player-wheels.ts";
import { playerWishes } from "./player-wishes.ts";
import { rideFooting } from "./ride-footing.ts";
import { seating } from "./seating.ts";
import { shore } from "./shore.ts";
import shots from "./shots.json" with { type: "json" };
import type { Twist } from "./shoved.ts";
import { small } from "./shrink-state.ts";
import { squeezes } from "./squeeze.ts";
import { storeys } from "./storeys.ts";
import { startStride } from "./stride.ts";
import { mayEnter, mayLeave } from "./swim.ts";
import { carries, gradual, underfoot } from "./treads.ts";
import { rises as stands } from "./tumble.ts";
import { passes, standsIn, stature } from "./wall-clearance.ts";

const PATIENCE = 0.7,
  DROP = 0.35,
  EDGE = 1.2,
  SINK = 45;
export type Player = ReturnType<typeof player>;
seat.of = () => taken.now;
export const player = (ways: Ways) => {
  const { blocks, land, camera, mall, rides, decks, people, walks, far, ready, fade, ice, paved, foots } = ways;
  const { at, coming, height, wet, solid, roof, above, posts, clearSpot } = land;
  const m: Motion = parked(me.look),
    view = rig(camera);
  const state = startState();
  const twist: Twist = { spin: 0 };
  let behind: Far = { far: 1, owed: 0, eyes: false };
  let afloat = 0;
  let bound = false;
  const sight = gaze();
  const shotOf = (ride: Vehicle): Shot => {
    const on = taken.now;
    return ((on?.ride === ride ? (shots.of as Partial<Record<string, string>>)[on.model] : undefined) ??
      own(ride).shot) as Shot;
  };
  const footing = rideFooting();
  let narrow = false;
  const indoors = () => (me.indoors === null || me.indoors === undefined ? null : mall());
  const own = (ride: Vehicle): Wheels => {
    const on = taken.now?.ride === ride ? taken.now : null,
      row = rowOn(ride, footing.now, on?.model);
    const now = ridden(ride, on ? made(row, on.model, on.paint) : row);
    const pulls = ride === lost.ride ? eased(now, 1 + lost.kilos / weightOf(ride)) : now;
    return worn.flat ? limps(pulls) : pulls;
  };
  const riding = (): Vehicle | null => {
    const { ride } = world.get();
    return ride === "walk" ||
      photo.left ||
      state.spilt ||
      narrow ||
      indoors() ||
      (me.lift < 3 && thronged(me.x, me.y)) ||
      (rows[ride].later && past() && !cheat.on) ||
      (rows[ride].needs &&
        (waits(rows[ride].needs, uni.uSeason.value.x) !== null || (rows[ride].ground && footing.now === null)))
      ? null
      : ride;
  };
  const run = dash(walks, spare, {
      height,
      far,
      deck: deckAt,
      solid,
      known: (x, y) => at(x, y) !== undefined,
      above,
      ready,
      clearSpot,
      ice,
      wet,
    }),
    touched = wake();
  const place = (x: number, y: number, { face, tilt, lift }: Placement): void => {
    jets.drops(dry);
    sitting.clear();
    arriving.clear();
    state.trip = null;
    me.indoors = null;
    const deck = deckAt(x, y),
      ground = run.ground(x, y);
    state.eye = deck ?? ground;
    state.planted = [x, y];
    Object.assign(me, { x, y, lift: lift ?? 0, look: face ?? me.look, tilt: tilt ?? 0.02 });
    Object.assign(m, parked(me.look));
    state.hop = state.fall = state.vx = state.vy = 0;
    state.descent = null;
    state.drop = null;
    state.aloft = me.lift > 0;
    state.wrote = me.look;
    view.jump();
  };
  const freed = (x: number, y: number, { face }: Placement): boolean => {
    if (!solid(me.x, me.y) || deckAt(me.x, me.y) !== null) return false;
    const [a, b] = clearSpot(x, y);
    Object.assign(me, { x: a, y: b, look: face ?? Math.atan2(y - b, x - a) });
    m.face = state.wrote = me.look;
    state.planted = [a, b];
    view.jump();
    return true;
  };
  const arriving = arrivals(fade, { place, settled: run.settled, freed });
  const closer = (out: number): void => {
    if (photo.left) {
      photo.adjust(Math.exp(out));
      return;
    }
    const { camera } = world.get(),
      eyes = camera === "eyes";
    behind = zooms(behind.eyes === eyes ? behind : { ...behind, owed: 0, eyes }, out);
    if (behind.eyes !== eyes) world.set({ camera: behind.eyes ? "eyes" : "shoulder" });
  };
  const standable = (x: number, y: number): boolean => {
    const room = indoors(),
      clear = (all: readonly Post[]): boolean =>
        all.every(
          (p) =>
            !postStops(p, { floor: state.eye, up: me.lift, high: upright() }) ||
            Math.hypot(p.x - x, p.y - y) > p.r + ROOM,
        );
    if (room) return room.ground(x, y, state.eye ?? 0) !== null && clear(standsIn(room, x, y, state.eye ?? 0));
    return (
      !solid(x, y) &&
      !(barred() && drowned(x, y) && !mayEnter(riding() === null, barred())) &&
      Math.abs(surface(x, y, (state.eye ?? 0) + me.lift) - (state.eye ?? 0)) < STEP_UP &&
      clear(posts(x, y, 1))
    );
  };
  const ground = {
    get eye() {
      return state.eye;
    },
    set eye(z) {
      state.eye = z;
    },
    indoors: () => Boolean(indoors()),
    standable,
    surface: (x: number, y: number, z: number) => surface(x, y, z),
  };
  const sitting = seating(me, m, ground, steady),
    photo = photography(me, m, ground, brow);
  const level = (): boolean =>
    indoors() !== null || lying(slopes((x, y) => surface(x, y, (state.eye ?? 0) + me.lift + 1), me.x, me.y, m.face));
  const afoot = (runs = false): Afoot => ({
    may:
      !photo.left &&
      !state.trip &&
      !sitting.now &&
      !state.fling &&
      !state.drop &&
      !state.flying &&
      !state.aloft &&
      !state.jumped &&
      !hold.down &&
      !bound &&
      state.blown === null &&
      jet.now === null &&
      riding() === null &&
      state.stage?.act !== "crouch" &&
      !emotes.stands() &&
      me.lift - rest() < (state.squat.down ? EDGE : STEP_UP),
    room: headroom(),
    lies: (state.squat.flat || state.squat.press !== null) && emotes.now() === null && level(),
    runs,
    holds: input.pushed("crouch") || input.pushed("close"),
  });
  const bows = (): number => (photo.left ? 0 : dip(state.squat, crouched().slides, brow()));
  const pains = (kind: "landing" | "crash", much: number): void => {
    if (!young()) happen("hurt", kind, much);
    else if (!riding()) small.sat ??= 0;
  };
  const rest = (): number =>
    indoors()
      ? 0
      : carries(
          state.aloft ? roof(me.x, me.y) : underfoot(roof, me.x, me.y, me.lift, state.takes),
          me.lift,
          state.takes,
        );
  const upright = (): number => brow() - photo.low - bows();
  const frame = (climb = 0): Body =>
    stature({
      eye: state.eye ?? 0,
      roof: rest(),
      lift: me.lift,
      hop: state.hop,
      high: upright(),
      climb,
      rides: riding() !== null,
    });
  const falls = (dt: number, base: number): void => {
    state.fall = Math.max(-SINK, state.fall - (state.jumped ? PULL : G) * dt);
    me.lift += state.fall * dt;
    if (me.lift > base) return;
    me.lift = base;
    comesDown(-state.fall);
  };
  const comesDown = (speed: number): void => {
    state.fall = 0;
    if (speed > 2) rumble("landing", speed / 14, speed / 8, 90);
    if (speed > HARSH && !drowned(me.x, me.y)) pains("landing", speed);
  };
  const floats = (): boolean => {
    const ride = riding();
    return ride !== null && own(ride).floats;
  };
  const { surface, dry, onIce, drowned } = groundChecks(
    land,
    {
      spiral: spiralAt,
      deck: deckAt,
      ice,
      far,
      track: (x, y, z) => chute.lane(x, y, z) !== null,
    },
    {
      get eye() {
        return state.eye;
      },
      get lift() {
        return me.lift;
      },
      floats,
    },
  );
  const halls = storeys(me, () => ({
    eye: state.eye,
    hop: state.hop,
    high: upright(),
    firm: riding() !== null || photo.left !== null,
  }));
  const floor = (room: Inside | null): number => {
    const lane =
      state.trip?.z0 === undefined
        ? (mall()?.lane(me.x, me.y, (state.eye ?? 0) + me.lift) ??
          (room ? null : chute.lane(me.x, me.y, state.eye === null ? Infinity : state.eye + me.lift)))
        : null;
    if (lane) return lane.floor(me.x, me.y);
    if (room) return halls.floor(room, state.trip);
    return surface(me.x, me.y, state.eye === null ? Infinity : state.eye + me.lift);
  };
  const barred = (): boolean => !floats() && !photo.left && !indoors() && uni.uSeason.value.x < 0.5;
  const floating = (dt: number, up: number): void => {
    if (
      state.trip ||
      !barred() ||
      (riding() === null && !state.flying) ||
      me.lift > ABOVE + 0.4 ||
      up > 0.1 ||
      !drowned(me.x, me.y)
    ) {
      afloat = 0;
      return;
    }
    afloat += dt;
    if (afloat < PATIENCE) return;
    afloat = 0;
    const spot = shore(me.x, me.y, drowned, dry);
    if (spot) go(...spot, true, { seen: true, face: Math.atan2(spot[1] - me.y, spot[0] - me.x) });
  };
  const free = (a: number, b: number, room: Inside | null, climb: number): boolean => {
    if (mall()?.lane(a, b, (state.eye ?? 0) + me.lift) ?? (room ? null : chute.lane(a, b, (state.eye ?? 0) + me.lift)))
      return true;
    if (room) return halls.free(room, a, b);
    if (coming(a, b)) return false;
    const ride = riding(),
      onFoot = ride === null;
    if (
      me.lift < (ride ? own(ride).leap : 1) &&
      drowned(a, b) &&
      !drowned(me.x, me.y) &&
      !mayEnter(onFoot && !state.flying, barred())
    )
      return false;
    if (onFoot && !state.flying && drowned(me.x, me.y) && !drowned(a, b) && !mayLeave(onFoot, dry(a, b))) return false;
    const jumps = room || ride ? 0 : state.hop,
      lift = me.lift + jumps,
      top = (state.eye ?? 0) + lift;
    const open = passes(
      (x, y) =>
        roof(x, y) > over(height(x, y), deckAt(x, y), top, lift) + climb &&
        !(onFoot && gradual(roof, me, x, y)) &&
        !down(x, y, top) &&
        !mall()?.mouth(x, y),
      me.x,
      me.y,
      a,
      b,
    );
    if (open || !onFoot || state.flying) return open;
    return squeezes(wallsNear(nearby.walls, a, b, frame(climb)), [me.x, me.y], [a, b]);
  };
  const dogs = dogTeam(me, m, {
    get eye() {
      return state.eye;
    },
    get boxes() {
      return nearby.boxes;
    },
    posts,
    surface,
    free: (x, y) => free(x, y, null, 0),
  });
  const settle = (dt: number, room: Inside | null, ride: Vehicle | null): void => {
    const ground = floor(room);
    if (state.eye === null || state.skated !== null) {
      state.eye = ground;
      me.lift = state.skated ?? me.lift;
      return;
    }
    if (state.planted && !room && me.x === state.planted[0] && me.y === state.planted[1] && me.lift < LOW) {
      state.eye = surface(me.x, me.y, Infinity);
      return;
    }
    state.planted = null;
    const was = state.eye,
      flying = ride ? me.lift > rest() + 0.05 : false;
    if (
      !state.trip &&
      (ride
        ? flying || was - ground > DROP
        : !photo.left && !state.aloft && (me.lift > rest() + 0.05 || was - ground > EDGE))
    ) {
      state.eye = ground;
      me.lift = Math.max(0, me.lift + was - ground);
    } else state.eye += (ground - state.eye) * (1 - Math.exp(-(ride ? own(ride).follow : 9) * dt));
    if (photo.left) me.lift = Math.max(0, me.lift + was - state.eye);
  };
  const once = (dt: number, wish: Wish, up: number, most: number): void => {
    state.skated = null;
    widensView(state, m);
    if (state.blown !== null) {
      watches();
      return;
    }
    if (jet.now && !photo.left) {
      jetted(dt, wish, up);
      return;
    }
    moment.dt = dt;
    moment.wish = wish;
    moment.up = up;
    moment.most = most;
    postures(moment);
    propels(moment);
    bolts(moment.room, moment.ride, wish);
    if (crosses(moment)) return;
    photo.limit();
    carried(dt, moment.going);
    bump(dt, moment.room);
    if (state.eye !== null && !photo.left && !state.trip?.rush && !offered.carried) mall()?.pass(state.eye + me.lift);
    if (!state.trip?.rush) settle(dt, indoors(), riding());
    floating(dt, moment.up);
  };
  const { current: nearby, gather: gathered } = nearbyScene(
    {
      shared: () => [held(), inner(), ...raised()],
      deckCount: () => decks.count,
      past,
      rails: (old) => (old ? decks.old : decks.today),
      street: (x, y, z) => (down(x, y, z) ? [] : around(blocks, CELL, x, y)),
      details: (x, y) => [...cheeks(x, y), ...tall.near(x, y)],
      outer: () => mall()?.outer,
    },
    {
      posts,
      foots,
      rides: () => [...rides(), ...jets.solid()],
      people,
      mounted: () => riding() !== null,
    },
  );
  const { go, visit, enter, leave, carried } = playerGoingPlaces(state, {
    m,
    ways,
    riding,
    indoors,
    barred,
    photo,
    run,
    touched,
    arriving,
    drowned,
    dry,
    rest,
  });
  const { headroom, crouches, lowers, sit, stunt, hops, bounds, jump } = playerJumpingAndCrouching(state, {
    m,
    riding,
    own,
    photo,
    sitting,
    afoot,
    rest,
    indoors,
  });
  const { plunges, climbs, drops, asked, balloon } = playerBalloonAndParachute(state, {
    m,
    ways,
    rest,
    barred,
    drowned,
    pains,
    hops,
    photo,
    indoors,
    riding,
    falls,
    comesDown,
  });
  const { blows, jetted } = playerJetFlight(state, {
    m,
    ways,
    rest,
    barred,
    drowned,
    dry,
    pains,
    settle,
    nearby,
    sight,
  });
  const { meets, meetsWall, struck, bump, rams } = playerCollisions(state, {
    m,
    ways,
    riding,
    own,
    frame,
    upright,
    photo,
    nearby,
    go,
    twist,
    pains,
  });
  const { laced, leaps } = playerStance(state, { footing, sitting, photo, riding, indoors, rest });
  const pose = playerPose(state, {
    m,
    view,
    camera,
    footing,
    dogs,
    sitting,
    photo,
    surface: (x, y, z) => surface(x, y, z),
    riding,
    laced,
    leaps,
    rest,
    balloon: () => balloon(),
  });
  const footingAt = playerFooting(state, { ways, photo, indoors, floats, barred, drowned, rest, floor });
  const moment = startMoment();
  const watches = playerBlownUp(state, { m, dry, drowned, barred, riding });
  const bolts = playerWallPower(state, { m, ways, photo, sitting, riding, barred, drowned });
  const { pushed, throws } = playerThrows(state, { m, twist, photo, sitting, riding, indoors });
  const bail = playerBail(state, { m, ways, photo, sitting, riding, indoors, rest, plunges });
  const postures = playerPosture(state, {
    m,
    photo,
    headroom,
    rest,
    indoors,
    riding,
    falls,
    drops,
    climbs,
    balloon,
    laced: () => laced(),
  });
  const wheels = playerWheels(state, { m, twist, surface, onIce, own, rest, falls });
  const { walks: walksOn, sliding } = playerWalking(state, { m, view, barred, drowned, headroom });
  const tumblesAlong = playerTumbling(state, { m, ways, rest, drowned, surface });
  const propels = playerPropulsion(state, { m, photo, wheels, rest, balloon, walks: walksOn, tumblesAlong });
  const crosses = playerCrossing(state, {
    m,
    ways,
    photo,
    nearby,
    free,
    rest,
    frame,
    hits: { meets, meetsWall, struck },
    blows,
    pains,
    sliding,
  });
  const stride = startStride();
  const { dwells, feels } = playerImpacts(state, { m, own, riding, shotOf, pains });
  const { reads, looks } = playerIntent(state, { sitting, photo, own, bound: () => bound, dwells });
  const wishes = playerWishes(state, { m, photo, own, dogs, nearby, gather: gathered, upright, lowers });
  const performs = playerTricks(state, {
    m,
    photo,
    stunt,
    bounds,
    rest,
    surface: (x, y, z) => surface(x, y, z),
    throws,
  });
  const afflicts = playerAfflictions({ m, riding, rest });
  const { moves, measures } = playerSubsteps(state, {
    sitting,
    footingAt,
    once: (dt, wish, up, most) => once(dt, wish, up, most),
    settle: (dt, room, ride) => settle(dt, room, ride),
  });
  const subject = cameraSubject(state, {
    ways,
    sitting,
    photo,
    own,
    rest,
    laced: () => laced(),
    shotOf,
    dwells: () => dwells(),
    full: run.full,
  });
  const follows = followingCamera(state, {
    m,
    view,
    camera,
    sitting,
    photo,
    nearby,
    sight,
    surface: (x, y, z) => surface(x, y, z),
    leaps: () => leaps(),
    bows,
    own,
    indoors,
  });
  const changesModes = playerModes(state, {
    m,
    view,
    camera,
    sitting,
    photo,
    arriving,
    indoors,
    riding,
    dry,
    asked,
  });
  const senses = (dt: number): void => {
    narrow =
      !photo.left && !state.trip?.rush && state.eye !== null && Boolean(mall()?.lane(me.x, me.y, state.eye + me.lift));
    footing.step(world.get().ride, dt, () => ({
      ice: onIce(me.x, me.y),
      dry: waits(["dry"], uni.uSeason.value.x) === null,
      deck: deckAt(me.x, me.y) !== null,
      paved: () => paved(me.x, me.y),
    }));
  };
  const step = (dt: number): void => {
    changesModes();
    senses(dt);
    stride.dt = dt;
    stride.room = indoors();
    stride.ride = riding();
    reads(stride);
    performs(stride);
    looks(stride);
    wishes(stride);
    afflicts(dt);
    moves(stride);
    feels(stride);
    measures(stride);
    photo.step(dt);
    follows(subject(dt, stride.room, stride.ride), behind.far);
  };
  return {
    walls: () => nearby.walls,
    sit,
    getsOff: sitting.getsOff,
    seated: () => sitting.now !== null,
    aboard: () => (sitting.now && !sitting.now.up ? (sitting.now.seat.on ?? null) : null),
    stands: () => sitting.now?.seat.on?.stands === true,
    onIce: () => me.lift < 1 && !photo.left && onIce(me.x, me.y),
    enter,
    leave,
    put: arriving.put,
    drowned,
    turn: (face: number) => {
      m.face = me.look = state.wrote = face;
      m.vx = m.vy = 0;
    },
    throws,
    thrownOut: (vx: number, vy: number, speed: number): boolean => {
      if (!throws(vx, vy, 0.8)) return false;
      if (speed > HARSH && !drowned(me.x, me.y)) pains("landing", speed);
      return true;
    },
    pushed,
    rams,
    binds: (on: boolean) => {
      bound = on;
      sitting.clear();
      arriving.clear();
      state.trip = null;
    },
    rises: () => {
      if (state.fling) stands(state.fling);
    },
    go,
    visit,
    closer,
    jump,
    crouches,
    bail,
    step,
    indoors,
    pose,
    zoom: photo.adjust,
    trip: () => state.trip,
    rush: () => {
      const r = state.trip?.rush;
      return r
        ? { much: run.full(r), aside: wrap(r.way - me.look), speed: r.speed, ready: r.ready, way: r.ride }
        : null;
    },
    gusts: () =>
      Math.max(
        steady() || photo.left ? 0 : softens(glass.had()),
        state.flying
          ? 0.32 * flyers[world.get().fly].feels * THREE.MathUtils.smoothstep(Math.hypot(m.vx, m.vy), 55, 110)
          : 0,
      ),
    streets: run.known,
    eye: () => state.eye,
    train: () => {
      const on = photo.left ? null : riding(),
        { team } = on ? own(on) : {};
      return dogs.train(team);
    },
    stand: (z: number | null) => {
      state.eye = z;
      state.planted = z === null ? [me.x, me.y] : null;
    },
    speed: () => (jet.now && !jet.run.down && jet.run.craft !== "rotor" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy)),
    drift: (): [number, number] => [state.vx, state.vy],
  };
};
