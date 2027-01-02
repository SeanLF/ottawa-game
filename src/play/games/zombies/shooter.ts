import * as THREE from "three";
import { input } from "../../../base/core/controls.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { sighted, strays } from "../../../interface/hud/crosshair.ts";
import { breaks, type Harm, wronged } from "../../../life/damage/dents-and-panes.ts";
import { jolted, standing, stands } from "../../../life/damage/parked-damage.ts";
import type { Ride } from "../../../life/traffic/ride.ts";
import type { Traffic } from "../../../life/traffic/traffic.ts";
import { skies } from "../../../place/nature/sky/live-sky.ts";
import { outOfReach, shaken } from "../../player/arms.ts";
import { rumble } from "../../player/haptics.ts";
import { hold } from "../../player/held-item.ts";
import { trained } from "../../skills/index.ts";
import type { View } from "..";
import { type Mover, splats } from "../paintball/paint-splats.ts";
import { firstMet } from "../shared/first-hit.ts";
import type { Hull } from "../shared/vehicle-list.ts";
import { tempo } from "../slow-motion.ts";
import { blooms, PETALS } from "./flower-burst.ts";
import { echoes } from "./gun-sounds.ts";
import { bloomed, dragged, nearest, pulled, spread, strayed } from "./gun-spread.ts";
import {
  type Blow,
  type Body,
  boxed,
  boxOf,
  broken,
  fire,
  given,
  HANDS,
  handsAt,
  helped,
  loaded,
  type Part,
  pushed,
  REST,
  reload,
  settle,
  sprung,
  stepped,
  type Triple,
} from "./gun-state.ts";
import type { GunId, Piece } from "./guns.ts";
import { type Stuff, strikes } from "./impact-effects.ts";
import { sparks } from "./impact-particles.ts";
import { type Bearer, marks } from "./laser-dots.ts";
import type { noise } from "./melee-sounds.ts";
import { glare } from "./muzzle-glare.ts";
import { weapon } from "./weapon-models.ts";

export interface Coach {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  tall: number;
  model: string;
  harm?: Harm;
}
export interface Town {
  ground: (x: number, y: number) => number;
  street: () => Traffic | null;
  buses?: () => readonly Coach[];
  vehicles?: () => readonly Hull[];
}
const EASE = 20,
  OVER = 0.018,
  CONE = 0.11,
  RUNS = 5.8,
  LOWERS = 11,
  CALM = 0.5,
  UP = 1.7,
  ASIDE = 1.1,
  HARD = 50,
  PUNCH = 0.03,
  ROLL = 0.012,
  ENDS = 0.2,
  LATE = 0.14,
  EYES = 0.6,
  STOP = 0.05,
  RAD = Math.PI / 180,
  NEAR = 4,
  AIR = 70,
  INSIDE = 3,
  WISPS = 0.5,
  WISP = 0.07,
  WHITE = 0.35,
  SEEDS: Triple = [0.36, 0.24, 0.13],
  STONE: Triple = [0.5, 0.51, 0.5],
  PAINT: Triple = [0.1, 0.45, 0.78],
  PAINTED = 0x1677d2,
  SPLAT = 0.6;
