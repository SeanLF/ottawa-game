import { breaks, dents, wronged } from "../harm/harm.ts";
import { jolted, type Standing, standing } from "../harm/standing";
import { trained } from "../skills";
import * as THREE from "three";
import type { View } from "../games";
import { type Blow, type Body, boxed, boxOf, type Part, struck, type Triple } from "../games/zombies/gun.ts";
import type { noise } from "../games/zombies/noise.ts";
import type { Coach, Town } from "../games/zombies/shooter";
import { sparks } from "../games/zombies/sparks";
import { strikes } from "../games/zombies/strikes";
import { tempo } from "../games/tempo";
import { input } from "../core/controls";
import { me, uni } from "../core/core";
import { pushes } from "../player/arms.ts";
import { crouched } from "../player/crouch.ts";
import { rumble } from "../player/feel";
import { hold } from "../player/hold";
import type { Ride } from "../traffic/traffic";
import { type Blade, type BladeId, couched, dealt, frameAt, heavy, lands, STILL, swept, swung } from "./blades.ts";
import { body } from "./body";
import { shapes, stuff } from "./shapes";

const /** Seconds after the last thrust before a lance goes up again, and how long it takes to lower it. */ RESTS = 1.2,
  LOWERS = 0.35,
  EYES = 0.6,
  EARLY = 0.3,
  SIDEWAYS = 0.9,
  CHEST = 1.15,
  HIPS = -0.42,
  KICK = 0.02,
  KICKS = 0.055,
  /** How near a window has to be to break, and what a blow is to the metal, as metres a second of a crash. */ BREAKS = 0.35,
  DINTS = 3.4,
  /** Below his chest, where a blow at nothing still finds a bin. */ LOWER = 0.55;
