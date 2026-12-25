import * as THREE from "three";
import { me, sunWay, uni } from "../core";
import { cursor, type Hit } from "../cursor";
import { folk } from "../folk";
import { uLook } from "../look/install";
import { uSeason } from "../season";
import { banks, type Seat } from "../seats/places.ts";
import { layers, world } from "../world";
import { build, type Built } from "./build";
import { december } from "./december";
import { courted } from "./court";
import sizes from "./doors.json";
import { entrances } from "./entrances";
import { glow } from "./glow";
import { full } from "./hours";
import { type Ceiling, ceiling } from "./lamps";
import { type Lane, lanes, outOf, sights, spotOf } from "./lanes";
import { opened, type Plan, type Point, type Room, rules, type Segment } from "./plan";
import { type Opening, portal } from "./portal";
import { seatsOf } from "./guests.ts";
import { type Public, visitors } from "./public";
import { ready, type Work } from "./ready";
import { type City, styleOf } from "./style";
import type { Piece } from "./furnish";
import { dreamed } from "./dreamed";
import places from "./places.json";
import { garden, type Goods, things } from "./things";
import { tillAt } from "./till.ts";
import { walkersNear } from "./walkers";

const BITE = 3, FIRST = 22, SOON = 7, TRICKLE = 45, HOLD = 4, PATIENCE = 600, SETTLE = 900, DENSE = 9, WARM = new THREE.Color(0.72, 0.64, 0.52);
/** Metres to the nearest door beyond which nobody moves or is drawn in the halls: behind its glass they are 30 pixels tall there. */
const STIR = 45;
interface Crowd { level: number; step: (dt: number) => void; rest: () => void; people: { x: number; y: number }[] }
interface Dress { plan: Plan; all: THREE.Group; map: THREE.DataArrayTexture | null; made: Built; goods: Goods | null; standers: Public | null; feast: { all: THREE.Group; posts: { x: number; y: number; r: number }[] } | null; shown: boolean }
type World = (eye: THREE.PerspectiveCamera) => void;
const surroundings = function* (renderer: THREE.WebGLRenderer, scene: THREE.Scene): Work {
  const room = new THREE.Scene(), ball = new THREE.SphereGeometry(5, 24, 16), ink: number[] = [], { position } = ball.attributes, lens = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  for (let k = 0; k < position.count; k += 1) { const y = position.getY(k) / 5, l = y > 0.1 ? 0.75 + 0.9 * Math.max(0, Math.sin(Math.atan2(position.getX(k), position.getZ(k)) * 5)) * y : 0.42 + 0.25 * (1 + y); ink.push(l, l * 0.94, l * 0.85); }
  ball.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  const m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  room.add(m);
  renderer.setRenderTarget(target);
  renderer.compile(room, lens);
  renderer.setRenderTarget(null);
  for (let k = 0; k < 20; k += 1) yield "wait";
  const soft = new THREE.PMREMGenerator(renderer);
  scene.environment = soft.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.45;
  target.dispose();
  yield "frame";
};

