import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { happen } from "../../../base/core/game-events.ts";
import type { Stood } from "../../../base/core/outline-collision.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { layers, world } from "../../../base/core/world-settings.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";
import { folk } from "../../../life/people/crowd.ts";
import { crowds as companies } from "../../../life/people/scene-cache.ts";
import { lends, type Seat, SITS } from "../../street/sitting/seat-registry.ts";
import { comes, type Gait, gait, leaving, type Nearing, nearings, share, takes } from "./approach-prediction.ts";
import { heightOf, partsOf, placed, planOf, type Stage } from "./blueprint.ts";
import { filesFor, modelsOf, seating } from "./chair-models.ts";
import { calledIn } from "./coats.ts";
import { countersOf, servedAt } from "./counters.ts";
import { departures } from "./departures.ts";
import { house } from "./door-view.ts";
import { elevator } from "./elevator.ts";
import { inRobe } from "./find-person.ts";
import { type Kit, laidOf, type Stuff, seatsIn, vacant } from "./fittings.ts";
import { forecourt, type Street } from "./forecourt.ts";
import type { Piece } from "./furnish.ts";
import { furnishing } from "./furnishing-loader.ts";
import { byCell, hallStands, spins } from "./furniture-collision.ts";
import { Mason } from "./geometry-builder.ts";
import type { Guest } from "./guests.ts";
import { full } from "./hours.ts";
import { type Put, ready, tries, type Work } from "./incremental-loading.ts";
import type { Inside } from "./index.ts";
import { refusal } from "./knock.ts";
import { paned } from "./panes.ts";
import { panic, type Souls } from "./panic.ts";
import { hung, looked, plateOf } from "./pictures.ts";
import { broughtBy, planted } from "./plants.ts";
import type { Portal } from "./portal.ts";
import { revolving } from "./revolving.ts";
import { signs } from "./signs.ts";
import { MODELS } from "./stalls.ts";
import { dressed } from "./surfaces.ts";
import { surroundings } from "./surroundings.ts";
import { swings } from "./swing.ts";
import { viewsOf } from "./views.ts";
import { type Public, visitors } from "./visitors.ts";
import { walkersNear } from "./walkers.ts";
import { fitted, raise, seams } from "./wall-geometry.ts";

type Folk = Awaited<ReturnType<typeof folk>>;
const HERE = [[0, 0]],
  ROUND = [...HERE, [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]];
const BITE = 3,
  SOON = 4,
  FIRST = 22,
  WORK = 700,
  PATIENCE = 600,
  DENSE = 5,
  BODY = 0.27,
  QUARTER = Math.PI / 2,
  STOREY = 1.5,
  AROUND = 4,
  STIR = 40,
  BRIGHT = 1.7,
  SKY = 1.7,
  SUN = 1.15,
  DIM = 0.86,
  ORDER: Stuff[] = [
    "stone",
    "vault",
    "trim",
    "marble",
    "carpet",
    "wood",
    "metal",
    "cloth",
    "moss",
    "ruby",
    "paint",
    "glow",
    "glass",
    "frost",
  ];