const bearing = (x: number, y: number) => ({
  left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
  far: Math.hypot(x - me.x, y - me.y),
});
/** Something he swings. It has the same outside as a gun, so the rack does not mind which one it holds. */
export const club = async <T extends Body>(
  view: View,
  make: Blade & { id: BladeId },
  sounds: ReturnType<typeof noise>,
  hit: (body: T, part: Part, blow: Blow) => void,
  others: () => readonly T[] = () => [],
  town: Town = { ground: () => 0, street: () => null },
  bleeds: (body: T) => boolean = () => false,
) => {
  let thrust = 0,
    /** Like the Musical Ride: upright at a walk, and low from the pace at which its point meets somebody. */ stands = 1;
  const own = await body(view.scene, shapes[make.id](), stuff(), make.hands === 2 ? [1, 1] : [0.45, 1], () =>
      make.low && hold.mount ? { thrust, stands: stands * stands * (3 - 2 * stands) } : null,
    ),
    fly = sparks(view.scene, town.ground),
    { camera } = view,
    way = new THREE.Vector3(),
    spot = new THREE.Vector3();
  await view.warm([...own.all, fly.all]);
  const met = new Map<T, number>();
  let up = false,
    held = false,
    pressed = -9,
    stroke = STILL,
    hits = 0,
    step = 0,
    speed = 0,
    time = 0,
    was = { x: me.x, y: me.y };
  const calm = (): number => 1,
    grab = {
      press: (button: number): void => {
        if (button === 0) pressed = uni.uT.value;
      },
      release: (): void => {},
      calm,
    };
  const raise = (on: boolean): void => {
    if (on === up) return;
    up = on;
    if (on) sounds.draws(make.id);
    if (on) view.breaks?.warms();
    pressed = -9;
    stroke = STILL;
    if (on) input.on("reload", () => false);
    hold.now = on ? own.hold : null;
    if (!on) {
      own.hold.figure.whole.visible = false;
      own.hold.carry(0);
      own.first(camera, false, 0, 0);
    }
    view.seize(on ? grab : null);
  };
  /** The blow lands: on people, else on what stands before him. */
  const strikesNow = (targets: readonly T[], pierced: readonly T[] | null = null): void => {
    const now = pierced ? make : dealt(make, stroke);
    camera.getWorldDirection(way);
    const from: Triple = [me.x, me.y, camera.position.y],
      to: Triple = [way.x, -way.z, way.y],
      all = [...targets, ...others()],
      reaches = now.reaches * trained("swinging", "reach"),
      met =
        pierced ?? swept(me, all, { ...now, reaches, ...(make.low && hold.mount && { wide: make.low.wide * 1.6 }) }),
      exact = struck(from, to, all, reaches + 0.4),
      side = stroke.how === "forehand" ? 1 : -1,
      push = {
        x: Math.cos(me.look) - Math.sin(me.look) * side * SIDEWAYS,
        y: Math.sin(me.look) + Math.cos(me.look) * side * SIDEWAYS,
      },
      long = Math.hypot(push.x, push.y),
      sound = make.sound;
    for (const b of met) {
      const part: Part = exact?.body === b ? exact.part : me.tilt < HIPS ? "leg" : "chest",
        off = (me.y - b.y) * Math.cos(b.face) - (me.x - b.x) * Math.sin(b.face),
        high = part === "head" ? 1.52 : part === "leg" ? 0.5 : CHEST,
        { tone, chips, dust } = bleeds(b) ? strikes.flesh : strikes.cloth,
        at: Triple = [b.x - (b.x - me.x) * 0.15, b.y - (b.y - me.y) * 0.15, b.z + high * b.size];
      fly.over(b.x, b.y);
      fly.chips(at, [push.x / long, push.y / long, 0.4], tone, make.sound === "steel" ? chips : Math.ceil(chips / 3));
      fly.dust(at, [push.x / long, push.y / long, 0.2], tone, dust);
      sounds.strikes(make.id, "body", bearing(b.x, b.y));
      hits += 1;
      hit(b, part, {
        way: { x: push.x / long, y: push.y / long, z: 0.1 },
        high,
        side: Math.abs(off) < 0.2 ? "middle" : off > 0 ? "left" : "right",
        push: now.push * pushes(hold.mount?.speed ?? 0),
        by: make.id,
      });
    }
    if (met.length) {
      if (!pierced) tempo.halt(now.halts);
      rumble("shot", now.shakes, 0.5, 110);
      return;
    }
    const low: Triple = [me.x, me.y, camera.position.y - 0.45],
      flat: Triple = [Math.cos(me.look), Math.sin(me.look), 0],
      car = boxed(
        low,
        flat,
        [
          ...(town.street()?.rides ?? []).filter((r: Ride) => r.fleet !== "bikes"),
          ...standing(),
          ...(town.buses?.() ?? []),
        ]
          .filter((r) => Math.hypot(r.x - me.x, r.y - me.y) < 8)
          .map(boxOf<Ride | Standing | Coach>),
        now.reaches,
      ),
      wall = view.hit(innerWidth / 2, innerHeight / 2),
      far = wall ? Math.hypot(wall.x - me.x, wall.y - me.y) : Infinity;
    const first = car
        ? null
        : (
            [
              [from, to],
              [low, flat],
              [[me.x, me.y, low[2] - LOWER], flat],
            ] as const
          )
            .map(([a, b]) => ({ a, b, thing: view.breaks?.struck(a, b, Math.min(now.reaches, far)) }))
            .find(({ thing }) => thing),
      thing = first?.thing;
    if (!car && !thing && (!wall || far > now.reaches)) return;
    const pane =
      !car && !thing && wall!.kind === "wall" ? view.breaks?.pane([wall!.x, wall!.y, wall!.z], to, now.breaks) : null;
    if (pane === "open") return;
    const at: Triple = car
        ? [low[0] + flat[0] * car.far, low[1] + flat[1] * car.far, low[2]]
        : first && thing
          ? [
              first.a[0] + first.b[0] * thing.far,
              first.a[1] + first.b[1] * thing.far,
              first.a[2] + first.b[2] * thing.far,
            ]
          : [wall!.x, wall!.y, wall!.z],
      back: Triple = [-flat[0], -flat[1], 0.5],
      {
        tone,
        chips,
        dust,
        sparks: glints,
      } = strikes[car ? "metal" : (thing?.stuff ?? pane ?? (wall!.kind === "ground" ? "road" : "stone"))];
    fly.over(at[0], at[1]);
    fly.chips(at, back, tone, chips);
    fly.dust(at, back, tone, dust);
    if (car || thing?.stuff === "metal" || (sound === "steel" && !pane)) fly.glints(at, back, Math.max(6, glints));
    if (!pane) sounds.strikes(make.id, "wall", bearing(at[0], at[1]));
    thing?.strikes(now.breaks);
    if (thing?.stuff === "metal") sounds.clanks(bearing(at[0], at[1]));
    if (car) {
      const own = car.box.car;
      sounds.clanks(bearing(at[0], at[1]));
      if (!breaks(own, at, BREAKS)) dents(own, { x: at[0], y: at[1] }, DINTS, true);
      wronged.push({ car: own, by: "blow" });
      jolted(own, uni.uT.value);
    }
    rumble("wall", now.shakes * 0.8, 0.4, 80);
  };
  return {
    own,
    calm,
    state: () => ({ up, free: true, aim: 0, rounds: null, loads: false, hits }),
    step: (dt: number, on: boolean, targets: readonly T[]): { bang: boolean } => {
      const t = uni.uT.value,
        pad = input.hold("fire") > 0.45,
        far = Math.min(1, Math.hypot(me.x - was.x, me.y - was.y));
      raise(on);
      if (dt) speed += (far / dt - speed) * (1 - Math.exp(-12 * dt));
      step += far * 3.1;
      was = { x: me.x, y: me.y };
      fly.step(dt);
      if (up) {
        if (pad && !held) pressed = t;
        let jumps = false;
        /** On his belly he has no room for it. */
        const flat = crouched().flat;
        if (flat) {
          pressed = -9;
          stroke = STILL;
        }
        if (t - pressed < EARLY) {
          const next = swung(stroke, make, t);
          if (next !== stroke) {
            stroke = next;
            pressed = -9;
            jumps = true;
            sounds.swish(make.id, dealt(make, next).winds, heavy(next));
          }
        }
        if (lands(stroke, dealt(make, stroke), time, t)) strikesNow(targets);
        /** On a ride the other hand stays on the bar or the reins. */
        const tail = make.hands === 1 || hold.mount ? "-one" : "",
          ready = own.table.acts[`ready${tail}`],
          act = own.table.acts[`${stroke.how}${tail}`],
          age = t - stroke.since,
          rests = make.low !== undefined && hold.mount !== null,
          frame = rests ? null : frameAt(stroke, dealt(make, stroke), own.table.meets[stroke.how], act[1], t),
          eyes = !flat && Math.hypot(camera.position.x - me.x, camera.position.z + me.y) < EYES;
        thrust =
          rests && age < make.winds + make.follows
            ? age < make.winds
              ? (age / make.winds) ** 2
              : Math.max(0, 1 - (age - make.winds) / make.follows)
            : 0;
        if (rests)
          stands = Math.max(
            0,
            Math.min(
              1,
              stands +
                ((hold.mount?.speed ?? 0) < (make.low?.from ?? 0) && thrust === 0 && t - pressed > RESTS ? dt : -dt) /
                  LOWERS,
            ),
          );
        if (rests) {
          const pierced = couched(me, hold.mount?.speed ?? 0, [...targets, ...others()], make, met, t);
          if (pierced.length) strikesNow(targets, pierced);
        }
        own.pose(
          frame === null ? ready[0] + ((t * ready[2]) % (ready[1] - 1)) : act[0] + frame,
          dt,
          jumps,
          frame !== null,
        );
        own.first(camera, eyes, step, Math.min(1, speed / 1.6));
        if (frame !== null)
          camera.rotateZ(
            (stroke.how === "forehand" ? 1 : -1) *
              (heavy(stroke) ? KICKS : KICK) *
              Math.sin((Math.PI * frame) / act[1]),
          );
      }
      held = pad;
      time = t;
      return { bang: false };
    },
    stow: (): void => {
      raise(false);
      input.on("reload", () => {});
      own.stow();
      fly.stow();
      spot.set(0, 0, 0);
    },
  };
};
