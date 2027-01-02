import * as THREE from "three";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world as town } from "../../base/core/world-settings.ts";
import { hails } from "../../place/street/sitting/greetings.ts";
import { warnOf } from "../../place/street/street-life/danger-state.ts";
import { fault } from "../../place/street/street-life/manners.ts";
import { today } from "../events/crowd-days/crowd-areas.ts";
import { alarm } from "./alarm.ts";
import { ahead, brief, car, moving, type Stage } from "./replay-stage.ts";

export type Act = (stage: Stage) => void;
const drive = { vx: 3, vy: 1 };
const bike: Parameters<Stage["near"]>[0] = (r) => r.fleet === "bikes",
  wagon: Parameters<Stage["near"]>[0] = (r) => Boolean(r.team);

const crossers: Act = ({ near, ground }) => {
  const [a, b] = near(moving);
  if (a) ground.walkers = [{ ...ahead(a, 9), kind: 0 }];
  if (b) ground.walkers.push({ ...ahead(b, 12), kind: 99 });
  for (const r of near(bike).slice(0, 3)) ground.walkers.push({ ...ahead(r, 5, 0.5), kind: 99 });
};
const inTheRoad: Act = ({ near, ground, held }) => {
  ground.walkers = [];
  held.chased = near(moving)[0];
  if (held.chased) Object.assign(me, ahead(held.chased, 16));
};
const debris: Act = ({ near, ground, note, t }) => {
  for (const r of near(bike).slice(0, 2)) ground.posts.push({ ...ahead(r, 7), r: 0.3 });
  for (const r of near(moving).slice(0, 2)) ground.loose.push({ ...ahead(r, 11), r: 1.2, stuck: true });
  note("posts", t.posts(me.x, me.y).length);
};
const drivesBeside: Act = ({ near, ground, note, t }) => {
  ground.loose = [];
  const r = near(moving)[0];
  if (!r) return;
  Object.assign(me, ahead(r, 4, -3.2));
  me.look = Math.atan2(r.dy, r.dx);
  ground.his = { face: me.look, front: 2.6, rear: -2.4, wide: 2.1, serves: false, halts: 12 };
  note("hoots", t.hoots(r.x, r.y));
};
const aBusStops: Act = ({ near, ground }) => {
  const r = near(car)[3];
  if (r) ground.buses = [{ ...ahead(r, 14), dx: r.dx, dy: r.dy, front: 6, rear: -6, wide: 2.6, v: 0 }] as never;
};
const sirens: Act = ({ near, held, note, t }) => {
  const r = near(moving)[0];
  if (r) held.sent = t.send("ambulance", ahead(r, 120), [ahead(r, -200)]);
  note("sent", brief(held.sent));
  note("fire", brief(t.send("firetruck", me)));
  note("nobody", t.send("sedan", me));
};
const teleport: Act = ({ near, ground, spot, t }) => {
  Object.assign(me, spot, { look: 2.36 });
  ground.his = null;
  ground.buses = [];
  const [a, b, c] = near(car);
  if (a) t.shove(a, -a.dy * 4, a.dx * 4, 3);
  if (b) t.nudge(b, -b.dx * 0.4, -b.dy * 0.4);
  if (c) t.nudge(c, -c.dy * 0.3, c.dx * 0.3);
};
const asksTheStreet: Act = ({ note, t }) => {
  const dx = Math.cos(me.look),
    dy = Math.sin(me.look);
  note("kerb", t.kerb(me.x, me.y, 30, 2.1));
  note("limit", t.limit(me.x, me.y));
  note(
    "streets",
    t.streets(me.x, me.y, dx, dy).map((o) => [o.right, o.goes, o.sign]),
  );
  note("crossing", [t.crossing(me.x, me.y), t.crossing(me.x + 40, me.y + 17)]);
  const lamps = t.lights.at(me.x, me.y).map((k) => [k, t.lights.green(k, 1, 0), t.lights.red(k, 0, 1)]);
  note("lights", lamps);
  note("ready", ["sedan", "plough", "cart", "nothing"].map(t.ready));
  note("make", t.make("sedan")?.front);
  note("yields", t.yields({ x: me.x, y: me.y, dx, dy, all: true }));
};
const patrols: Act = ({ near, note, t }) => {
  const r = near(car)[0];
  if (r) note("patrol", brief(t.patrol(r, 500)));
  t.dims([me]);
  const first = near(car)[0];
  if (first) note("who", [t.who(first), t.named(first), t.named({})]);
};
const takesACar: Act = ({ near, held, note, t }) => {
  const r = near(moving)[1];
  if (r) held.taken = t.take(r);
  const { taken } = held;
  note("taken", taken);
  if (taken)
    held.mine = t.enters(taken.model, taken.paint, {
      x: taken.x,
      y: taken.y,
      m: { ...drive, face: taken.face } as never,
    });
  note("entered", brief(held.mine));
};
const drivesOff: Act = ({ held, note, t }) => {
  for (let off = -40; !held.mine && off <= 40; off += 4)
    held.mine = t.enters("suv", "#1f3c66", { x: me.x + off, y: me.y + off / 3, m: { ...drive, face: 0.3 } as never });
  note("entered", brief(held.mine));
  if (held.mine) t.nudge(held.mine, 0.5, 0.2);
  for (const key of ["garbage-truck", "tow-truck", "dump-truck", "timber-truck", "farm-tractor"] as const)
    note(key, brief(t.workTruck(key)));
};
const parks: Act = ({ held, note, t }) => {
  t.dims([]);
  if (held.mine) t.clears(held.mine);
  const at = { x: me.x + 6, y: me.y + 4, z: 0, face: 1 };
  held.spare = t.park({ model: "sedan", paint: "#8e1f22", ...at });
  note("park", held.spare && [held.spare.kind, held.spare.draw]);
  note("gone", t.park({ model: "nothing", paint: "#000000", ...at }));
  if (held.spare?.car) note("named", [t.named(held.spare.car), t.stands().length]);
};
const tows: Act = ({ held, note, t }) => {
  if (held.spare) t.moves(held.spare, me.x + 9, me.y + 5, 2);
  if (held.spare) held.lifted = t.lifts(held.spare);
  held.lifted?.at(new THREE.Matrix4().makeTranslation(me.x, 3, -me.y));
  note("posts", t.posts(me.x + 9, me.y + 5));
};
const setsDown: Act = ({ held, t }) => {
  held.lifted?.down({ x: me.x + 7, y: me.y - 3, z: 0, face: 0.4 });
  const box = held.spare?.car && t.slides(held.spare.car);
  if (!box) return;
  box.begins();
  box.moves(box.x + 1, box.y + 1, box.face + 0.2, 1, 1);
  box.rests();
};
const drownsTheParked: Act = ({ held, t }) => {
  const box = held.spare?.car && t.slides(held.spare.car);
  if (box) {
    box.sinks([box.x, -1, -box.y], [0, 0, 0.1, 0.99]);
    box.drowns();
  }
  if (held.spare) t.unpark(held.spare);
};
const crashes: Act = (stage) => {
  const { near, held, t } = stage;
  drownsTheParked(stage);
  [held.rammed, held.sunk] = near((r) => car(r) && !r.crew);
  for (const r of [held.rammed, held.sunk]) {
    const slide = r && t.slides(r);
    if (!slide) continue;
    slide.begins();
    slide.moves(slide.x + slide.vx * 0.2, slide.y + slide.vy * 0.2, slide.face + 0.25, slide.vx, slide.vy);
    slide.rests();
  }
  if (held.rammed?.halt) held.rammed.halt.until = 0;
  const wet = held.sunk && t.slides(held.sunk);
  wet?.sinks([wet.x, -1.5, -wet.y], [0.05, 0, 0.1, 0.99]);
};
const stalls: Act = ({ near, ground }) => {
  ground.buses = near(moving)
    .slice(0, 8)
    .map((r) => ({ ...ahead(r, 22), dx: r.dx, dy: r.dy, front: 5, rear: -5, wide: 2.5, v: 0 })) as never;
};
const sinks: Act = ({ held, ground, t }) => {
  const slide = held.sunk && t.slides(held.sunk);
  slide?.drowns();
  if (held.rammed?.turn) ground.walls = [ahead(held.rammed, -4)];
};
const shot: Act = ({ near, held, ground, game, t }) => {
  ground.walls = [];
  if (held.rammed?.turn) ground.walkers = [ahead(held.rammed, -3), ahead(held.rammed, 3)];
  if (held.sent) t.released(held.sent);
  const r = near(moving)[0];
  if (!r) return;
  game(true);
  alarm.raise({ kind: "shot", ...ahead(r, 18), by: "player", t: uni.uT.value });
  warnOf([ahead(r, 10)]);
};
const blast: Act = ({ near, ground }) => {
  ground.walkers = [];
  const r = near(car)[2];
  if (r) alarm.raise({ kind: "blast", ...ahead(r, -15), by: "other", t: uni.uT.value });
};
const screams: Act = ({ near, note, t }) => {
  for (const r of near(car).slice(0, 4)) alarm.raise({ kind: "scream", ...ahead(r, 8), by: "other", t: uni.uT.value });
  const others = near((r) => r.fleet !== "cars").slice(0, 2);
  note(
    "slides",
    others.map((r) => t.slides(r)?.model ?? null),
  );
};
const calm: Act = ({ game }) => {
  game(false);
  warnOf([]);
};
const clears: Act = ({ ground }) => {
  ground.buses = [];
};
const feast: Act = () => {
  today.month = 7;
  today.day = 1;
};
const aloft: Act = () => {
  today.month = 0;
  me.lift = 200;
};
const lands: Act = ({ spot }) => {
  me.lift = 0;
  Object.assign(me, { x: spot.x + 150, y: spot.y - 90 });
};
const dreams: Act = () => {
  me.dream = 1;
};
const wakes: Act = ({ spot }) => {
  me.dream = 0;
  Object.assign(me, spot);
};
const dreamers: Act = ({ near }) => {
  let own = 0;
  while (fault(own) !== "dreams") own += 1;
  for (const r of near(car)) r.own = own;
};
const hailsAWagon: Act = ({ near, held }) => {
  held.wagon = near(wagon)[0];
  if (!held.wagon) return;
  Object.assign(me, ahead(held.wagon, 18, 4));
  me.look = Math.atan2(held.wagon.y - me.y, held.wagon.x - me.x);
  hails.him = { x: me.x, y: me.y, z: held.wagon.z, look: me.look } as never;
};
const takesAWagon: Act = ({ near, held, spot, note, t }) => {
  hails.him = null;
  Object.assign(me, spot);
  held.wagon = near(wagon)[0];
  if (held.wagon) held.taken = t.take(held.wagon);
  note("taken", held.taken && [held.taken.model, held.taken.people]);
};
const returnsIt: Act = ({ held, note, t }) => {
  if (held.wagon) note("returns", t.returns(held.wagon, { ...ahead(held.wagon, 2), face: 0.6 }));
};
const unhitches: Act = ({ near, note, t }) => {
  const r = near((o) => Boolean(o.team) && !o.left)[0];
  if (r) note("unhitch", Boolean(t.unhitch(r, 1.2)));
};
const falls: Act = ({ near }) => {
  const team = near(wagon)[0]?.team;
  if (team) team.gone = true;
};