export const inside = async (outdoors: THREE.Scene, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) => {
  const plan = courted(opened((await fetch("/indoor", { cache: "no-cache" }).then((r) => r.json())) as Plan)), gates = lanes(plan), sides: Record<number, Segment[]> = {}, scene = new THREE.Scene(), view = portal(renderer), shine = glow(plan), prep = ready(renderer, scene, shine.dress), sight = sights(plan), size = new THREE.Vector2(), scout = new THREE.PerspectiveCamera(100, 1.8, camera.near, camera.far);
  plan.doors.forEach((d, k) => uni.uDoors.value[k]?.set(...spotOf(d, 0, 1.5), d.street, d.half));
  for (const s of plan.stories) sides[s.level] = lanes({ ...plan, doors: plan.doors.filter((d) => d.level === s.level) }).inner;
  const walk = rules(plan, sides), doors = entrances(outdoors, scene, plan, gates), dress = (own: Plan): Dress => ({ plan: own, all: new THREE.Group(), map: null, made: { roll: () => {}, day: () => {} }, goods: null, standers: null, feast: null, shown: false }), sets: Record<City, Dress> = { today: dress(plan), dream: dress(dreamed(plan)) }, pin = cursor(scene, camera, (x, y, near) => walk.ground(x, y, near) ?? near), crowds: Crowd[] = [];
  let begun = false, stirred = false, clock = 0, turn = 0, settling = SETTLE, seen: { o: Opening; box: NonNullable<ReturnType<typeof view.boxOf>> }[] = [];
  const openings = new Map<Lane, Opening>(gates.all.map((l) => [l, { at: spotOf(l.door, 0, sizes.front), out: l.door.out, half: l.door.half, low: l.door.street, high: l.door.street + l.high }]));
  const city = (): City => (me.dream ? "dream" : "today"), now = (): Dress => { const own = sets[city()], other = sets[me.dream ? "today" : "dream"]; return own.shown || !other.shown ? own : other; };
  const renamed = new Map<Room, Room>(plan.stories.flatMap((s, k) => s.rooms.map((r, q) => [r, sets.dream.plan.stories[k].rooms[q]] as const))), room = (x: number, y: number, z: number): Room | null => { const r = walk.room(x, y, z); return r && me.dream ? (renamed.get(r) ?? r) : r; };
  scene.add(sets.today.all, sets.dream.all);
  const within = () => me.indoors !== null && me.indoors !== undefined;
  const settle = function* (all: Promise<unknown>[]): Work { let left = all.length; for (const p of all) p.finally(() => { left -= 1; }); for (let k = 0; k < PATIENCE && left; k += 1) yield "wait"; };
  const list: () => Promise<Piece[]> = () => Promise.all(["index", "winter", "court"].map((f) => fetch(`/models/shop/${f}.json`, { cache: "no-cache" }).then((r) => r.json() as Promise<Piece[]>))).then((all) => { const shop = all.flat(), tree = shop.find((p) => p.id === "tree"); return [...shop.map((p) => (p.id === "planter" && tree ? { ...p, file: tree.file, size: tree.size } : p)), ...(places.kit as unknown as Piece[])]; });
  let stands: Awaited<ReturnType<typeof visitors>> | null = null;
  const all: Promise<unknown>[] = [], came: Crowd[] = [];
  const people = function* (): Work {
    const lamp = new THREE.DirectionalLight(0xfff3e0, 0.55);
    lamp.position.set(0.4, 1, 0.3);
    prep.light(new THREE.HemisphereLight(0xfff6ea, 0xf2ebe1, 1.12));
    prep.light(lamp);
    all.push(visitors(scene).then((v) => { stands = v; }, (e) => { console.warn("nobody stands inside", String(e)); }));
    yield "frame";
    for (const s of plan.stories) {
      all.push(folk(scene, { height: () => s.floor, deck: () => null, posts: (x, y) => now().goods?.posts(x, y, s.floor) ?? [], solid: (x, y) => walk.ground(x, y, s.floor) !== s.floor }, s.ways, DENSE).then((f) => { came.push({ level: s.level, step: f.step, rest: f.rest, people: f.people }); }, (e) => { console.warn("nobody inside", String(e)); }));
      yield "frame";
    }
  };
  const open = function* (which: City, first: boolean): Work {
    const own = sets[which], here = me.indoors ?? plan.doors.reduce((a, b) => (Math.hypot(b.at[0] - me.x, b.at[1] - me.y) < Math.hypot(a.at[0] - me.x, a.at[1] - me.y) ? b : a)).level, mark = (what: string) => { performance.mark(`hall ${which} ${what}`); }, near: Plan = { ...own.plan, stories: [...own.plan.stories].sort((a, b) => Math.abs(a.level - here) - Math.abs(b.level - here)) }, style = styleOf(which), ceilings = new Map<number, Ceiling>(), put = prep.into(own.all), green = style.hall.garden ? yield* garden(own.plan) : null, found: { pieces: Piece[]; goods: Goods | null } = { pieces: [], goods: null }, wait = list().then((l) => { found.pieces = l; }, (e) => { console.warn("empty shops", String(e)); });
    own.all.visible = false;
    mark("start");
    if (first) yield* people();
    yield "frame";
    for (const s of own.plan.stories) { ceilings.set(s.level, ceiling(s, own.plan)); yield "frame"; }
    yield* shine.paint(own.plan, style, ceilings, (map) => { renderer.initTexture(map); own.map = map; });
    mark("light");
    yield* build(near, gates, style, ceilings, own.made, put, green, function* (): Work {
      mark("floor");
      yield* settle([wait]);
      yield* things(found.pieces, near, green, put, (g) => { own.goods = found.goods = g; });
      mark("goods");
      if (first) { yield* settle(all); crowds.push(...came); }
      if (found.goods && stands) yield* stands(near, found.goods.puts, [...(green?.islands.values() ?? [])].flat(), (p) => { own.standers = p; });
      mark("people");
      if (first) yield* prep.warm();
      own.shown = true;
      if (first) document.body.dataset.hall = `${Math.round(performance.now())}`;
      mark("open");
    });
    yield* december(own.plan, ceilings, put, style.hall.garden, (all, at) => { own.feast = { all, posts: at ? [{ x: at[0], y: at[1], r: 1.5 }] : [] }; });
    if (first) yield* prep.warm();
    mark("all");
    document.body.dataset[first ? "hallFull" : "hallBoth"] = `${Math.round(performance.now())}`;
  };
  const begin = () => {
    begun = true;
    document.body.dataset.hallFrom = `${Math.round(performance.now())}`;
    const first = city();
    prep.add(open(first, true), open(first === "today" ? "dream" : "today", false));
  };
  const way = new THREE.Vector3(), day = new THREE.Color();
  const hall: World = (eye) => {
    const snow = { ...uSeason.value }, traced = uLook.value.x, light = renderer.toneMappingExposure, sun = way.copy(sunWay);
    Object.assign(uSeason.value, { x: 0, y: 0, z: 0, w: 0 });
    uLook.value.x = 0;
    sunWay.set(0.1, 1, 0.06);
    renderer.toneMappingExposure = 1;
    renderer.render(scene, eye);
    Object.assign(uSeason.value, snow);
    uLook.value.x = traced;
    sunWay.copy(sun);
    renderer.toneMappingExposure = light;
  };
  prep.add(surroundings(renderer, scene), (function* (): Work { renderer.compile(view.scene, view.lens); yield "frame"; })());
  let seats: { of: Goods | null; all: Seat[] } = { of: null, all: [] };
  banks.set("mall", {
    near: () => { const { goods } = now(); if (!within() || !goods) return []; if (seats.of !== goods) seats = { of: goods, all: seatsOf(goods.puts) }; return seats.all; },
    sat: () => (within() && layers().people ? (now().standers?.here() ?? []).filter((g) => g.act === "sit") : []),
  });
  if (within()) begin();
  return {
    scene, get plan() { return sets[city()].plan; }, walk, pin, outer: { edges: gates.outer }, edges: walk.edges,
    lane: gates.lane,
    pass: (z: number) => { const now = gates.within(me.x, me.y, z); if (now !== undefined && now !== (me.indoors ?? null)) me.indoors = now; },
    porch: gates.porch,
    ready: (): boolean => now().shown,
    close: (x: number, y: number): boolean => plan.doors.some((d) => Math.hypot(d.at[0] - x, d.at[1] - y) < sizes.eyes),
    nearest: (x: number, y: number): Lane => gates.all.reduce((a, b) => (Math.hypot(b.door.at[0] - x, b.door.at[1] - y) < Math.hypot(a.door.at[0] - x, a.door.at[1] - y) ? b : a)),
    inner: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 2.4)],
    before: (l: Lane): Point => [...spotOf(l.door, 0, -l.door.run - 0.9)],
    outside: (l: Lane, far: number): Point => [...spotOf(l.door, 0, sizes.front + far)],
    ground: walk.ground,
    posts: (x: number, y: number, z: number) => { const { goods, standers, feast } = now(), stuff = goods?.posts(x, y, z) ?? [], folk = layers().people ? walkersNear(crowds, walk.near(z).level, x, y, [...(standers?.posts(x, y, z) ?? [])]) : [], tree = feast?.all.visible && z < plan.stories[0].floor + 1 ? feast.posts : []; return folk.length || tree.length ? [...stuff, ...folk, ...tree] : stuff; },
    /** The shop at whose till he stands, when somebody is behind it. */
    till: (z: number): Room | null => { const { goods, standers } = now(), who = within() && goods && standers && layers().people && tillAt(goods.puts, standers.here(), { x: me.x, y: me.y, z, look: me.look }); return who ? room(who.x, who.y, who.z) : null; },
    /** Everybody who is in the halls now, for the checks. */
    seen: (): [x: number, y: number, z: number][] => [...(now().standers?.here() ?? []).map((g): [number, number, number] => [g.x, g.y, g.z]), ...crowds.flatMap((c) => c.people.map((q): [number, number, number] => [q.x, q.y, plan.stories.find((s) => s.level === c.level)?.floor ?? 0]))],
    hit: (px: number, py: number): Hit | null => {
      const v = new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), o = camera.position, from = [o.x, -o.z, o.y] as [number, number, number], way = [v.x, -v.z, v.y] as [number, number, number], m = walk.meet(from, way), out = gates.through(from, way);
      if (out && (!m || out.t < m.t)) return { x: o.x + v.x * out.t, y: -(o.z + v.z * out.t), z: o.y + v.y * out.t, kind: "wall", normal: [-out.lane.door.out[0], 0, out.lane.door.out[1]], far: out.t };
      return m && { x: o.x + v.x * m.t, y: -(o.z + v.z * m.t), z: m.z, kind: m.kind, normal: m.kind === "ground" ? [0, 1, 0] : [m.normal[0], 0, -m.normal[1]], far: m.t };
    },
    called: (x: number, y: number, z: number) => room(x, y, z)?.name || plan.name,
    label: (z: number) => { const s = walk.near(z), r = room(me.x, me.y, z); return r?.name || `${plan.name}, level ${s.level}`; },
    carry: (dt: number, z: number) => { const r = walk.ramp(me.x, me.y, z); if (!r || Math.abs(r.side) < 0.1) return; const way = r.side > 0 ? 0.5 : -0.5; me.x += r.ux * way * dt; me.y += r.uy * way * dt; },
    /** Its doors on the street are there, or not. */
    stands: (yes: boolean): void => { doors.own.visible = yes; },
    /** Finds the doors in view. Says whether the city has to be drawn and kept moving. */
    look: (z: number): boolean => {
      const inn = within();
      seen = [];
      for (const [l, o] of openings) {
        const far = Math.hypot(me.x - l.door.at[0], me.y - l.door.at[1]), out = outOf(l.door, me.x, me.y) - sizes.front;
        if (far > (inn ? sizes.seen : sizes.live) || (inn ? out >= 0 || Math.abs(z - l.door.street) > HOLD || !sight(l, me.x, me.y) : out < 0 || !now().shown)) continue;
        const box = view.boxOf(camera, o);
        if (box) seen.push({ o, box });
      }
      if (inn && seen.length > 1) seen = [seen.reduce((a, b) => (b.box.w * b.box.h > a.box.w * a.box.h ? b : a))];
      if (settling > 0) settling -= 1;
      return !inn || seen.length > 0 || settling > 0;
    },
    draw: (city: World) => {
      const { info } = renderer;
      info.autoReset = false;
      info.reset();
      doors.street.visible = within();
      if (!within()) {
        city(camera);
        if (seen.length) view.draw(camera, seen, WARM, hall, false);
        return;
      }
      turn += 1;
      if (!seen.length && turn % TRICKLE === 0) {
        const { door } = gates.all.reduce((a, b) => (Math.hypot(b.door.at[0] - me.x, b.door.at[1] - me.y) < Math.hypot(a.door.at[0] - me.x, a.door.at[1] - me.y) ? b : a)), z = door.street + 1.7, [x, y] = spotOf(door, 0, 0), [tx, ty] = spotOf(door, 0, 9);
        scout.position.set(x, z, -y);
        scout.lookAt(tx, z, -ty);
        scout.updateMatrixWorld();
        renderer.setViewport(0, 0, 2, 2);
        city(scout);
        renderer.getSize(size);
        renderer.setViewport(0, 0, size.x, size.y);
      }
      if (outdoors.fog) doors.day.color.copy(outdoors.fog.color);
      hall(camera);
      if (seen.length) view.draw(camera, seen, doors.day.color, city, true);
    },
    step: (dt: number, z: number, pace: number, outer: Iterable<{ x: number; y: number }>) => {
      clock += dt;
      const inn = within(), near = Math.min(...plan.doors.map((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y)));
      if (!begun && near < sizes.prepare) begin();
      if (begun || prep.busy()) {
        if (begun && !prep.busy() && Math.floor(clock * 2) !== Math.floor((clock - dt) * 2)) prep.add(prep.warm());
        prep.run(!inn ? BITE : !now().shown ? FIRST : document.body.dataset.hallFull ? BITE : SOON, inn && !now().shown);
      }
      doors.step(dt, [outer, ...crowds.map((c) => c.people)], me.x, me.y, pace);
      if (inn) me.indoors = walk.near(z).level;
      if (!inn && !seen.length) return;
      const own = now(), { made, goods, standers, feast } = own;
      for (const one of Object.values(sets)) one.all.visible = one === own;
      shine.show(own.map);
      made.roll(clock);
      if (feast) feast.all.visible = world.get().month === 12;
      if (outdoors.fog) day.copy(outdoors.fog.color).multiplyScalar(1.5 * (1 - 0.94 * uni.uNight.value));
      shine.day.copy(day);
      made.day(day);
      goods?.step(me.x, me.y, inn ? z : (plan.stories.find((s) => s.level === plan.doors.find((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y) === near)?.level)?.floor ?? z));
      const lively = inn || near < STIR;
      if (!lively) { if (stirred) for (const c of crowds) c.rest(); stirred = false; return; }
      stirred = true;
      if (layers().people) standers?.step(dt, me.x, me.y, z, full(world.get().hour, world.get().month));
      for (const c of crowds) if (Math.abs(c.level - walk.near(z).level) < 2) c.step(dt);
    },
  };
};
export type Inside = Awaited<ReturnType<typeof inside>>;
