import * as THREE from "three";
import type { Block } from "../city/block";
import type { Terrain } from "../city/terrain";
import { CELL, me, still, uni } from "../core";
import { input } from "../controls";
import type { Hit } from "../cursor";
import { deckAt } from "../decks";
import type { Inside } from "../inside";
import { beside } from "../landing";
import { around, type Box, clearOf, offBoxes, offPosts } from "../room";

type Gate = NonNullable<ReturnType<Inside["porch"]>>;
interface Trip { x0: number; y0: number; l0: number; x: number; y: number; l1: number; t: number; long: number; arc: number; look0: number; tilt0: number; face: number | null; then: (() => void) | null; z0?: number; z1?: number }
interface More { lift?: number; face?: number; then?: () => void }
interface Ways { blocks: Map<string, Block>; land: Terrain; camera: THREE.PerspectiveCamera; mall: () => Inside | null; rides: () => Iterable<Box> }
const PULL = 14, LEAP = Math.sqrt(2 * PULL * 1.2), EYES = 1.7, HIGH = 260, STUCK = 0.6, STAND = 0.3, STROLL = 3.4;
export type Player = ReturnType<typeof player>;
export const player = ({ blocks, land, camera, mall, rides }: Ways) => {
  const { at: blockAt, height, solid, roof, above, posts, clearSpot } = land;
  let trip: Trip | null = null, eye: number | null = null, speed = 0, boost = 0, vx = 0, vy = 0, slide = 0, hop = 0, leap = 0, within = 0;
  const indoors = () => (me.indoors === null || me.indoors === undefined ? null : mall());
  const go = (x: number, y: number, down = true, more: More = {}): void => {
    const d = Math.hypot(x - me.x, y - me.y), end = more.lift ?? (down ? 0 : me.lift), over = d < 900 ? above(me.x, me.y, x, y) : 90, rise = Math.max(d > 90 && me.lift < 40 ? Math.min(70, d * 0.12) : 0, over ? over + 5 - Math.min(me.lift, end) : 0);
    trip = { x0: me.x, y0: me.y, l0: me.lift, x, y, l1: end, t: 0, long: Math.min(2.6, 0.35 + Math.sqrt(d) * 0.075), arc: Math.max(0, rise), look0: me.look, tilt0: me.tilt, face: more.face ?? null, then: more.then ?? null };
  };
  const amble = (x: number, y: number, face: number, then: (() => void) | null = null): void => { trip = { x0: me.x, y0: me.y, l0: me.lift, x, y, l1: 0, t: 0, long: 0.3 + Math.hypot(x - me.x, y - me.y) / STROLL, arc: 0, look0: me.look, tilt0: me.tilt, face, then }; };
  const pass = (inn: Inside, gate: Gate): void => {
    const { out } = gate.door, inward = !indoors(), face = Math.atan2(inward ? -out[1] : out[1], inward ? -out[0] : out[0]), first = inward ? inn.outside(gate, 1.6) : inn.before(gate), last = inward ? inn.inner(gate) : inn.outside(gate, 2.6), on = () => amble(...last, face);
    if (inward) go(...first, true, { face, then: on });
    else amble(...first, face, on);
  };
  const visit = (h: Hit): void => {
    const room = indoors(), wall = h.kind === "wall", inn = mall(), gate = wall && me.lift < 40 ? inn?.porch(h.x, h.y) : null;
    if (inn && gate) { pass(inn, gate); return; }
    if (room) {
      const [x, y] = clearOf([room], h.x + (wall ? h.normal[0] * 1.5 : 0), h.y - (wall ? h.normal[2] * 1.5 : 0), h.z + (wall ? 0 : EYES), 0.5);
      trip = { x0: me.x, y0: me.y, l0: 0, x, y, l1: 0, t: 0, long: Math.min(2.4, 0.35 + Math.hypot(x - me.x, y - me.y) * 0.09), arc: 0, look0: me.look, tilt0: me.tilt, face: wall ? Math.atan2(h.y - y, h.x - x) : null, then: null, z0: eye ?? 0, z1: h.kind === "ground" ? h.z : (eye ?? 0) };
      return;
    }
    if (h.kind === "roof") { go(h.x, h.y, false, { lift: roof(h.x, h.y) + 0.3 }); return; }
    if (h.kind === "ground") { go(...beside(solid, h.x, h.y)); return; }
    const nx = h.normal[0], ny = -h.normal[2];
    let back = 2;
    while (back < 7.5 && !solid(h.x + nx * (back + 1.6), h.y + ny * (back + 1.6))) back += 0.5;
    const [x, y] = beside(solid, h.x + nx * back, h.y + ny * back);
    go(x, y, true, { face: Math.atan2(h.y - y, h.x - x) });
  };
  const enter = (x: number, y: number, level: number): void => {
    const inn = mall();
    if (!inn) return;
    if (!indoors()) { pass(inn, inn.nearest(x, y)); return; }
    visit({ x, y, z: inn.walk.story(level).floor, kind: "ground", normal: [0, 1, 0], far: 0 });
  };
  const leave = (x: number, y: number, down = true): void => { me.indoors = null; go(x, y, down); };
  const stride = (k: number): void => {
    if (indoors()) { slide += k; return; }
    const x = me.x + Math.cos(me.look) * k, y = me.y + Math.sin(me.look) * k;
    if (blockAt(x, y) && (above(me.x, me.y, x, y) <= me.lift || roof(me.x, me.y) > me.lift)) { me.x = x; me.y = y; }
  };
  const jump = () => {
    if (me.lift > 0.5 && Math.abs(me.lift - roof(me.x, me.y) - 0.3) > 0.3) return false;
    if (!hop && !trip) { hop = 0.001; leap = LEAP; }
    return true;
  };
  const ride = (dt: number, going: number): void => {
    if (!trip) return;
    if (going > 0.2) { trip = null; return; }
    trip.t = Math.min(1, trip.t + dt / trip.long);
    const e = trip.t < 0.5 ? 4 * trip.t ** 3 : 1 - (-2 * trip.t + 2) ** 3 / 2;
    me.x = trip.x0 + (trip.x - trip.x0) * e;
    me.y = trip.y0 + (trip.y - trip.y0) * e;
    me.lift = trip.l0 + (trip.l1 - trip.l0) * e + Math.sin(Math.PI * e) * trip.arc;
    if (trip.face !== null) { const left = Math.atan2(Math.sin(trip.face - trip.look0), Math.cos(trip.face - trip.look0)); me.look = trip.look0 + left * e; me.tilt = trip.tilt0 + (0.12 - trip.tilt0) * e; }
    if (trip.t < 1) return;
    const { then } = trip;
    trip = null;
    then?.();
  };
  const bump = (dt: number, room: Inside | null): void => {
    const inn = mall(), lane = trip ? null : inn?.lane(me.x, me.y, (eye ?? 0) + me.lift);
    if (eye === null || (trip && trip.t < 0.97) || (me.indoors != null && !inn)) return;
    if (lane) { [me.x, me.y] = lane.hold(me.x, me.y); within = 0; return; }
    if (room) room.carry(dt, eye);
    [me.x, me.y] = clearOf(room ? [room] : [...around(blocks, CELL, me.x, me.y), inn?.outer], me.x, me.y, eye + EYES + me.lift, room ? 0.42 : 0.7);
    if (room) [me.x, me.y] = offPosts(room.posts(me.x, me.y, eye), me.x, me.y, 0.25);
    else if (me.lift < 3.5) {
      [me.x, me.y] = offPosts(posts(me.x, me.y, 3), me.x, me.y);
      if (me.lift < 1.6) [me.x, me.y] = offBoxes(rides(), me.x, me.y);
    }
    within = !room && me.lift < 3 && !trip && solid(me.x, me.y) && roof(me.x, me.y) > me.lift ? within + dt : 0;
    if (within > STUCK) { within = 0; go(...clearSpot(me.x, me.y)); }
  };
  const floor = (room: Inside | null): number => {
    const lane = trip?.z0 === undefined ? mall()?.lane(me.x, me.y, (eye ?? 0) + me.lift) : null;
    if (lane) return lane.floor(me.x, me.y);
    if (room) return trip?.z0 !== undefined && trip.z1 !== undefined ? trip.z0 + (trip.z1 - trip.z0) * trip.t : room.ground(me.x, me.y, eye ?? room.walk.story(me.indoors ?? 0).floor) ?? eye ?? 0;
    const ground = height(me.x, me.y) ?? eye ?? 70, deck = deckAt(me.x, me.y);
    return deck !== null && (eye === null || eye + me.lift > deck - 2.5) ? Math.max(ground, deck) : ground;
  };
  const step = (dt: number): void => {
    const room = indoors(), { walk: [right, forward], look: [lookX, lookY], up, hurry } = input.read(still), going = Math.min(1, Math.hypot(forward, right));
    let ahead = forward;
    const goal = going * (hurry ? (me.lift > 6 ? (boost > 2.5 ? 110 : 60) : 22) : 5 + Math.min(me.lift, 60) * 0.35);
    boost = hurry && going > 0.8 && me.lift > 6 ? boost + dt : 0;
    speed += (goal - speed) * Math.min(1, dt * (goal > speed ? 1.8 : 4));
    const pace = (speed * dt) / Math.max(going, 0.01), wide = 68 + Math.min(20, speed * 0.17);
    if (Math.abs(camera.fov - wide) > 0.2) { camera.fov = wide; camera.updateProjectionMatrix(); }
    me.look -= lookX * 1.9 * dt;
    me.tilt = THREE.MathUtils.clamp(me.tilt + lookY * 1.3 * dt, -1.45, 1.45);
    if (hop && up > 0) { me.lift += hop; hop = 0; }
    if (hop) { hop = Math.max(0, hop + leap * dt); leap -= PULL * dt; }
    me.lift = room ? 0 : THREE.MathUtils.clamp(me.lift + up * (10 + me.lift * 0.5) * dt, 0, HIGH);
    if (room && slide) { const k = Math.sign(slide) * Math.min(Math.abs(slide), 6 * dt); slide = Math.abs(slide) > 0.01 ? slide - k : 0; ahead += k / Math.max(pace, 0.001); }
    const c = Math.cos(me.look), s = Math.sin(me.look), mx = (c * ahead + s * right) * pace, my = (s * ahead - c * right) * pace, ox = me.x, oy = me.y;
    const perch = !room && !trip && me.lift > 2.5 && Math.abs(me.lift - roof(ox, oy) - STAND) < 0.5, climb = perch ? 0.9 : 0;
    const free = (a: number, b: number) => mall()?.lane(a, b, (eye ?? 0) + me.lift) ? true : room ? room.ground(a, b, eye ?? 0) !== null : !!blockAt(a, b) && (![[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([i, j]) => roof(a + i, b + j) > me.lift + climb) || roof(me.x, me.y) > me.lift);
    if (free(me.x + mx, me.y)) me.x += mx;
    if (free(me.x, me.y + my)) me.y += my;
    if (perch && (me.x !== ox || me.y !== oy)) { const z = roof(me.x, me.y) + STAND; if (Math.abs(z - me.lift) < 1.6) me.lift = z; }
    if (dt) { vx += ((me.x - ox) / dt - vx) * 0.1; vy += ((me.y - oy) / dt - vy) * 0.1; }
    ride(dt, going);
    bump(dt, room);
    if (eye !== null) mall()?.pass(eye + me.lift);
    const ground = floor(indoors());
    eye = eye === null ? ground : eye + (ground - eye) * Math.min(1, dt * 9);
    const top = eye + EYES + me.lift + hop, a = Math.cos(me.look), b = Math.sin(me.look);
    camera.position.set(me.x, top, -me.y);
    camera.lookAt(me.x + a * Math.cos(me.tilt), top + Math.sin(me.tilt), -me.y - b * Math.cos(me.tilt));
    uni.uMe.value.set(me.x, me.y, top);
    camera.updateMatrixWorld();
  };
  return { go, enter, leave, visit, stride, jump, step, indoors, trip: () => trip, eye: () => eye, stand: (z: number) => { eye = z; }, speed: () => speed, drift: (): [number, number] => [vx, vy] };
};
