import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, uni } from "../core/core";
import { type Folk, folk } from "../people/folk";
import { happen } from "../core/happens";
import { banks, type Seat, SITS } from "../seats/places.ts";
import { layers, world } from "../core/world";
import { heightOf, type Look, partsOf, placed, planOf, type Stage } from "./blueprint";
import { calledIn } from "./coats";
import { comes, gait, share } from "./coming";
import { countersOf, servedAt } from "./counters";
import { departures } from "./departures";
import { elevator } from "./elevator";
import type { Inside } from "./index";
import { type Kit, laidOf, roundsOf, seatsIn, type Stuff, vacant, wallsOf } from "./fittings";
import type { Piece } from "./furnish";
import { hung, looked, plateOf } from "./pictures";
import type { Guest } from "./guests";
import { full } from "./hours";
import { forecourt, type Street } from "./forecourt";
import { house } from "./house";
import { viewsOf } from "./views";
import { refusal } from "./knock";
import { Mason } from "./mason";
import type { Segment } from "./plan";
import { type Souls, panic } from "./panic.ts";
import { planted } from "./plants";
import type { Portal } from "./portal";
import { type Public, visitors } from "./public";
import { raise, seams } from "./raise";
import { ready, type Work } from "./ready";
import { revolving } from "./revolving";
import { type Drawn, drawing } from "./relief";
import { signs } from "./signs";
import { MODELS } from "./stalls";
import { surroundings } from "./surroundings";
import { swings } from "./swing";
import { walkersNear } from "./walkers";

/** Where a walker needs floor: under him, and beside a drop also an arm away. */
const HERE = [[0, 0]],
  ROUND = [...HERE, [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]];