const bearing = (x: number, y: number) => ({
  left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
  far: Math.hypot(x - me.x, y - me.y),
});
const STAIN = 0.45;
const carried = (body: Body, until: number): Mover & { gone: () => boolean } => ({
  get x() {
    return body.x;
  },
  get y() {
    return body.y;
  },
  get z() {
    return body.z;
  },
  get dx() {
    return Math.cos(body.face);
  },
  get dy() {
    return Math.sin(body.face);
  },
  gone: () => uni.uT.value > until,
});
export const shooter = async <T extends Body>(
  view: View,
  make: Piece & { id: GunId },
  sounds: ReturnType<typeof noise>,
  hit: (body: T, part: Part, blow: Blow) => void,
  others: () => readonly T[] = () => [],
  past: (from: Triple, way: Triple, reach: number, soft: boolean) => void = () => {},
  town: Town = { ground: () => 0, street: () => null },
  bleeds: (body: T) => boolean = () => false,
  spare?: number,
) => {
  const own = await weapon(view.scene, make.id),
    fly = sparks(view.scene, town.ground),
    light = glare(view.scene),
    scars = marks(view.scene),
    wet = make.soft === "paint" ? splats(view.scene, [PAINTED]) : null,
    garden = make.soft === "seeds" ? blooms(view.scene) : null,
    way = new THREE.Vector3(),
    spot = new THREE.Vector3(),
    out = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    place = new THREE.Matrix4(),
    { camera } = view;
  ray.layers.enableAll();
  sounds.fetch(make.sound);
  let gun = loaded(make, spare === undefined || make.endless ? undefined : spare * make.rounds),
    eyes = false,
    down = false,
    up = false,
    aims = false,
    aim = 0,
    pulls = -9,
    held = false,
    shook = 0,
    gave = 0,
    step = 0,
    rise = REST,
    side = REST,
    kick = REST,
    twist = REST,
    shots = 0,
    load = 0,
    wisp = 0,
    bloom = 0,
    speed = 0,
    low = 0,
    free = true,
    near: ReturnType<typeof nearest> = null,
    was = { x: me.x, y: me.y };
  const works = make.slides ?? make.turns,
    strong = make.breaks / make.pellets,
    calm = (): number => 1 - CALM * aim;
  const grab = {
    press: (button: number): void => {
      if (button === 0) {
        pulls = uni.uT.value;
        down = true;
      }
      if (button === 2) aims = true;
    },
    release: (button: number): void => {
      if (button === 0) down = false;
      if (button === 2) aims = false;
    },
    calm,
  };
  own.hold.calm = () => calm() * dragged(near?.near ?? 0);
  const loads = (): boolean => {
    if (!up || gun.filled !== null || gun.rounds >= make.rounds) return false;
    gun = reload(gun, make, uni.uT.value);
    load = 0;
    return true;
  };
  const raise = (on: boolean): void => {
    if (on === up) return;
    up = on;
    aims = down = false;
    pulls = -9;
    if (on) input.on("reload", loads);
    if (on) view.breaks?.warms();
    if (on) hold.now = own.hold;
    view.seize(on ? grab : null);
  };
  const gone = (): void => {
    if (hold.now === own.hold) hold.now = null;
    own.glow(camera, 1);
    own.hold.figure.whole.visible = false;
    own.hold.carry(0);
    own.first(camera, false, { aim, kick: 0, since: 9, step, go: 0 });
    aim = 0;
  };
  const loose = (): number =>
    spread({ aim, speed: hold.mount ? 0 : speed, bloom, shakes: shaken(hold.mount?.speed ?? 0) }) /
    trained("aiming", "steady");
  const plain = (v: THREE.Vector3): Triple => [v.x, -v.z, v.y];
  const onCar = (from: Triple, to: Triple, car: Hull, reach: number): { far: number; normal: Triple } | null => {
    const own = car as { yard?: Ride["yard"]; draw?: number },
      drawn = own.yard?.cars;
    if (!drawn || own.draw === undefined) return null;
    ray.set(spot.set(from[0], from[2], -from[1]), out.set(to[0], to[2], -to[1]));
    ray.far = reach;
    const met = ray.intersectObject(drawn, false).find((m) => m.batchId === own.draw);
    if (!met?.face) return null;
    drawn.getMatrixAt(own.draw, place);
    out.copy(met.face.normal).transformDirection(place);
    if (out.dot(ray.ray.direction) > 0) out.negate();
    return { far: met.distance, normal: plain(out) };
  };
  const lands = (stuff: Stuff, at: Triple, to: Triple, normal: Triple, on: Bearer | null, first = true): void => {
    const { tone, chips, dust, sparks: glints, mark, shade } = strikes[stuff],
      bounce = to.map((v, k) => v - 2 * normal[k] * (to[0] * normal[0] + to[1] * normal[1] + to[2] * normal[2])),
      off = normal.map((v, k) => v * 0.7 + bounce[k] * 0.45) as [number, number, number],
      from = at.map((v, k) => v + normal[k] * 0.03) as [number, number, number];
    if (make.soft === "air") return;
    fly.over(at[0], at[1]);
    if (garden) {
      fly.chips(from, off, SEEDS, 2);
      garden.lands(at, normal, uni.uT.value);
      return;
    }
    if (wet) {
      wet.lands(at[0], at[1], at[2], [normal[0], normal[2], -normal[1]], 0, SPLAT, on ?? undefined);
      fly.dust(at, normal, PAINT, first ? 2 : 1, 0.5);
      if (first) sounds.lands(stuff, bearing(at[0], at[1]));
      return;
    }
    const less = (first ? 1 : 0.3) * (make.soft ? 0.4 : 1);
    fly.chips(from, off, tone, Math.round(chips * less));
    fly.dust(from, normal, tone, Math.round(dust * less));
    if (!make.soft) fly.glints(from, off, Math.round(glints * less));
    if (!make.soft) scars.put(at, normal, mark * (0.8 + Math.random() * 0.5), shade, on);
    if (first) sounds.lands(stuff, bearing(at[0], at[1]));
  };
  const flies = (
    from: Triple,
    to: Triple,
    wall: ReturnType<View["hit"]>,
    solid: number,
    bodies: readonly T[],
    boxes: ReturnType<typeof boxOf<Hull>>[],
    blows: Map<T, { part: Part; blow: Blow }>,
    first: boolean,
    foes: readonly T[],
    been: readonly T[] = [],
  ): Triple => {
    const at = (far: number): Triple => [from[0] + to[0] * far, from[1] + to[1] * far, from[2] + to[2] * far],
      found = firstMet({
        from,
        way: to,
        reach: Math.min(make.reaches, solid),
        bodies: been.length ? foes.filter((b) => !been.includes(b)) : bodies,
        cars: boxes,
        car: (box, reach) => {
          const car = box.car;
          if ("yard" in car) return onCar(from, to, car, reach);
          const hit = boxed(from, to, [box], reach);
          return hit ? { far: hit.far, normal: hit.normal } : null;
        },
        thing: (reach) =>
          strong ? (view.breaks?.struck(from, to, Math.min(make.reaches, solid + 0.3, reach)) ?? null) : null,
        wall: (reach) => {
          if (!wall || wall.far > make.reaches * 2) return null;
          const normal: Triple = [wall.normal[0], -wall.normal[2], wall.normal[1]],
            steep = to[0] * normal[0] + to[1] * normal[1] + to[2] * normal[2],
            plane =
              ((wall.x - from[0]) * normal[0] + (wall.y - from[1]) * normal[1] + (wall.z - from[2]) * normal[2]) /
              steep,
            ends = steep < -0.02 && plane > 0 && plane < solid * 1.5 ? at(plane) : ([wall.x, wall.y, wall.z] as const),
            far = Math.hypot(ends[0] - from[0], ends[1] - from[1], ends[2] - from[2]);
          return far <= reach ? { far, normal, plane, ends, kind: wall.kind } : null;
        },
      });
    if (!make.soft || make.soft === "paint") {
      const met = found?.of === "body" ? found.body : null;
      past(from, to, met?.far ?? found?.far ?? Math.min(make.reaches, solid), make.soft !== undefined);
    }
    if (found?.of === "body") {
      const met = found.body;
      const paint = make.soft === "paint",
        { tone, chips, dust } = garden ? PETALS : !make.soft && bleeds(met.body) ? strikes.flesh : strikes.cloth,
        ends = at(met.far),
        had = blows.get(met.body),
        push = (had?.blow.push ?? 0) + make.blow * 0.5 ** been.length;
      if (make.soft !== "air") {
        fly.over(ends[0], ends[1]);
        fly.dust(ends, [-to[0], -to[1], 0.25 - to[2]], paint ? PAINT : tone, had ? 1 : paint ? 2 : dust);
        if (!had && !paint) fly.chips(ends, [-to[0], -to[1], 0.4 - to[2]], tone, chips);
      }
      wet?.lands(...ends, [-to[0], -to[2], to[1]], 0, SPLAT * 0.7, carried(met.body, uni.uT.value + STAIN));
      if (!had) garden?.rings(met.body, uni.uT.value);
      blows.set(met.body, {
        part: had?.part === "head" ? "head" : met.part,
        blow: { way: { x: to[0], y: to[1], z: to[2] }, high: met.high, side: met.side, push, soft: make.soft },
      });
      return been.length + 1 < make.through
        ? flies(from, to, wall, solid, bodies, boxes, blows, first, foes, [...been, met.body])
        : ends;
    }
    if (found?.of === "thing") {
      const ends = at(found.far);
      lands(found.thing.stuff, ends, to, found.thing.normal, found.thing.on, first);
      found.thing.strikes(strong);
      return ends;
    }
    if (found?.of === "car") {
      const ends = at(found.far);
      lands("metal", ends, to, found.met.normal, found.car.car, first);
      if (strong) {
        breaks(found.car.car as unknown as Parameters<typeof breaks>[0], ends);
        wronged.push({ car: found.car.car as unknown as Parameters<typeof wronged.push>[0]["car"], by: "shot" });
        jolted(found.car.car, uni.uT.value);
      }
      return ends;
    }
    if (found?.of !== "wall") return at(AIR);
    const { ends, normal, plane, kind } = found.wall,
      pane = strong && kind === "wall" ? view.breaks?.pane(ends, to, strong) : null;
    if (pane === "open") return at(plane + INSIDE);
    lands(
      pane ?? (kind !== "ground" ? "stone" : skies().snow > WHITE ? "snow" : "road"),
      ends,
      to,
      normal,
      null,
      first,
    );
    return ends;
  };
  const bang = (targets: readonly T[]): void => {
    camera.getWorldDirection(way);
    const back = Math.hypot(camera.position.x - me.x, camera.position.z + me.y),
      from: Triple = [
        camera.position.x + way.x * back,
        -(camera.position.z + way.z * back),
        camera.position.y + way.y * back,
      ],
      wall = view.hit(innerWidth / 2, innerHeight / 2),
      solid = wall ? wall.far - back : Infinity;
    const aimed = helped(
        from,
        [way.x, -way.z, way.y],
        targets,
        (make.helps * (input.device() === "mouse" ? 1 : 2.6) * Math.PI) / 180,
        Math.min(make.reaches, solid + 0.3),
      ),
      wide = loose(),
      bodies = [...targets, ...others()],
      boxes = (
        town.vehicles?.() ?? [
          ...(town.street()?.rides ?? []).filter((r) => r.fleet !== "bikes"),
          ...standing(),
          ...(town.buses?.() ?? []),
        ]
      )
        .filter((r) => ("fleet" in r ? r.fleet : "") !== "bikes" && Math.hypot(r.x - me.x, r.y - me.y) < make.reaches)
        .map(boxOf<Hull>),
      blows = new Map<T, { part: Part; blow: Blow }>(),
      middle = strayed(aimed, wide, Math.random);
    let ends: Triple = from;
    for (let k = 0; k < make.pellets; k += 1) {
      const one = flies(
        from,
        k ? strayed(middle, make.wide * RAD, Math.random) : middle,
        wall,
        solid,
        k && make.wild ? targets : bodies,
        boxes,
        blows,
        !k,
        targets,
      );
      if (!k) ends = one;
    }
    for (const [body, { part, blow }] of blows) {
      shots += 1;
      if (!garden && make.soft !== "air") sounds.meets(part, bearing(body.x, body.y));
      hit(body, part, blow);
    }
    if (blows.size) tempo.halt(STOP * Math.min(1.6, make.kick));
    const tip = plain(own.muzzle(spot)),
      line = ends.map((v, k) => v - tip[k]) as [number, number, number],
      far = Math.hypot(...line);
    if (make.soft === "air") return;
    if (make.soft) {
      if (garden) {
        fly.throws(tip, line, SEEDS, 26, 15);
        fly.throws(tip, line, PETALS.tone, 10, 12);
      } else if (make.soft === "paint") fly.dust(tip, line, PAINT, 1, 0.4);
      else fly.throws(tip, line, STONE, 1, 34);
      return;
    }
    if (far > NEAR) fly.trace(tip, line, far);
    fly.smoke(tip, middle, Math.round(3 + 2 * make.kick));
    light.at(own.muzzle(spot), make.flash);
    if (!make.shells) return;
    own.port(spot, out);
    fly.shell(plain(spot), plain(out));
    sounds.tink();
  };
  return {
    own,
    calm,
    gives: (): void => {
      gun = given(gun, make);
    },
    state: () => ({
      up,
      free,
      aim,
      rounds: make.endless ? null : gun.rounds,
      spare: gun.spare,
      loads: gun.filled !== null,
      hits: shots,
    }),
    step: (dt: number, on: boolean, targets: readonly T[]): { bang: boolean } => {
      const t = uni.uT.value,
        before = gun,
        pad = input.hold("fire") > 0.45,
        far = Math.min(1, Math.hypot(me.x - was.x, me.y - was.y));
      raise(on);
      const mount = hold.mount,
        rides = mount !== null;
      let went = false,
        wants = false;
      if (up) {
        if ((pad && !held) || (make.auto && (pad || down))) pulls = t;
        if (free && t - pulls < LATE && gun.filled === null) own.pulls();
        wants = aims || input.hold("aim") > 0.3;
        const runs = !rides && speed > RUNS && input.hurries() && !wants && t - pulls > LATE && t - gun.shot > 0.35;
        aim += ((wants ? 1 : 0) - aim) * (1 - Math.exp(-EASE * dt));
        low += ((runs ? 1 : 0) - low) * (1 - Math.exp(-LOWERS * dt));
        if (runs) gun = broken(gun);
        gun = settle(gun, make, t);
        const [aside, along] = input.stick("look"),
          [across, ahead] = input.stick("walk"),
          eye: Triple = [camera.position.x, -camera.position.z, camera.position.y];
        near = input.device() === "pad" ? nearest(eye, me.look, me.tilt, targets, CONE, make.reaches / 2) : null;
        if (near) me.look += pulled(near, Math.max(Math.hypot(aside, along), 0.6 * Math.hypot(across, ahead)), dt);
        let off = mount ? outOfReach(mount.ride, me.look, mount.face) : 0;
        if (off && wants) {
          me.look += off * (Math.abs(off) < ENDS ? 1 : 1 - Math.exp(-EASE * dt));
          off = outOfReach(mount?.ride ?? "walk", me.look, mount?.face ?? 0);
        }
        free = Math.abs(off) < 0.01;
        sighted(
          strays(loose() + make.wide * RAD * 0.5, camera.fov, innerHeight),
          make.pellets > 1,
          targets.length > 0 && nearest(eye, me.look, me.tilt, targets, OVER, make.reaches) !== null,
        );
        if (free && t - pulls < LATE && own.ready(eyes)) {
          const next = fire(gun, make, t);
          gun = make.endless && next.bang ? { ...next.gun, rounds: make.rounds, filled: null } : next.gun;
          went = next.bang;
          if (went) {
            const sway = Math.random() - 0.5,
              less = make.kick * (1 - 0.35 * aim);
            pulls = -9;
            rise = pushed(rise, UP * less);
            side = pushed(side, ASIDE * sway * less);
            kick = pushed(kick, HARD * Math.min(1.25, 0.55 + 0.45 * make.kick));
            twist = pushed(twist, HARD * sway * 2 * Math.min(1.3, make.kick));
            if (!make.soft) {
              wisp = WISPS;
              own.flash();
            }
            own.fires(make.kick);
            sounds.shot(make.sound, echoes(view.wall, me.x, me.y, me.look));
            rumble("shot", Math.min(1, 0.6 + 0.25 * make.kick), 0.5, 50 + 40 * make.kick);
            bang(targets);
          } else if (gun.filled !== null && before.rounds < 1) sounds.empty(make.sound);
        }
        const gone = load;
        load = handsAt(gun, make, t);
        if (make.one && make.drum) {
          if ((gun.filled === null) !== (before.filled === null)) sounds.drum();
          else if (gun.rounds > before.rounds) sounds.round();
        } else if (make.one) {
          if (gun.rounds > before.rounds) sounds.load(make.sound, "in");
        } else if (load > gone) for (const is of stepped(gone, load)) sounds.load(make.sound, is);
        if (works?.from && gun.filled === null && t - gun.shot >= works.from && t - dt - gun.shot < works.from) {
          if (make.shells) sounds.load(make.sound, "slide");
          else sounds.empty(make.sound);
        }
      } else aim *= Math.exp(-EASE * dt);
      held = pad;
      const had = own.out();
      own.step(dt, { on, aims: free && (wants || targets.length > 0), loads: Math.max(0, load), speed });
      if (had > 0 && own.out() === 0) gone();
      bloom = bloomed(bloom, dt, went ? 1 : 0);
      if (dt) speed += (far / dt - speed) * (1 - Math.exp(-12 * dt));
      rise = sprung(rise, dt);
      side = sprung(side, dt);
      kick = sprung(kick, dt, HANDS);
      twist = sprung(twist, dt, HANDS);
      me.tilt += rise.at - shook;
      me.look += side.at - gave;
      shook = rise.at;
      gave = side.at;
      step += far * 3.1;
      was = { x: me.x, y: me.y };
      if (own.out() > 0) {
        eyes = Math.hypot(camera.position.x - me.x, camera.position.z + me.y) < EYES;
        own.first(camera, eyes, {
          aim,
          kick: kick.at,
          since: t - gun.shot,
          twist: twist.at,
          low,
          one: rides,
          step,
          go: rides ? 0 : dt ? Math.min(1, far / dt / 1.6) : 0,
        });
        const zoom = 1 - (1 - make.zoom) * aim * aim * (3 - 2 * aim),
          punch = 1 - PUNCH * make.kick * Math.max(0, kick.at);
        if (Math.abs(twist.at) > 0.01) camera.rotateZ(twist.at * ROLL * make.kick);
        if (zoom * punch < 0.9999) {
          camera.fov *= zoom * punch;
          camera.updateProjectionMatrix();
        }
        if (wisp > 0) {
          const n = Math.floor(wisp / WISP);
          wisp -= dt;
          if (Math.floor(wisp / WISP) < n) fly.smoke(plain(own.muzzle(spot)), [0, 0, 1], 1, 0.16);
        }
        own.glow(camera, dt);
      }
      light.step(dt, uni.uNight.value);
      fly.step(dt);
      const left = (car: Mover & { gone?: () => boolean }): boolean =>
        car.gone
          ? car.gone()
          : !town.street()?.rides.includes(car as Ride) && !stands(car) && !town.buses?.().includes(car as Coach);
      scars.step(left);
      wet?.drive((car) => !left(car));
      garden?.step(t);
      return { bang: went && !make.soft };
    },
    out: own.out,
    stow: (): void => {
      raise(false);
      gone();
      input.on("reload", () => {});
      own.stow();
      fly.stow();
      light.stow();
      scars.stow();
      wet?.stow();
      garden?.stow();
    },
  };
};