export const STREET: Record<number, Act> = {
  3: crossers,
  5: inTheRoad,
  7: debris,
  9: drivesBeside,
  11: aBusStops,
  12: sirens,
  13: (stage) => {
    teleport(stage);
    asksTheStreet(stage);
  },
  14: patrols,
  15: takesACar,
  16: drivesOff,
  17: parks,
  18: tows,
  19: setsDown,
  20: crashes,
  21: stalls,
  23: sinks,
  25: shot,
  28: blast,
  31: screams,
  34: calm,
  35: clears,
  36: feast,
  38: aloft,
  39: lands,
  40: dreams,
  42: wakes,
  44: dreamers,
  66: () => town.set({ style: "old" }),
  70: () => town.set({ style: "today" }),
};
export const WAGONS: Record<number, Act> = { 8: hailsAWagon, 14: takesAWagon, 18: returnsIt, 22: unhitches, 30: falls };
export const always = ({ near, held, t }: Stage, second: number): void => {
  if (second % 2 && second > 14 && second < 34)
    for (const r of near(moving)) t.yields({ ...ahead(r, -10), dx: r.dx, dy: r.dy }, second % 3 ? 0 : 4);
  if (held.chased && second > 5 && second < 9) Object.assign(me, ahead(held.chased, 7, 0.2));
};