type Standing = Awaited<ReturnType<typeof visitors>>;
interface Crowd {
  level: number;
  folk: Folk;
  people: Folk["people"];
}
export const hall = (
  h: Stage,
  {
    outdoors,
    renderer,
    dropScene,
    camera,
    view,
    holds,
    stand,
    street,
  }: {
    outdoors: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    dropScene: (scene: THREE.Scene) => void;
    camera: THREE.PerspectiveCamera;
    view: Portal;
    holds: () => boolean;
    stand: (floor: number) => void;
    street: Street;
  },
): Inside & {
  begin: (ms?: number) => void;
  drop: () => void;
  idle: () => boolean;
  left: () => boolean;
} => {
  const things = laidOf(h),
    { page, own, turn } = placed(h),
    plan = planOf(h),
    counters = countersOf(h),
    scene = new THREE.Scene(),
    all = new THREE.Group(),
    shell = new THREE.Group(),
    rest = new THREE.Group(),
    high = new THREE.Group(),
    green = new THREE.Group(),
    m = dressed(h.clad, h.look, h.leaves),
    prep = ready(renderer, scene, camera, () => {}),
    inHand = new Set<THREE.Object3D>(),
    brought: { dispose: () => void }[] = [];
  const into = (home: THREE.Object3D): Put =>
    function* (o) {
      inHand.add(o);
      yield* prep.into(home)(o);
      inHand.delete(o);
    };
  const opened = new Set<number>();
  let entered = "",
    whole = false,
    gone = false,
    stirred = false,
    standers: Public | null = null,
    fronts: Public | null = null,
    stands: Standing | null = null,
    front: Standing | null = null;
  const views = viewsOf(h);
  const {
      doors,
      within,
      base,
      peeked,
      open: opens,
    } = house({
      outdoors,
      scene,
      camera,
      plan,
      view,
      holds,
      shown: (level) => opened.has(level),
      whole: () => whole,
      welcome: () => refusal(h) === null,
      leaves: swings(outdoors, scene, { ...h, glass: views.map((v) => v.o) }),
      views,
      over: new Map(h.levels.flatMap((l) => (l.clear === undefined ? [] : [[l.level, l.clear] as const]))),
    }),
    { walk } = base,
    crowds: Crowd[] = [],
    came: Crowd[] = [];
  const foot = (level: number): number => h.street + heightOf(h, level),
    stood = byCell(hallStands(h, things, { page, turn, foot }), AROUND);
  const kept = (x: number, y: number, z: number): Stood[] => stood(x, y).filter((p) => Math.abs(p.z - z) < STOREY);
  const places = seatsIn(things),
    seat = (s: (typeof places)[number]): Seat => {
      const [x, y] = page(s.at);
      return { x, y, z: h.street + heightOf(h, s.level) + SITS, face: turn((s.turn * 180) / Math.PI) };
    },
    seats = places.map(seat);
  const player = (k: number): string | undefined => h.cast[(k * 5 + (k >> 2)) % h.cast.length],
    guests: Guest[] = [
      ...vacant(places, h.people)
        .filter((_, k) => ((k * 37) % 100) / 100 < h.sitting)
        .map((place, k) => ({ s: seat(place), k, robe: inRobe(h.things, place.level, place.at) }))
        .map(
          ({ s, k, robe }): Guest => ({
            x: s.x,
            y: s.y,
            z: s.z - SITS,
            face: s.face,
            act: "sit",
            r: BODY,
            body: player(k),
            robe,
          }),
        ),
      ...h.people.map((p, k): Guest => {
        const [x, y] = page(p.at);
        return {
          x,
          y,
          z: h.street + heightOf(h, p.level) + p.up,
          face: turn(p.turn),
          act: p.act,
          r: BODY,
          always: true,
          body: p.body ?? player(k + 3),
          robe: p.act === "sit" && inRobe(h.things, p.level, p.at),
        };
      }),
    ];
  const wait = function* (all: Promise<unknown>[]): Work {
    let left = all.length;
    for (const p of all)
      void p.finally(() => {
        left -= 1;
      });
    for (let k = 0; k < PATIENCE && left; k += 1) yield "wait";
  };
  const sun = new THREE.DirectionalLight(0xfff1dc, SUN),
    sky = new THREE.HemisphereLight(0xfffaf0, 0xefe5d5, SKY);
  sun.position.set(0.5, 0.9, 0.35);
  const lift = elevator(h, base.edges, m.wood, stand),
    turns = revolving(h, things, m.wood),
    next = departures(h);
  let court: ReturnType<typeof forecourt> = null,
    fore = false;
  all.add(shell, rest);
  scene.add(all, high, green);
  const plants = function* (): Work {
    if (!h.plants.length) return;
    const list: Pick<Piece, "id" | "file">[] = [...MODELS];
    yield* wait([
      Promise.all(
        ["index", "winter"].map((f) => fetch(`/models/shop/${f}.json`).then((r) => r.json() as Promise<Piece[]>)),
      ).then(
        (l) => {
          list.push(...l.flat());
        },
        (e) => {
          console.warn("no plants", String(e));
        },
      ),
    ]);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
      at = new THREE.Matrix4(),
      way = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      spot = new THREE.Vector3(),
      one = new THREE.Vector3();
    for (const id of new Set(h.plants.map((p) => p.piece))) {
      const piece = list.find((p) => p.id === id),
        puts = h.plants.filter((p) => p.piece === id);
      if (!piece) {
        console.warn("no plant", id);
        continue;
      }
      const got: { root: THREE.Group | null } = { root: null };
      yield* wait([
        furnishing(loader, piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`)
          .then((g) => {
            brought.push(...broughtBy(g.scene));
            return planted(id, g.scene);
          })
          .then(
            (root) => {
              got.root = root;
            },
            (e) => {
              console.warn("no plant", id, String(e));
            },
          ),
      ]);
      if (!got.root) continue;
      const meshes: THREE.Object3D[] = [];
      got.root.updateMatrixWorld(true);
      got.root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const many = new THREE.InstancedMesh(o.geometry, o.material, puts.length);
        puts.forEach((p, k) => {
          const [x, y] = page(p.at);
          many.setMatrixAt(
            k,
            at
              .compose(
                spot.set(x, h.street + heightOf(h, p.level), -y),
                way.setFromAxisAngle(up, spins(p, k, turn) + QUARTER),
                one.setScalar(p.size),
              )
              .multiply(o.matrixWorld),
          );
        });
        many.computeBoundingSphere();
        meshes.push(many);
      });
      const group = new THREE.Group();
      group.add(...meshes);
      yield* into(green)(group);
    }
  };
  const kitted = (): Kit => Object.fromEntries(ORDER.map((k) => [k, new Mason()])) as Kit,
    solid = function* (kit: Kit): Generator<"more" | "frame", THREE.Group> {
      const inner = new THREE.Group(),
        [x, y] = page([0, 0]);
      inner.position.set(x, h.street, -y);
      inner.rotation.y = turn(0);
      for (const k of ORDER) {
        if (kit[k].empty) continue;
        inner.add(yield* kit[k].solid(m[k]));
        yield "frame";
      }
      return inner;
    };
  const [first, ...upper] = partsOf(h);
  const built = function* (part: Stage, home: THREE.Group): Work {
    const kit = kitted();
    yield* raise(kit, part);
    yield* into(home)(yield* solid(kit));
  };
  const furnished = function* (part: Stage, home: THREE.Group): Work {
    const kit = kitted(),
      own = things.filter((t) => part.levels.some((l) => l.level === t.level)),
      dark = new THREE.BufferGeometry(),
      low = seams(part, own);
    yield "more";
    const names = signs(part);
    yield "more";
    const models: { now: Parameters<typeof seating>[0] } = { now: {} };
    yield* wait([
      modelsOf(filesFor(h.id, h.style)).then((got) => {
        models.now = got;
      }),
    ]);
    const seats = seating(models.now);
    kit.paint.seats = seats.put;
    yield* fitted(kit, part, own);
    const inner = yield* solid(kit);
    dark.setAttribute("position", new THREE.Float32BufferAttribute(low.at, 3));
    dark.setAttribute("color", new THREE.Float32BufferAttribute(low.ink, 4));
    dark.setIndex(low.index);
    const shade = new THREE.Mesh(
      dark,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
    );
    shade.renderOrder = 1;
    inner.add(
      shade,
      hung(own, (t) => heightOf(h, t.level) + t.up),
    );
    if (names) inner.add(names);
    const sat = seats.meshes();
    if (sat.length) inner.add(...sat);
    if (next && part.levels.some((l) => l.level === h.departures[0].level)) inner.add(next.group);
    yield* into(home)(inner);
  };
  const before = function* (): Work {
    yield* wait([
      visitors(
        outdoors,
        false,
        h.fronts.flatMap((p) => p.coat ?? []),
      ).then(
        (v) => {
          front = v;
        },
        (e) => {
          console.warn("nobody before", h.id, String(e));
        },
      ),
    ]);
    if (front)
      yield* front(
        { ...plan, stories: [] },
        [],
        [],
        (p) => {
          fronts = p;
        },
        h.fronts.map((p): Guest => {
          const [x, y] = page(p.at);
          return {
            x,
            y,
            z: h.street + p.up,
            face: turn(p.turn),
            act: "stand",
            r: BODY,
            always: true,
            body: p.coat && calledIn(p.coat),
          };
        }),
      );
  };
  const open = function* (): Work {
    yield* surroundings(renderer, scene);
    prep.light(sky);
    prep.light(sun);
    dye();
    yield* tries(shell, function* () {
      opened.clear();
      yield* built(first, shell);
      for (const one of [lift, turns]) if (one) yield* into(shell)(one.group);
      yield* prep.shaders();
      if (gone) return;
      for (const l of first.levels) opened.add(l.level);
    });
    const loads: Promise<unknown>[] = [
      visitors(scene).then(
        (v) => {
          stands = v;
        },
        (e) => {
          console.warn("nobody in", h.id, String(e));
        },
      ),
      ...plan.stories
        .filter((s) => s.ways.length)
        .map((s) =>
          folk(
            scene,
            {
              height: () => s.floor,
              deck: () => null,
              posts: (x, y) => kept(x, y, s.floor),
              solid: (x, y) =>
                (h.decks.length ? ROUND : HERE).some(([a, b]) => walk.ground(x + a, y + b, s.floor) !== s.floor),
            },
            s.ways,
            DENSE,
          ).then(
            (f) => {
              f.minds({
                least: 0,
                begin: () => {},
                of: panic.order,
                placed: panic.placed,
                shut: () => panic.shut({ scene }),
              });
              came.push({ level: s.level, folk: f, people: f.people });
            },
            (e) => {
              console.warn("nobody walks in", h.id, String(e));
            },
          ),
        ),
    ];
    yield "frame";
    yield* tries(rest, () => furnished(first, rest));
    yield* tries(high, function* () {
      for (const part of upper) {
        yield* built(part, high);
        yield* furnished(part, high);
        yield* prep.shaders();
        for (const l of part.levels) opened.add(l.level);
      }
    });
    yield* wait(loads);
    crowds.push(...came);
    if (stands)
      yield* stands(
        { ...plan, stories: [] },
        [],
        [],
        (p) => {
          standers = p;
        },
        guests,
      );
    yield* prep.shaders();
    if (gone) return;
    whole = true;
    document.body.dataset[`hall_${h.id}`] = `${Math.round(performance.now())}`;
    yield* tries(green, plants);
  };
  const dye = (): void => {
    const { look } = h;
    sky.color.set(0xfffaf0).lerp(new THREE.Color(0xffdfae), look.warm);
    sun.color.set(0xfff1dc).lerp(new THREE.Color(0xffc985), look.warm);
  };
  const freesSeats = lends(`${h.id} ${h.style}`, {
    near: () => (within() ? seats : []),
    sat: () => (within() && layers().people ? (standers?.here() ?? []).filter((g) => g.act === "sit") : []),
  });
  const around = spare ? tablet.hallAround : undefined,
    coming = gait(),
    goes = leaving(around),
    nearing: Nearing = {
      far: () => Math.min(...plan.doors.map((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y))),
      comes: false,
      stands: false,
    };
  nearings.add(nearing);
  let begun = false,
    away = false,
    asked = 0;
  if (h.fronts.length) prep.add(before());
  const begin = (ms = 0): void => {
    asked = ms;
    if (begun) return;
    begun = nearing.stands = true;
    performance.mark(`hall ${h.id} start`);
    prep.first(open());
  };
  const ages = (dt: number): Gait => {
    const g = coming(dt, me.x, me.y, me.lift, nearing.far());
    away = goes(dt, g) && !within();
    nearing.comes = false;
    return g;
  };
  const day = new THREE.Color(),
    story = (z: number) => walk.near(z),
    named = (x: number, y: number, z: number): string => walk.room(x, y, z)?.name ?? "";
  return {
    ...base,
    plan,
    hall: h.id,
    begin,
    ages,
    stands: (yes) => {
      base.stands(yes);
      fore = yes;
      if (yes) court ??= forecourt(h, outdoors, street);
    },
    gone: () => gone,
    souls: (z): Souls => ({ folk: crowds.find((c) => c.level === story(z).level)?.folk ?? null, standers }),
    lane: (x, y, z) => {
      const l = base.lane(x, y, z);
      return l && turns ? { ...l, hold: (a, b) => turns.leads(l.hold(a, b), z) } : l;
    },
    carry: (dt, z) => {
      base.carry(dt, z);
      turns?.carry(dt, z);
    },
    look: (z) => {
      const out = base.look(z),
        up = base.aloft();
      if (opened.size) {
        all.visible = !up;
        high.visible = up;
      }
      return out;
    },
    posts: (x, y, z) => {
      const near = kept(x, y, z),
        people = layers().people
          ? walkersNear(crowds, story(z).level, x, y, [...(standers?.posts(x, y, z) ?? [])])
          : [];
      return [...near, ...people] as ReturnType<Inside["posts"]>;
    },
    till: (z, anywhere) =>
      !anywhere && within() && standers && layers().people
        ? servedAt(counters, standers.here(), { x: me.x, y: me.y, z, look: me.look })
        : null,
    seen: () => [
      ...(standers?.here() ?? []).map((g): [number, number, number] => [g.x, g.y, g.z]),
      ...crowds.flatMap((c) =>
        c.people.map((q): [number, number, number] => [
          q.x,
          q.y,
          plan.stories.find((s) => s.level === c.level)?.floor ?? 0,
        ]),
      ),
    ],
    called: (x, y, z) => named(x, y, z) || h.name,
    label: (z) => {
      const [x, y] = own(me.x, me.y),
        seen = looked(things, { x, y, look: me.look - turn(0) }),
        room = named(me.x, me.y, z);
      return seen ? plateOf(seen) : room ? `${room}, ${h.name}` : h.name;
    },
    step: (dt, z, pace, outer) => {
      const inn = within(),
        g = ages(dt),
        { far } = g;
      nearing.comes = comes(g, around);
      if (!begun && (inn || (nearing.comes && (!spare || takes(nearing, nearings, tablet.hallAround))))) begin();
      if (prep.busy()) {
        const { ms, hurry } = inn
          ? { ms: whole ? BITE : opened.size ? SOON : FIRST, hurry: !whole }
          : share(g, whole ? 0 : WORK - prep.spent());
        prep.run(Math.max(opened.size ? Math.min(ms, SOON) : ms, asked), hurry || asked > 0);
      }
      asked = 0;
      doors.step(dt, [outer, ...crowds.map((c) => c.people), panic.runs({ scene })], me.x, me.y, pace, opens);
      if (inn) me.indoors = story(z).level;
      const room = inn ? named(me.x, me.y, z) : "";
      if (room && room !== entered) happen("room", `${room}, ${h.name}`);
      entered = room;
      if (!inn && fore && layers().people) fronts?.step(dt, me.x, me.y, z, 1);
      court?.step(dt, inn, pace);
      if (opened.size) turns?.step(dt);
      if (!inn && !peeked()) return;
      const night = uni.uNight.value,
        { look } = h;
      if (outdoors.fog) paned(day, outdoors.fog.color, night, BRIGHT);
      (m.glass as THREE.MeshBasicMaterial).color.copy(day);
      const dim = base.aloft() ? DIM : 0.4;
      sky.intensity = SKY * (1 - dim * night);
      sun.intensity = SUN * (1 - 0.8 * night);
      (m.glow as THREE.MeshBasicMaterial).color.set(look.lamp).multiplyScalar(1.05 + 0.5 * night);
      if (h.levels.every((l) => opened.has(l.level))) lift?.step(dt, z, inn);
      if (opened.size) next?.step(world.get().hour);
      const lively = inn || far < STIR;
      if (!lively) {
        if (stirred) for (const c of crowds) c.folk.rest();
        stirred = false;
        return;
      }
      stirred = true;
      if (layers().people) standers?.step(dt, me.x, me.y, z, full(world.get().hour, world.get().month));
      for (const c of crowds) if (h.decks.length || Math.abs(c.level - story(z).level) < 2) c.folk.step(dt);
    },
    idle: () => !prep.busy(),
    left: () => begun && away && !prep.compiling(),
    drop: () => {
      if (gone) return;
      gone = true;
      nearings.delete(nearing);
      if (begun) performance.mark(`hall ${h.id} left`);
      dropScene(scene);
      companies.end(scene);
      lift?.drop();
      turns?.drop();
      court?.drop();
      next?.drop();
      freesSeats();
      outdoors.remove(doors.own);
      for (const one of brought) one.dispose();
      const mine = [all, high, green, doors.street];
      for (const one of [...mine, doors.own, ...inHand])
        one.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
          else if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
      scene.remove(...mine, base.pin.own, sky, sun);
    },
  };
};