const BITE = 3,
  FIRST = 22,
  /** Milliseconds that all of it takes on a slow day until the doors can open. */ WORK = 700,
  PATIENCE = 600,
  DENSE = 5,
  BODY = 0.27,
  STIR = 40,
  NIGHT = 0.94,
  BRIGHT = 1.7,
  SKY = 1.7,
  SUN = 1.15,
  /** How much darker a room high over the city is at night, so that one sees the lights outside. */ DIM = 0.86,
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
/** Which colour of a look each stuff takes. The carpet has its own drawing for every colour. */
const TONE: Partial<Record<Stuff, keyof Omit<Look, "warm" | "carpet">>> = {
  stone: "stone",
  vault: "vault",
  trim: "trim",
  marble: "floor",
  wood: "wood",
  metal: "metal",
  cloth: "cloth",
  moss: "moss",
  ruby: "ruby",
  glow: "lamp",
};
const paints = (clad: Stage["clad"]) => {
  const plain = (more: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, ...more });
  return {
    stone: plain({}),
    vault: plain({ roughness: 1 }),
    trim: plain({}),
    marble: plain({ roughness: 0.32 }),
    carpet: plain({ roughness: clad?.carpet ? 0.4 : 1 }),
    wood: plain({ roughness: 0.42 }),
    metal: plain({ metalness: 0.4, roughness: 0.38 }),
    cloth: plain({ roughness: 0.55 }),
    moss: plain({ roughness: 0.9 }),
    ruby: plain({ roughness: 0.9 }),
    paint: plain({ roughness: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    glass: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    frost: plain({ transparent: true, opacity: 0.5, roughness: 0.2 }),
  } satisfies Record<Stuff, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>;
};
/** Draws the surfaces of its materials, one after the other. */
const surfaced = function* (m: ReturnType<typeof paints>, clad: Stage["clad"]): Work {
  const all: [THREE.MeshStandardMaterial, Drawn][] = [
    [m.stone, clad?.stone ?? "stone"],
    [m.marble, clad?.marble ?? "marble"],
    [m.carpet, clad?.carpet ?? "pile"],
    [m.wood, "wood"],
    [m.moss, "pile"],
    [m.ruby, "pile"],
  ];
  if (clad?.vault !== "plaster") all.push([m.vault, clad?.vault ?? "vault"]);
  for (const [one, kind] of all) {
    one.map = yield* drawing(kind);
    yield "more";
  }
};
/** One hall of the city that he can walk into, built from its data when he comes near. It answers everything that the Rideau Centre answers. */
export const hall = (
  h: Stage,
  {
    outdoors,
    renderer,
    camera,
    view,
    holds,
    stand,
    street,
  }: {
    outdoors: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    view: Portal;
    holds: () => boolean;
    stand: (floor: number) => void;
    street: Street;
  },
): Inside & {
  /** Builds it now, with so many milliseconds of this frame, whether he comes to its door or not. */ begin: (
    ms?: number,
  ) => void;
  drop: () => void;
} => {
  const things = laidOf(h),
    { page, own, turn } = placed(h),
    bare = planOf(h),
    counters = countersOf(h),
    scene = new THREE.Scene(),
    all = new THREE.Group(),
    high = new THREE.Group(),
    green = new THREE.Group(),
    m = paints(h.clad),
    prep = ready(renderer, scene, () => {});
  const plan = {
    ...bare,
    stories: bare.stories.map((s) => ({
      ...s,
      walls: [
        ...s.walls,
        ...wallsOf(things, s.level).map(([ax, ay, bx, by]): Segment => [...page([ax, ay]), ...page([bx, by])]),
      ],
    })),
  };
  let entered = "",
    shown = false,
    gone = false,
    stirred = false,
    clock = 0,
    standers: Public | null = null,
    /** Those in the shops of its outside. */ fronts: Public | null = null,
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
      renderer,
      camera,
      plan,
      view,
      holds,
      shown: () => shown,
      welcome: () => refusal(h) === null,
      leaves: swings(outdoors, scene, { ...h, glass: views.map((v) => v.o) }),
      views,
      over: new Map(h.levels.flatMap((l) => (l.clear === undefined ? [] : [[l.level, l.clear] as const]))),
    }),
    { walk } = base,
    crowds: Crowd[] = [],
    came: Crowd[] = [];
  const rounds = [
      ...roundsOf(things),
      ...h.columns.flatMap((c) => c.at.map((at) => ({ level: c.level, at, turn: 0, r: c.thick * 0.68 }))),
    ].map((p) => {
      const [x, y] = page(p.at as [number, number]);
      return { x, y, z: h.street + heightOf(h, p.level), r: p.r };
    }),
    pots = h.plants.map((p) => {
      const [x, y] = page(p.at);
      return { x, y, z: h.street + heightOf(h, p.level), r: p.r };
    });
  const kept = (x: number, y: number, z: number): { x: number; y: number; z: number; r: number }[] =>
    [...rounds, ...pots].filter((p) => Math.abs(p.z - z) < 1.5 && Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4);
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
        .map(seat)
        .map((s, k): Guest => ({ x: s.x, y: s.y, z: s.z - SITS, face: s.face, act: "sit", r: BODY, body: player(k) })),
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
        };
      }),
    ];
  const wait = function* (all: Promise<unknown>[]): Work {
    let left = all.length;
    for (const p of all)
      p.finally(() => {
        left -= 1;
      });
    for (let k = 0; k < PATIENCE && left; k += 1) yield "wait";
  };
  const sun = new THREE.DirectionalLight(0xfff1dc, SUN),
    sky = new THREE.HemisphereLight(0xfffaf0, 0xefe5d5, SKY);
  sun.position.set(0.5, 0.9, 0.35);
  const lift = elevator(h, base.edges, m.wood, stand),
    turns = revolving(h, things, m.wood),
    next = departures(h),
    court = forecourt(h, outdoors, street);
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
        loader
          .loadAsync(piece.file.startsWith("/") ? piece.file : `/models/shop/${piece.file}`)
          .then((g) => planted(id, g.scene))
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
        many.frustumCulled = false;
        puts.forEach((p, k) => {
          const [x, y] = page(p.at);
          many.setMatrixAt(
            k,
            at
              .compose(
                spot.set(x, h.street + heightOf(h, p.level), -y),
                way.setFromAxisAngle(up, p.turn === undefined ? k * 1.9 : turn(p.turn) + Math.PI / 2),
                one.setScalar(p.size),
              )
              .multiply(o.matrixWorld),
          );
        });
        meshes.push(many);
      });
      const group = new THREE.Group();
      group.add(...meshes);
      yield* prep.into(green)(group);
    }
  };
  /** The floors that one sees together, as one thing in the scene. */
  const built = function* (part: Stage): Work {
    const kit = Object.fromEntries(ORDER.map((k) => [k, new Mason()])) as Kit,
      own = things.filter((t) => part.levels.some((l) => l.level === t.level)),
      inner = new THREE.Group(),
      [x, y] = page([0, 0]),
      dark = new THREE.BufferGeometry(),
      low = seams(part, own);
    yield "more";
    const names = signs(part);
    yield "more";
    yield* raise(kit, part, own);
    inner.position.set(x, h.street, -y);
    inner.rotation.y = turn(0);
    for (const k of ORDER) {
      if (kit[k].empty) continue;
      inner.add(yield* kit[k].solid(m[k]));
      yield "frame";
    }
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
    if (next && part.levels.some((l) => l.level === h.departures[0].level)) inner.add(next.group);
    yield* prep.into(part.levels.some((l) => l.clear !== undefined) ? high : all)(inner);
  };
  /** Those who stand before its door are seen from the street, so they come first. */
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
    yield* surfaced(m, h.clad);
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
    for (const part of partsOf(h)) yield* built(part);
    for (const one of [lift, turns]) if (one) yield* prep.into(scene)(one.group);
    yield* dye();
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
    yield* prep.warm();
    if (gone) return;
    shown = true;
    document.body.dataset[`hall_${h.id}`] = `${Math.round(performance.now())}`;
    yield* plants();
  };
  /** The colours of its city. */
  const dye = function* (): Work {
    const { look } = h;
    for (const k of ORDER) {
      const tone = TONE[k];
      if (tone) m[k].color.set(look[tone]);
    }
    m.carpet.map = h.clad?.carpet
      ? yield* drawing(h.clad.carpet)
      : yield* drawing(h.leaves ? "carpet" : "pile", look.carpet ?? look.cloth);
    sky.color.set(0xfffaf0).lerp(new THREE.Color(0xffdfae), look.warm);
    sun.color.set(0xfff1dc).lerp(new THREE.Color(0xffc985), look.warm);
  };
  const bank = `${h.id} ${h.style}`;
  banks.set(bank, {
    near: () => (within() ? seats : []),
    sat: () => (within() && layers().people ? (standers?.here() ?? []).filter((g) => g.act === "sit") : []),
  });
  const coming = gait();
  let begun = false,
    asked = 0;
  if (h.fronts.length) prep.add(before());
  const begin = (ms = 0): void => {
    asked = ms;
    if (begun) return;
    begun = true;
    prep.add(open());
  };
  const day = new THREE.Color(),
    story = (z: number) => walk.near(z),
    named = (x: number, y: number, z: number): string => walk.room(x, y, z)?.name ?? "";
  return {
    ...base,
    plan,
    hall: h.id,
    begin,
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
      if (shown) {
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
      clock += dt;
      const inn = within(),
        away = Math.min(...plan.doors.map((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y))),
        g = coming(dt, me.x, me.y, me.lift, away);
      if (!begun && (inn || comes(g))) begin();
      if (prep.busy()) {
        const { ms, hurry } = inn
          ? { ms: shown ? BITE : FIRST, hurry: !shown }
          : share(g, shown ? 0 : WORK - prep.spent());
        prep.run(Math.max(ms, asked), hurry || asked > 0);
      }
      asked = 0;
      doors.step(dt, [outer, ...crowds.map((c) => c.people), panic.runs({ scene })], me.x, me.y, pace, opens());
      if (inn) me.indoors = story(z).level;
      const room = inn ? named(me.x, me.y, z) : "";
      if (room && room !== entered) happen("room", `${room}, ${h.name}`);
      entered = room;
      if (!inn && layers().people) fronts?.step(dt, me.x, me.y, z, 1);
      court?.step(dt, inn, pace);
      if (shown) turns?.step(dt);
      if (!inn && !peeked()) return;
      const night = uni.uNight.value,
        { look } = h;
      if (outdoors.fog) day.copy(outdoors.fog.color).multiplyScalar(BRIGHT * (1 - NIGHT * night));
      m.glass.color.copy(day);
      const dim = base.aloft() ? DIM : 0.4;
      sky.intensity = SKY * (1 - dim * night);
      sun.intensity = SUN * (1 - 0.8 * night);
      m.glow.color.set(look.lamp).multiplyScalar(1.05 + 0.5 * night);
      if (shown) {
        lift?.step(dt, z, inn);
        next?.step(world.get().hour);
      }
      const lively = inn || away < STIR;
      if (!lively) {
        if (stirred) for (const c of crowds) c.folk.rest();
        stirred = false;
        return;
      }
      stirred = true;
      if (layers().people) standers?.step(dt, me.x, me.y, z, full(world.get().hour, world.get().month));
      for (const c of crowds) if (h.decks.length || Math.abs(c.level - story(z).level) < 2) c.folk.step(dt);
    },
    /** Takes it out of the city again, when he is far from it. */
    drop: () => {
      gone = true;
      lift?.drop();
      turns?.drop();
      court?.drop();
      next?.drop();
      banks.delete(bank);
      outdoors.remove(doors.own);
      for (const one of [scene, doors.own])
        one.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
          else if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
      scene.clear();
    },
  };
};
