import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import type { Body } from "../../base/core/body-collision.ts";
import { wallsNear } from "../../base/core/body-collision.ts";
import { me } from "../../base/core/runtime-globals.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import { climbing } from "../../place/ground/house-steps/index.ts";
import { tight } from "../../place/ground/stairs/spiral-stairs.ts";
import { narrows } from "../../place/nature/water/lock-gates.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { knocked } from "../rides/collision-bounce.ts";
import type { Placement } from "./arrival.ts";
import { againstBoxes } from "./box-contact.ts";
import { over } from "./bridge-levels.ts";
import { atCar, atPost, atWall, type Contact } from "./contact.ts";
import { batter, taken } from "./current-vehicle.ts";
import { brush } from "./foliage-contact.ts";
import { rumble } from "./haptics.ts";
import { hullOf, ON_FOOT } from "./hull.ts";
import type { Vehicle, Wheels } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import type { photography } from "./photo.ts";
import { KNOCKS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { shoved, type Twist } from "./shoved.ts";
import { heldOff, NOSE, noseOff, offStands } from "./wall-clearance.ts";

interface Needs {
  m: Motion;
  ways: Ways;
  riding: () => Vehicle | null;
  own: (ride: Vehicle) => Wheels;
  frame: (climb?: number) => Body;
  upright: () => number;
  photo: ReturnType<typeof photography>;
  nearby: ReturnType<typeof nearbyScene>["current"];
  go: (x: number, y: number, down?: boolean, more?: Placement) => void;
  twist: Twist;
  pains: (kind: "landing" | "crash", much: number) => void;
}

const HARD = 2,
  STUCK = 0.6;

export const playerCollisions = (state: PlayerState, needs: Needs) => {
  const { m, ways, riding, own, frame, upright, photo, nearby, go, twist, pains } = needs;
  const { land, mall, named, yields, clashes, ready } = ways;
  const { solid, roof, height, clearSpot } = land;
  let within = 0;
  const meets = (
    contact: (at: { x: number; y: number; vx: number; vy: number }) => Contact | null,
    ahead = 0,
  ): boolean => {
    if (!riding() || !ready(me.x, me.y)) return false;
    const c = contact({ x: me.x + Math.cos(m.face) * ahead, y: me.y + Math.sin(m.face) * ahead, vx: m.vx, vy: m.vy });
    if (c) state.touches.push(c);
    return c !== null;
  };
  const meetsWall = (): void => {
    const ride = riding(),
      tall = frame(),
      wall = (at: { x: number; y: number; vx: number; vy: number }) =>
        atWall(wallsNear(nearby.walls, at.x, at.y, tall), at);
    if (!ride) return;
    const nose = Math.max(0, own(ride).long - NOSE);
    for (const ahead of [nose, 0, nose + 1]) if (meets(wall, ahead)) return;
  };
  const struck = (nx: number, ny: number): boolean => {
    const ride = riding();
    if (!ride) return false;
    knocked(own(ride).knock, m, nx, ny, own(ride).limit?.down);
    return true;
  };
  const yielding = (x: number, y: number): void => {
    const dx = me.x - x,
      dy = me.y - y,
      far = Math.hypot(dx, dy);
    if (far < 1e-4 || struck(dx / far, dy / far)) return;
    const into = (m.vx * dx + m.vy * dy) / far;
    if (into >= 0) return;
    m.vx -= (dx / far) * into;
    m.vy -= (dy / far) * into;
  };
  const bump = (dt: number, room: Inside | null): void => {
    const inn = mall(),
      ride = riding(),
      x = me.x,
      y = me.y,
      lane =
        state.trip || photo.left
          ? null
          : (inn?.lane(x, y, (state.eye ?? 0) + me.lift) ?? chute.lane(x, y, (state.eye ?? 0) + me.lift));
    if (state.eye === null || (state.trip && (state.trip.rush || state.trip.t < 0.97)) || (me.indoors != null && !inn))
      return;
    if (lane) {
      [me.x, me.y] = lane.hold(x, y);
      within = 0;
      return;
    }
    if (room && !me.lift) room.carry(dt, state.eye);
    const tall = frame(),
      close =
        room || tight(me.x, me.y) || narrows(me.x, me.y) || climbing(me.x, me.y) || inn?.mouth(me.x, me.y) === true;
    if (!inn?.faces(me.x, me.y)) [me.x, me.y] = heldOff(nearby.walls, me, tall, Boolean(close));
    if (ride) [me.x, me.y] = noseOff(nearby.walls, me, tall, m.face, own(ride).long);
    if (me.x !== x || me.y !== y) meetsWall();
    const wx = me.x,
      wy = me.y;
    const was = { vx: m.vx, vy: m.vy };
    if (room)
      [me.x, me.y] = offStands(room, [x, y], me, { floor: state.eye, up: me.lift + state.hop, high: upright() });
    if (!room) {
      const { met, touch } = againstBoxes(me, m, {
        boxes: nearby.boxes,
        hull: () => (ride ? hullOf(own(ride)) : ON_FOOT),
        yields,
      });
      if (me.x !== wx || me.y !== wy) meets((at) => atCar(me.x - wx, me.y - wy, at, met ? named(met) : undefined));
      meets((at) => atPost(nearby.posts, at, me.lift + state.hop));
      yielding(x, y);
      const got =
        met && touch && ride && own(ride).draw === "motor"
          ? clashes?.(met, { ...was, face: m.face, spin: twist.spin }, touch.at, touch.n)
          : null;
      if (got) {
        Object.assign(m, was);
        shoved(m, twist, got);
      }
      const past = brush(nearby.posts, { x: me.x, y: me.y, vx: m.vx, vy: m.vy, face: m.face }, dt);
      const ex = past.vx - m.vx,
        ey = past.vy - m.vy,
        lost = Math.hypot(ex, ey),
        trunk = lost >= HARD && struck(ex / lost, ey / lost);
      if (ride) {
        me.look += past.face - m.face;
        m.face = past.face;
      }
      Object.assign(me, { x: past.x, y: past.y });
      if (!trunk) Object.assign(m, { vx: past.vx, vy: past.vy });
    }
    within =
      !room &&
      me.lift < 3 &&
      !state.trip &&
      !photo.left &&
      !inn?.mouth(me.x, me.y) &&
      solid(me.x, me.y) &&
      roof(me.x, me.y) > over(height(me.x, me.y), deckAt(me.x, me.y), (state.eye ?? 0) + me.lift, me.lift)
        ? within + dt
        : 0;
    if (within > STUCK) {
      within = 0;
      go(...clearSpot(me.x, me.y), true, { seen: true });
    }
  };
  const rams = (keeps: number, into: number, side: number): void => {
    const under = riding(),
      model = under && own(under).engine && (taken.now?.ride === under ? taken.now.model : own(under).model);
    m.vx *= keeps;
    m.vy *= keeps;
    if (into <= 0) return;
    m.jolt = Math.max(m.jolt, Math.min(0.9, into / 12));
    if (model) batter(model, m.face, { cause: "post", into, along: 0, side });
    rumble("post", into / 12, into / 6, 130);
    if (into > KNOCKS) pains("crash", into);
  };

  return { meets, meetsWall, struck, yielding, bump, rams };
};
