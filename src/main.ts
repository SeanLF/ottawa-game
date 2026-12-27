import { kinds } from "./draw/kinds";
import { engined } from "./drink/state.ts";
import { embassies } from "./embassies";
import * as THREE from "three";
import { day as date, days, lure, nooks } from "./day";
import { aftermath } from "./people/aftermath.ts";
import { tumbling } from "./physics/city.ts";
import { bangs } from "./crash/bangs";
import { bodyOf, crashing, type Other } from "./crash/cars";
import { type Car, dents, wronged } from "./harm/harm";
import { terrace } from "./day/terrace";
import { benches as sitters } from "./people/benches";
import { bulk } from "./people/bolt.ts";
import { chillOf } from "./people/clothes";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { gather } from "./draw/batch";
import { chrome } from "./page/chrome";
import { note, see, show } from "./chrome/view";
import { ease } from "./chrome/ease";
import { type Block, raise, raze, SHARED, tend } from "./city/block";
import { emptied } from "./city/emptied";
import { rests } from "./city/arrival";
import { growth } from "./city/growth";
import { sourced } from "./city/sourced";
import { cover } from "./cover";
import { cellsWithin, closed, NEAR, type Part, step as unveil } from "./page/curtain";
import { lacksFronts } from "./design/fronts";
import { gate } from "./city/stream";
import { terrain } from "./city/terrain";
import { input } from "./core/controls";
import { probing } from "./draw/probe";
import { ask, CELL, drain, fresh, HALF, lean, lifts, me, name, sunWay, still, uni } from "./core/core";
import { crashes } from "./crash";
import { cursor, type Hit } from "./page/cursor";
import { daylight } from "./sky/daylight";
import { bridging, type Deck, deck, deckAt, goes, lay, younger } from "./bridge/decks";
import { footing } from "./people/footing";
import { roofsUp } from "./design/roofs";
import { faces } from "./people/faces";
import { far } from "./far";
import type { Sands } from "./beach/shore";
import { folk } from "./people/folk";
import { games, type Stage } from "./games";
import { tempo } from "./games/tempo";
import { wheel } from "./wheel";
import { dry } from "./people/afoot";
import { stands as levelAt } from "./people/level";
import { during, shutAt } from "./road/shut";
import { bushes } from "./people/bushes";
import { furniture } from "./furniture";
import { houses } from "./houses";
import { type Inside, inside } from "./inside";
import { type Buildings, buildings } from "./inside/buildings";
import * as justice from "./inside/justice";
import type { Stand } from "./inside/rooms";
import { roomy } from "./bridge/landing";
import { around } from "./core/around";
import { landmarks } from "./buildings/landmarks";
import { lights as projections } from "./lights";
import { empty } from "./core/leave";
import { look } from "./look/look";
import { aside, buildOf, upToDate } from "./page/news";
import { placed as standing } from "./placed";
import { fineTrees, forest, sprout } from "./green/plants";
import { aimer, flooring } from "./player/aim";
import { hands } from "./player/hands";
import { crouched } from "./player/crouch.ts";
import { fair } from "./player/beat.ts";
import { fade } from "./player/fade";
import { smear } from "./player/smear";
import { around as shelter, boxesOf } from "./player/cover.ts";
import { jolted, standing as halted } from "./harm/standing";
import { pace } from "./player/pace";
import { behind } from "./draw/behind";
import { gifts } from "./you/gifts.ts";
import { meet } from "./you/meeting.ts";
import * as dusk from "./chrome/dusk";
import { taken } from "./player/taken";
import { sirens } from "./player/calls";
import { behindDoor } from "./sound/out";
import { rows } from "./player/move";
import { player } from "./player/player";
import { passes } from "./player/room";
import { icecross } from "./icecross";
import { self } from "./player/self";
import { type TrailCells, trailsNear } from "./pistes/where";
import animalsAt from "./wild/wild.json";
import { FIELD, jet } from "./planes/jet";
import fighters from "./planes/fighters.json";
import { helis, KINDS as AIRCRAFT } from "./planes/hull";
import { pages as wheelPages } from "./wheel/slots";
import { driving, sliding } from "./rides/drift.ts";
import { calling, signal } from "./rides/call";
import { loading } from "./loads";
import { atPeace } from "./taking/peace.ts";
import { paving } from "./rides/paving";
import { views } from "./player/views";
import { chalk } from "./drawn/chalk";
import { murals } from "./drawn/murals";
import { drives, walks } from "./road/roads";
import { report } from "./page/report";
import { honours } from "./feats";
import { purse } from "./purse";
import { money } from "./purse/rules.ts";
import { apart } from "./inside/blueprint.ts";
import { saves } from "./saves";
import { left } from "./saves/left.ts";
import { discover } from "./discover";
import { happen, onHappen } from "./core/happens.ts";
import { resting } from "./seats";
import { drinking } from "./drink";
import { serves, shopping } from "./shops";
import { tall } from "./core/solids";
import { arrived } from "./shell/link.ts";
import { moveOn } from "./shell/move";
import { onRelease } from "./shell/here.ts";
import { newer, seldom, touches, unseen } from "./shell/newer.ts";
import { sweep } from "./shell/sweep";
import { fuses } from "./draw/fuse";
import { faultOf } from "./shell/faults";
import { live } from "./shell/live";
import { shell } from "./shell/shell";
import { bodiesOf } from "./shell/named";
import { tell } from "./shell/tell.ts";
import { shade } from "./sky/shade";
import { begin, held, judge } from "./draw/sharp";
import {
  constrained,
  detailChoice,
  detailLevel,
  fell,
  handheld,
  phone,
  quality,
  spare,
  tablet,
  watching,
} from "./detail/settings";
import { awake as staysOn } from "./detail/awake.ts";
import { blinded, renewed, small as shrinks } from "./detail/fell.ts";
import { type Frames, history as frameHistory, needsOffer, spikeAt } from "./detail/rules";
import { quietWork } from "./visit/idle";
import limits from "./visit/limits.json";
import { sky } from "./sky/sky";
import { clockwork } from "./sky/skies";
import { rainfall, snowfall } from "./winter/snowfall";
import { stats } from "./page/stats";
import { deaf, wakes } from "./sound/ear";
import { listens } from "./sound/listens";
import { music } from "./sound/music";
import { stagehand } from "./sound/stage";
import { heard } from "./events/mass/areas";
import { counters } from "./events/ribs/counter";
import { lies } from "./sound/mix";
import { feet, steps as treads } from "./sound/steps";
import { own } from "./sound/own";
import { street as rumbles } from "./sound/street";
import { air as airs } from "./sound/air";
import { murmur } from "./sound/murmur";
import { POLES } from "./stations/stations.ts";
import { stonework } from "./stone/stone";
import { toLocal } from "./core/frame";
import { formerly, formerlyAt, type Named, streetAt } from "./road/streets";
import { alarms } from "./harm/alarm";
import { taking } from "./taking";
import { stands } from "./taking/around";
import { alarm } from "./traffic/alarm.ts";
import { runaway } from "./street/runaway";
import { emotes } from "./emotes";
import { witness } from "./street/witness";
import { watchers } from "./tricks/watchers.ts";
import { remarks } from "./you/notices.ts";
import { traffic } from "./traffic/traffic";
import { type Transit, transit } from "./transit";
import { settle, stairAt, stairs } from "./stairs";
import { doorAt, halls as stations, stairsOf, withHalls } from "./transit/concourse";
import { portals } from "./transit/portals";
import type { Stair } from "./stairs/flight";
import { spiralAt, spirals } from "./stairs/spirals";
import { overAt, pierce, rooming } from "./through";
import { coaches } from "./transit/sight";
import type { Through } from "./through/open";
import { dig, part, passages, roofAt } from "./under";
import type { Dug } from "./under/dig";
import { waterside } from "./water/life";
import { marks as onWater } from "./water/marks.ts";
import { driverOf } from "./taking/drivers.ts";
import { pondAt } from "./water/skateway";
import { events } from "./events";
import { parade } from "./parade";
import { barred, frozen, iceAt } from "./rinks/ice";
import { inPool } from "./rinks/pools";
import { rinks } from "./rinks";
import { winter } from "./winter/winter";
import { end as waveEnd, front, mayStart, warmLimit } from "./draw/wave";
import type { Neon } from "./neon";
import type { Old } from "./old";
import { among, atPoint, cityOf, clockFor, LISTED, shows, SOLAR, TODAY, type Scene } from "./cities/city";
import { missing } from "./old/stock";
import { signs } from "./buildings/signs";
import type { Town } from "./old/town";
import { oldWave, past } from "./core/past";
import { next } from "./neon/rules";
import { lamplight } from "./neon/street";
import { wallsNear } from "./core/room";
import { heft, share, weightOf } from "./traffic/weight";
import { flow, world } from "./core/world";
import { gameOf } from "./core/state";
import { powers } from "./player/powers";
import { tells } from "./player/told";
import { yards } from "./yards";
import { beaches } from "./beach";
import { PUBLIC, way } from "./core/ways.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#view");
if (!canvas) throw new Error("no #view");
const gpu = ask.has("gpu") ? await import("./gpu").then((m) => m.begin(canvas)) : null;
const beat = pace(
    canvas,
    Number(ask.get("hz") ?? 60),
    () =>
      phone && !ask.has("hz") && ["automatic", "low"].includes(detailChoice())
        ? Number(ask.get("most") ?? (ask.has("page") ? 30 : 60))
        : null,
    !gpu && ((phone && !ask.has("page")) || ask.has("direct") || Number(ask.get("hz")) > 60),
    { deep: Number(ask.get("deep") ?? 3), kick: Number(ask.get("kick") ?? 0) },
  ),
  renderer =
    gpu?.renderer ??
    new THREE.WebGLRenderer({
      canvas: beat.surface,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    }),
  { most, low: least } = !phone
    ? { most: Math.min(devicePixelRatio, 2), low: 1 }
    : fell
      ? { most: 1, low: 1 }
      : held(innerWidth, innerHeight, devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.debug.checkShaderErrors = still; // asking for the errors of a shader makes Safari wait for it, up to 0.6 s at a time
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const flats = renderer.getContext().getExtension("WEBGL_provoking_vertex");
flats?.provokingVertexWEBGL(flats.FIRST_VERTEX_CONVENTION_WEBGL);
renderer.toneMapping = THREE.NeutralToneMapping;
/** On a phone the level says how much of the city stands, and not how sharp it is: its chip draws well, its memory is small. */
const pixels = () =>
  detailChoice() === "automatic"
    ? phone
      ? eyes.now
      : Math.min(eyes.now, quality().pixels)
    : Math.min(most, quality().pixels);
let eyes = begin(most, least),
  sharp = pixels(),
  curtain = closed(performance.now());
const camera = new THREE.PerspectiveCamera(68, 1, 0.12, 2600),
  scene = new THREE.Scene(),
  json = <T>(path: string): Promise<T> => fetch(path).then((r) => r.json()),
  doors = gate(renderer, scene, camera, still, () => curtain.phase),
  life = doors.together(new THREE.Scene());
lifts(renderer);
scene.add(life);
renderer.setPixelRatio(sharp);
const heaven = gpu?.sky(scene) ?? sky(renderer, scene),
  flakes = snowfall(scene),
  drops = rainfall(scene),
  day = daylight(heaven, still),
  shadows = shade(renderer, heaven.sun);

const lab: Record<string, unknown> = {},
  systems = new Map<string, boolean>(),
  late = <T>(name: string, making: Promise<T>): { now: T | null } => {
    const it: { now: T | null } = { now: null };
    systems.set(name, false);
    making
      .then((made) => {
        it.now = made;
        lab[name] = made;
      })
      .catch((e) => {
        console.warn("no", name, String(e));
      })
      .finally(() => systems.set(name, true));
    return it;
  };
/** These systems have no work until the player approaches them or asks for them. */
const demand = <T>(name: string, make: () => Promise<T>) => {
  const it = {
    now: null as T | null,
    asked: false,
    ask: (): Promise<void> => {
      if (it.asked) return Promise.resolve();
      it.asked = true;
      return make().then(
        (made) => {
          it.now = made;
          lab[name] = made;
        },
        (e: unknown) => {
          console.warn("no", name, String(e));
          setTimeout(() => {
            it.asked = false;
          }, AGAIN);
        },
      );
    },
  };
  return it;
};
const wait = (ms: number) =>
    new Promise((done) => {
      setTimeout(done, ms);
    }),
  pause = (ms: number) => (curtain.phase === "work" ? Promise.resolve() : wait(ms)),
  opened = async () => {
    while (curtain.phase !== "open") await wait(200);
  };
/** The middle of the shopping centre, at least 270 m from every door: nothing behind its glass is seen from there, and the 50 MB of its halls come before he does. */
const HALLS = { x: 410, y: 505, near: 430 },
  comes = async ({ x, y, near }: typeof HALLS) => {
    while (!gameOf(world.get().game).needs.includes("halls") && Math.hypot(me.x - x, me.y - y) > near) await wait(500);
  };
/** Comes only when the page is open. The curtain waits for everything that is `late`, so these must not be: each would wait for the other. */
const afterwards = <T>(name: string, make: () => Promise<T>): { now: T | null } => {
  const it: { now: T | null } = { now: null };
  opened()
    .then(make)
    .then((made) => {
      it.now = made;
      lab[name] = made;
    })
    .catch((e) => {
      console.warn("no", name, String(e));
    });
  return it;
};

/** The outline of the Rideau Centre, from its plan alone: the shops of all streets ask for it, and the centre itself comes only when he is near. */
const centred = afterwards("centred", () =>
  json<{ outline: [x: number, y: number][][] }>(way("/indoor")).then((plan) => plan.outline),
);
/** Adds the later lists to the first one, which its maker made for this call. */
const joined = <T>(all: T[], ...more: (Iterable<T> | undefined)[]): T[] => {
  for (const l of more) if (l) for (const p of l) all.push(p);
  return all;
};
const decks: Deck[] = [],
  blocks = new Map<string, Block>();
const put = shell(scene, blocks),
  aged: {
    now: Town | null;
    asked: boolean /** They come after the land that asks them for their roofs. */;
    homes: ReturnType<typeof houses> | null;
    models: { own: ReadonlySet<number>; today: ReadonlySet<number> } | null;
  } = { now: null, asked: false, homes: null, models: null },
  nowhere = () => false,
  hang = (t: Block): void => signs(t, me.x, me.y, nowhere, homes);
/** The blocks with the houses of the version he is in. */
const stand = (): ReadonlyMap<string, Block> => ((past() || oldWave()) && aged.now?.all.size ? aged.now.all : blocks);
/** In the 1890s each block gets the houses of that time, one block a call. */
const ageing = (): void => {
  bridging();
  if (!past() && !oldWave()) {
    aged.now?.leave();
    return;
  }
  if (!aged.asked) {
    aged.asked = true;
    Promise.all([import("./old/town"), drives()])
      .then(([m, { ways }]) => {
        aged.now = m.town(scene, blocks, land.height, ways);
      })
      .catch((e) => {
        console.warn("no old houses", String(e));
        setTimeout(() => {
          aged.asked = false;
        }, AGAIN);
      });
  }
  aged.now?.step();
};
const outskirts = far(scene, camera, renderer),
  beyond = late("beyond", outskirts);
const land = terrain(blocks, {
    ...put,
    gone: (x, y) => put.gone(x, y) || (!past(x, y) && emptied(x, y)) || (indoor?.before(x, y) ?? false),
    pond: pondAt,
    far: (x, y) => beyond.now?.height(x, y) ?? null,
    sea: (x, y) => beyond.now?.wet(x, y) ?? null,
    house: (x, y) => beyond.now?.roof(x, y) ?? 0,
    top: (x, y) => aged.homes?.top(x, y) ?? null,
    stands: (x, y) => {
      if (!aged.homes) return "house";
      const own = aged.homes.here(x, y);
      return own === null
        ? null
        : aged.models?.own.has(own) || (!past(x, y) && aged.models?.today.has(own))
          ? "model"
          : "house";
    },
    posts: (x, y, room) =>
      joined(
        put.posts(x, y, room),
        props.posts(x, y, room),
        barred(x, y, room),
        around(x, y, room),
        drawn.now?.posts(x, y, room),
        stuff.now?.posts(x, y, room),
        gardens.now?.posts(x, y, room),
        sands.now?.posts(x, y, room),
      ),
  }),
  props = standing(scene, land, () => world.get().month);
const frost = winter(renderer, scene, land, { deck: (x, y) => deckAt(x, y), people: () => crowd.now?.people ?? [] });
const seen = gpu?.look(day.light, heaven.sun) ?? look(renderer, scene, stand, day.light);
const laid = json<{ decks: Deck[] }>(way("/bridges")).then((l) => {
  decks.push(...l.decks);
  for (const d of decks) lay(d, younger(d));
});
const sunk: THREE.Group[] = [];
const steps = json<Stair[]>(way("/stairs")),
  dug = Promise.all([
    json<Dug>(way("/under"))
      .then(
        (d) => {
          dig(withHalls(d));
        },
        () => {},
      )
      .then(() => steps)
      .then(
        (l) => {
          sunk.push(stairs(scene, settle([...l, ...stations.flatMap(stairsOf)])), portals(scene));
        },
        () => {},
      )
      .then(() => {
        sunk.push(passages(scene, part(stairAt, doorAt)));
      }),
    json<Through[]>(way("/through")).then(
      (l) => {
        sunk.push(rooming(scene, pierce(l)));
      },
      () => {},
    ),
  ]);
void laid.then(async () => {
  spirals(
    scene,
    decks.flatMap((d) => d.spirals ?? []),
  );
  const all = new THREE.Group();
  await outskirts.catch(() => null);
  for (const d of decks) {
    deck(all, d);
    const g = all.children[all.children.length - 1],
      held = gather(scene, g, SHARED);
    doors.stands(held);
    if (g.children.length) scene.add(g);
    if (!d.closed && younger(d)) goes(held, g, d.rings[0][0]);
  }
});
let roads: Named[] = [];
/** The streets by their names, of the time he is in. */
const ways = (): Named[] => (past() ? formerly(toLocal) : roads);
void json<Named[]>(way("/names")).then((l) => {
  roads = l;
});
const homes = houses(scene, { block: (i, j) => stand().get(name(i, j)), together: doors.together });
aged.homes = homes;
const marked = landmarks(scene),
  known = Promise.all([
    marked,
    json<Record<string, number>>(way("/kinds")),
    faces(scene, (own) => put.books.redone(own) || homes.has(own) || past()),
    dug,
  ]),
  sights = late("sights", known);
marked.then(
  (m) => {
    aged.models = m;
  },
  () => {},
);

let mall: { now: Inside | null } = { now: null },
  indoor: Buildings | null = null,
  open = false,
  grown = false;
void sprout(scene).then(() => {
  grown = true;
});
/** The Rideau Centre with its doors, which nobody had built in the 1890s. */
const halls = (): Inside | null => (past() ? null : mall.now);
const inDoors = () => me.indoors !== null && me.indoors !== undefined,
  shown = () => [...blocks.values()].filter(doors.shown),
  started = async () => {
    while (blocks.size < 9 && performance.now() < 6000) await wait(60);
    open = true;
  };
during(() => !past());
const floor = {
  ...land,
  deck: deckAt,
  on: spiralAt,
  shut: shutAt,
  height: (x: number, y: number) => footing(land.height(x, y), deckAt(x, y)),
};
const stuff = late(
  "stuff",
  Promise.all([marked, laid.catch(() => null)]).then(([marks]) =>
    furniture(scene, blocks, (x, y) => levelAt(floor, x, y), marks.holds),
  ),
);
late("day", days());
const animals = demand("wild", () =>
  import("./wild").then(({ wild }) =>
    wild(life, camera, {
      height: floor.height,
      wet: land.wet,
      solid: land.solid,
      posts: land.posts,
      above: land.above,
      deck: deckAt,
      under: (x, y) => soil.under(x, y),
      country: (x, y) => !land.at(x, y) && !land.coming(x, y) && (beyond.now?.country(x, y) ?? false),
      bins: (x, y, room) => (stuff.now?.near(x, y, room) ?? []).filter((t) => t.name === "bin" || t.name === "sorting"),
      riding: () => {
        const { ride, laced } = walker.pose();
        return ride ?? (laced ? "skates" : null);
      },
      trips: () => walker.pose().trips,
      people: () => crowd.now?.people ?? [],
      child: (p) => crowd.now?.child(p) ?? true,
      grove: (x, y) => blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)?.grove,
      his: {
        push: (dx, dy) => {
          site.view?.push(dx, dy);
        },
        wobbles: (side) => {
          walker.rams(0.7, 2.5, side);
        },
        spills: (vx, vy, up) => {
          takes.spills(vx, vy, up);
        },
        lies: () => walker.pose().flung !== null,
      },
    }),
  ),
);
const beds = bushes(
  (x, y) => {
    const b = blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
    return (b?.older ?? b)?.grove;
  },
  () => Boolean(me.dream),
);
const crowd = late(
  "crowd",
  started().then(() =>
    folk(life, {
      ...floor,
      variety: () => curtain.phase === "open",
      at: (x: number, y: number) => (inPool(x, y) ? { wet: () => 0 } : land.at(x, y)),
      posts: (x, y): { x: number; y: number; r: number; moving?: boolean }[] =>
        joined(
          land.posts(x, y, 1.6),
          frost.posts(x, y),
          beds(x, y),
          wheels.now?.posts(x, y),
          buses.now?.posts(x, y),
          loads.posts(x, y),
          crowd.now?.herd.flatMap(bulk),
        ),
      lure: lure(shown, () => chillOf(world.get().month, day.air().snow)),
      nooks: nooks(shown),
      rush: () => {
        const { x, y, ride, down } = walker.pose(),
          [vx, vy] = walker.drift();
        return ride
          ? {
              x,
              y,
              vx,
              vy,
              berth: rows[ride].berth,
              dread: (me.dream ? rows[ride].quiet : null) ?? rows[ride].dread,
              down: down > 0,
            }
          : null;
      },
    }),
  ),
);
const seats = late(
    "seats",
    started().then(() =>
      terrace(
        scene,
        () => stuff.now?.patios() ?? [],
        land.height,
        () => stuff.now?.turns() ?? 0,
      ),
    ),
  ),
  onBenches = late(
    "onBenches",
    started().then(() => sitters(scene, () => stuff.now?.turns() ?? 0)),
  );
const flags = late(
  "flags",
  embassies(
    scene,
    land,
    POLES.map((p) => ({ ...p, country: "ca" })),
  ),
);
const dreamt = async () => {
  while (!me.dream) await wait(500);
};
const drawn = late(
  "drawn",
  started()
    .then(() => (lean && !me.dream ? dreamt() : pause(1200)))
    .then(() => chalk(scene, blocks, land)),
);
const painted = late(
  "painted",
  started()
    .then(() => (lean && !me.dream ? dreamt() : pause(900)))
    .then(() => murals(scene, blocks, land.height)),
);
/** What water shows of what falls in and what drives on it. */
const ripples = onWater(scene);
/** Open water that somebody can fall into: not the ice of winter, and not the river under a bridge that he stands on. */
const openWater = (x: number, y: number): number | null => {
  if (uni.uSeason.value.x >= 0.5) return null;
  const at = land.wet(x, y);
  return at !== null && (levelAt(floor, x, y) ?? at) < at + 1 ? at : null;
};
const canal = late(
  "canal",
  started().then(() =>
    waterside(life, {
      wet: land.wet,
      solid: land.solid,
      height: land.height,
      deck: deckAt,
      wake: ripples.wake,
      ring: ripples.splash,
      snow: () => day.air().snow,
      month: () => world.get().month,
    }),
  ),
);
const pipers = late(
  "band",
  started().then(() => parade(life, land.height, () => crowd.now ?? null)),
);
const beams = late(
  "lights",
  marked.then((m) => projections(scene, renderer, m.shown)),
);
const feasts = late(
  "events",
  started().then(() => events(life, props, land.height, camera)),
);
frozen.canal = land.wet;
const rink = late(
  "rinks",
  started().then(() => rinks(life, land.height)),
);
const sport = late(
  "courts",
  started()
    .then(() => import("./courts"))
    .then(({ courts }) =>
      courts(life, land.height, () => day.air().rain, {
        camera,
        seize: (to) => pointer.seize(to),
        speed: () => walker.speed(),
      }),
    ),
);
const field = late(
  "pitches",
  started()
    .then(() => import("./pitches"))
    .then(({ pitches }) => pitches(life, land.height)),
);
const wheels = late(
  "wheels",
  started()
    .then(() => pause(500))
    .then(() =>
      traffic(life, {
        ...floor,
        people: () => {
          const now = crowd.now;
          const birds = animals.now?.crossing() ?? [];
          return now
            ? now.herd.length || birds.length
              ? [...now.people, ...now.herd.flatMap(bulk), ...birds]
              : now.people
            : [];
        },
        drives: (r) => takes.drives(r),
        loose: () => {
          const marching = pipers.now?.rounds() ?? [],
            logs = loads.rounds();
          return logs.length ? [...logs, ...marching] : marching;
        },
        his: () => {
          const { ride, face } = walker.pose();
          return ride && taken.now
            ? {
                ...takes.body(ride),
                joint: taken.now.joint,
                face,
                serves: taken.now.model in sirens || signal.halts > 0,
                halts: signal.halts,
              }
            : null;
        },
        alight: (id, at, from, model) => {
          const p = crowd.now?.alight(id, at);
          if (p && !takes.enlist(p, model)) runaway.from(p, from);
        },
        swept: frost.swept,
        buses: () => [...(buses.now?.rides ?? []), ...frost.small(), ...walker.train()],
      }),
    ),
);
const buses: { now: Transit | null } = late(
  "buses",
  started().then(() =>
    transit(scene, {
      ...floor,
      crowd: () => crowd.now?.people ?? null,
      cars: () => wheels.now?.rides ?? [],
      lights: () => wheels.now?.lights ?? null,
    }),
  ),
);
const crossed = late(
  "icecross",
  started().then(() => icecross(scene)),
);
const groomed = demand("pistes", () => import("./pistes").then(({ pistes }) => pistes(scene, land.height)));
const flights = demand("planes", () =>
  import("./planes").then(({ planes }) =>
    planes(scene, camera, land.height, (x, y) => beyond.now?.there(x, y) ?? false),
  ),
);
/** Beaches and volleyball nets, also only after the page is open. */
const sands = demand("beaches", () => outskirts.then((out) => beaches(life, out.height, coast.now!)));
/** Trees, lamps and gardens along the streets outside the detailed blocks. Nothing of it is asked for before the page is open. */
const rung = alarms(scene);
const gardens = demand("yards", () =>
  outskirts.then((out) =>
    yards(scene, {
      height: out.height,
      near: out.near,
      hide: out.hide,
      stuff: () => stuff.now,
      clock: () => uni.uT.value,
    }),
  ),
);
const cutting = fade(canvas, beat.surface),
  streaks = smear(renderer);
const soil = paving(land);
const walker = player({
  blocks,
  land: {
    ...land,
    height: (x, y) => {
      const z = land.height(x, y);
      return z === null ? null : z + (groomed.now?.over(x, y) ?? 0);
    },
  },
  camera,
  mall: (x, y) => indoor?.at(x, y) ?? null,
  rides: () => [
    ...(wheels.now?.rides ?? []),
    ...(wheels.now?.stands() ?? []),
    ...(buses.now?.rides ?? []),
    ...frost.small(),
  ],
  named: (box) => wheels.now?.named(box) ?? "bus",
  yields: (box, dx, dy) => {
    const street = wheels.now,
      one = street?.rides.find((r) => r === box);
    if (!street || !one) return crashed.fresh(box) ? 0 : 1;
    if (crashed.fresh(one)) return 0;
    const mine = share(weightOf(walker.pose().ride), heft(one));
    if (mine < 1) street.nudge(one, dx * (1 - mine), dy * (1 - mine));
    return mine;
  },
  clashes: (box, him, at, n) => crashed.met(box, him, at, n),
  decks,
  people: () => crowd.now?.people ?? [],
  walks: started()
    .then(() => pause(1500))
    .then(walks),
  far: (x, y) => beyond.now?.height(x, y) ?? null,
  ready: (x, y) => {
    const i = Math.floor(x / CELL),
      j = Math.floor(y / CELL);
    return sourced(i, j) ? doors.ready(i, j) === 1 : (beyond.now?.there(x, y) ?? false);
  },
  fade: cutting,
  ice: iceAt,
  paved: soil.paved,
  foots: (x, y) => levelAt(floor, x, y),
});
feet.now = treads(() => {
  const deck = deckAt(me.x, me.y);
  return {
    room: inDoors(),
    ice: walker.onIce(),
    deck: deck !== null && Math.abs((walker.eye() ?? 0) - deck) < 1,
    roof: me.lift > 1.5,
    on: soil.under(me.x, me.y),
    snow: uni.uSeason.value.x,
    dream: me.dream > 0.5,
    past: past(),
  };
});
mall = late(
  "mall",
  (inDoors()
    ? Promise.resolve()
    : opened()
        .then(() => wait(2500))
        .then(() => comes(HALLS))
  )
    .then(() => inside(scene, renderer, camera, () => (indoor?.at() ?? null) === mall.now))
    .then((m) => {
      if (me.indoors !== null && !indoor?.elsewhere()) walker.stand(m.walk.story(me.indoors).floor);
      return m;
    })
    .catch((e) => {
      if (!indoor?.elsewhere()) me.indoors = null;
      throw e;
    }),
);
indoor = buildings({
  outdoors: scene,
  renderer,
  camera,
  mall: () => mall.now,
  centred: () => centred.now,
  past,
  stand: walker.stand,
  blocks: stand,
  height: land.height,
  frees: (at, out) => stuff.now?.frees(at, out) ?? (() => {}),
  cars: () => wheels.now ?? null,
  puts: (car) => takes.his(car),
});
const person = late(
  "person",
  started().then(() => self(scene, walker)),
);
views(walker);
const sitting = resting(walker),
  shops = shopping({
    mall: halls,
    room: () => indoor?.at() ?? null,
    blocks: () => [...blocks.values(), counters],
    crowd: () => crowd.now ?? null,
    officer: (p) => takes.law.is(p),
    pours: () => bars.pours(),
    eye: walker.eye,
    free: (x, y) => !land.solid(x, y) && dry(floor, x, y),
    brings: (w) => takes.his(w),
  });
const wall = (x: number, y: number): boolean => land.roof(x, y) > me.lift || !dry(floor, x, y);
let gameWalks: number[][] = [];
void walks().then(
  (all) => {
    gameWalks = all;
  },
  () => {},
);
/** Cars that a crash has torn off their way, and what they meet. */
const crashed = (() => {
  const heavy = (box: object): number => {
    const { fleet = "cars", model = fleet } = box as { fleet?: string; model?: string };
    return heft({ fleet, model });
  };
  const bang = (all: readonly object[], hit: object, at: { x: number; y: number }, into: number): void => {
    for (const one of all) if ("model" in one) dents(one as Car, at, into);
    jolted(hit, uni.uT.value);
    bangs(
      { left: Math.sin(Math.atan2(at.y - me.y, at.x - me.x) - me.look), far: Math.hypot(at.x - me.x, at.y - me.y) },
      into,
    );
  };
  const cars = crashing({
    slides: (box) => wheels.now?.slides(box) ?? null,
    heavy,
    speed: (box) => {
      const v = (box as { v?: number }).v ?? 0;
      return { vx: box.dx * v, vy: box.dy * v };
    },
    others: () =>
      [...(wheels.now?.rides ?? []), ...(wheels.now?.stands() ?? []), ...(buses.now?.rides ?? [])] as Other[],
    world: tumbling,
    people: () => (crowd.now?.people ?? []).filter((p) => !crowd.now?.parts.get(p)?.told),
    free: (x, y) => !land.solid(x, y),
    met: (a, b, at, into) => {
      bang([a, b], b, at, into);
    },
    now: () => uni.uT.value,
    wet: openWater,
    leaves: (box, at) => {
      const { model = "", own } = box as { model?: string; own?: number },
        face = Math.atan2(at.y - (box as Other).y, at.x - (box as Other).x),
        p = own === undefined ? null : crowd.now?.alight(driverOf(model, own, false).body, { ...at, face });
      if (p) tumbling.soaks(p);
    },
  });
  /** For something as heavy as a truck a car is no hindrance, and nothing else notes that it was hit. */
  const met = (
    box: object,
    him: { vx: number; vy: number; face: number; spin: number },
    at: { x: number; y: number },
    n: { x: number; y: number },
  ): ReturnType<typeof cars.met> => {
    const { ride } = walker.pose(),
      body = ride ? takes.body(ride) : null,
      mine = weightOf(ride),
      got = body?.steel
        ? cars.met(box as Other, bodyOf({ x: me.x, y: me.y, ...him, ...body }, mine, him.spin), at, n)
        : null;
    if (got && share(mine, heavy(box)) === 0) {
      bang([box], box, at, Math.hypot(him.vx, him.vy));
      if ("model" in box) wronged.push({ car: box as Car, by: "crash" });
    }
    return got;
  };
  return { ...cars, met };
})();
const site: Stage = {
    yard: (x, y, far) => gardens.now?.car(x, y, far) ?? null,
    under: (x, y) => soil.under(x, y),
    mall: halls,
    house: () => walker.indoors(),
    howLow: () => crouched().much,
    floorLevel: () => (mall.now?.holds() ? (me.indoors ?? null) : null),
    walks: () => gameWalks,
    roads: ways,
    water: (x, y) => land.wet(x, y) !== null,
    highway: (x, y) => shutAt(x, y, floor.height(x, y) ?? 0),
    crowd: () => crowd.now,
    built: (x, y) => land.at(x, y) !== undefined,
    player: () =>
      inDoors() || me.lift > 3
        ? null
        : { x: me.x, y: me.y, still: walker.speed() < 0.2, rides: walker.pose().ride !== null },
    free: (x, y) => !land.solid(x, y) && dry(floor, x, y),
    shops: (x, y) => blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)?.signs ?? [],
    view: {
      scene,
      camera,
      breaks: {
        struck: (from, to, reach) => (inDoors() ? null : knocks.struck(from, to, reach)),
        pane: (at, to, much) => (inDoors() ? null : knocks.pane(at, to, much)),
        warms: () => {
          knocks.warms();
        },
      },
      hit: (px, py) => hit(px, py),
      ray: (from, way, far) => ray(from, way, far),
      seize: (to) => pointer.seize(to),
      wall,
      push: (dx, dy) => {
        if (passes(wall, me.x, me.y, me.x + dx, me.y + dy)) {
          me.x += dx;
          me.y += dy;
        }
      },
      warm: async (things, room = scene) => {
        for (const o of things) await renderer.compileAsync(o, camera, room);
      },
    },
    street: () => wheels.now,
    pose: walker.pose,
    turn: walker.turn,
    throws: walker.throws,
    pushes: walker.pushed,
    rises: walker.rises,
    machines: frost.small,
    lends: frost.lends,
    above: {
      top: (x, y) => (land.height(x, y) ?? 0) + Math.max(0, land.roof(x, y)),
      covered: () => {
        const { z } = walker.pose(),
          over = [deckAt(me.x, me.y), past() ? null : overAt(me.x, me.y)];
        return inDoors() || roofAt(me.x, me.y, z) !== null || over.some((lid) => lid !== null && lid > z + 2);
      },
      buses: () => coaches(buses.now?.rides ?? []),
    },
    brings: (x, y) => leave(x, y),
    docks: (to) => {
      walker.binds(to !== null);
      if (to) {
        Object.assign(me, { x: to.x, y: to.y, lift: 0, indoors: to.level, tilt: 0 });
        walker.stand(to.z);
        walker.turn(to.look);
      }
    },
    rolling: () => [...(wheels.now?.rides ?? []), ...(buses.now?.rides ?? []), ...frost.small()],
    stands: stands(() => stuff.now?.list),
    ground: (x, y) => land.height(x, y) ?? me.lift,
    posts: land.posts,
  },
  play = games(site),
  takes = taking(site, (x, y) => buses.now?.offers(x, y) ?? [], { canal: () => canal.now, board: walker.sit });
const bars = drinking({
  walker,
  counter: () => {
    const at = indoor?.at()?.till(walker.eye() ?? 0);
    return at?.kind === "bar" && !serves(at);
  },
  signs: () =>
    past()
      ? (aged.now?.up.values() ?? [])
      : [...blocks.values()].filter((b) => Math.hypot(b.i * CELL + HALF - me.x, b.j * CELL + HALF - me.y) < CELL * 1.2),
  ground: (x, y) => land.height(x, y),
  free: site.free,
  fade: cutting,
  leaves: () => takes.law.leaves(),
});
let nordics: ReturnType<typeof import("./nordic").nordic> | null = null;
const HOUSES = {
  nordic: () => import("./nordic").then((m) => (nordics = m.nordic(scene, (i, j) => blocks.get(name(i, j))))),
};
let market: ReturnType<(typeof HOUSES)["nordic"]> | null = null;
let paved: ReturnType<typeof import("./paving").paving> | null = null,
  paver: Promise<unknown> | null = null;
const rehouse = (): void => {
  const { houses, paving } = cityOf(world.get().style);
  if (houses) market ??= HOUSES[houses]();
  if (paving && !paver)
    paver = import("./paving").then((m) => {
      paved = m.paving(scene, blocks);
    });
};
rehouse();
const city = growth(blocks, {
  raise: async (i, j, was) => {
    const [marks, kinds] = await known;
    await laid.catch(() => null);
    return doors.block(
      await raise(
        i,
        j,
        {
          scene,
          marks: (await (await market)?.marksFor(i, j, marks)) ?? marks,
          kinds,
          books: put.books,
          at: (x, y) => blocks.get(`${x},${y}`),
          read: (lot) => homes.draws(lot) && !put.books.redone(lot.own),
        },
        was,
      ),
      was !== undefined,
    );
  },
  raze: (b) => raze(b, scene),
  goal: walker.trip,
  speed: walker.drift,
  covered: () => curtain.phase !== "open",
});

world.on((now, old) => {
  rehouse();
  if (cityOf(now.style).houses === cityOf(old.style).houses) return;
  for (const b of blocks.values()) if (nordics?.covers(b.i, b.j)) city.again(b);
});

const { hit, ray, wall: wallAt } = aimer(blocks, land, camera),
  pin = cursor(scene, camera, flooring(land)),
  flag = cursor(scene, camera, flooring(land), true);
let flagged: Hit | null = null;
let aim: Hit | null = null;
const pointer = hands(canvas, {
  glide: beat.twice,
  zoom: walker.closer,
  tap: (x, y) => {
    if (tell.tap(x, y) || world.get().camera === "photo" || world.get().game !== "none") return;
    const room = walker.indoors(),
      h = room ? room.hit(x, y) : hit(x, y);
    if (h) {
      walker.visit(h);
      aim = h;
      (room?.pin ?? pin).press();
    }
  },
});
tell.start({
  canvas: beat.surface,
  camera,
  things: put,
  pointer: pointer.at,
  hit: (x, y) => {
    const room = walker.indoors();
    return room ? room.hit(x, y) : hit(x, y);
  },
  around: () => blocks.values(),
  street: (x, y) => streetAt(ways(), x, y),
  called: (own) => put.books.called(own) || (sights.now?.[0].list.find((m) => m.own.includes(own))?.name ?? ""),
  room: (x, y, z) => {
    const room = walker.indoors();
    return room ? room.called(x, y, z) : null;
  },
  bodies: () =>
    bodiesOf(
      [...(wheels.now?.rides ?? []), ...frost.small()],
      buses.now?.rides ?? [],
      crowd.now?.people ?? [],
      (x, y) => levelAt(floor, x, y) ?? 0,
    ),
});
const point = (dt: number): void => {
  const room = walker.indoors(),
    trip = walker.trip(),
    mark = room?.pin ?? pin,
    at = pointer.at(),
    told = room ? null : tell.foot();
  if (told && told !== flagged) flag.press();
  flagged = told;
  flag.show(dt, told);
  if (trip && aim) {
    mark.show(dt, aim, Math.min(1, (1 - trip.t) * 3));
    return;
  }
  aim = null;
  const h =
    at && !trip && !told && input.device() === "mouse" && world.get().camera !== "photo"
      ? room
        ? room.hit(...at)
        : hit(...at)
      : null;
  mark.show(dt, h && h.far > 1.6 ? h : null);
};

world.set({ style: me.dream ? SOLAR : cityOf(world.get().style).streets === SOLAR ? TODAY : world.get().style });
let spring: {
  at: number | null;
  lift: number;
  solar: boolean;
  until: number;
  root: () => THREE.Object3D | null;
  begin: () => void;
} | null = null;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
world.on((now, old) => {
  if (now.style === old.style) return;
  const city = cityOf(now.style),
    left = cityOf(old.style),
    dream = Number(city.streets === SOLAR),
    was = Number(left.streets === SOLAR),
    clocked = clockFor(now, old);
  if (spring?.solar) uni.uWave.value.set(me.x, me.y, waveEnd, was);
  me.dream = was;
  uni.uNeonEnds.value.set(Number(shows(old.style, "neon")), Number(shows(now.style, "neon")));
  uni.uOld.value.y = Number(shows(old.style, "old"));
  uni.uOld.value.z = Number(shows(now.style, "old"));
  const extra = city.scene,
    root = extra ? () => extras[extra]?.now?.group ?? null : () => scene;
  const begin = (): void => {
    if (spring !== next) return;
    const edge = uni.uFront.value;
    if (next.solar) uni.uWave.value.set(edge.x, edge.y, 0, dream);
    me.dream = dream;
    edge.z = 0;
    edge.w = reduce.matches ? -1 : 1;
    next.at = performance.now();
    if (clocked)
      queueMicrotask(() => {
        if (world.get().style === now.style) world.set(clocked);
      });
  };
  const next: NonNullable<typeof spring> = {
    at: null,
    lift: me.lift,
    solar: dream !== was,
    until: performance.now() + warmLimit,
    root,
    begin,
  };
  spring = next;
  uni.uFront.value.set(me.x, me.y, -1, -1);
  if (curtain.phase !== "open") begin();
});
const AGAIN = 4000;
type Extras = { neon: Neon; old: Old };
const SCENES: { [K in Scene]: () => Promise<Extras[K]> | null } = {
  neon: () => import("./neon").then((m) => m.neon(scene, blocks, land.height)),
  old: () => {
    const { list } = stuff.now ?? {};
    return list
      ? Promise.all([import("./old"), drives(), marked.catch(() => null)]).then(([m, { ways }]) =>
          m.old(scene, blocks, (x, y) => deckAt(x, y) ?? land.height(x, y), list, ways),
        )
      : null;
  },
};
const extras: { [K in Scene]?: { now: Extras[K] | null } } = {};
const lamps = lamplight(blocks, (i, j) => stuff.now?.glows(i, j, (x, y) => beyond.now?.height(x, y) ?? null) ?? []);
/** What a city adds to the streets is fetched when he first goes there. */
const layered = <K extends Scene>(id: K, now: number): void => {
  const loading = cityOf(world.get().style).scene === id && !extras[id] ? SCENES[id]() : null;
  if (loading)
    extras[id] = late(
      id,
      loading.catch((e) => {
        setTimeout(() => {
          delete extras[id];
        }, AGAIN);
        throw e;
      }),
    ) as (typeof extras)[K];
  extras[id]?.now?.step(now, uni.uNight.value);
};
const turn = () => {
  world.set({ style: next(LISTED, world.get().style) });
};
if (!me.dream) uni.uWave.value.set(me.x, me.y, 0, 1);
const wave = (dt: number, clock: number, now: number): void => {
  const w = uni.uWave.value,
    edge = uni.uFront.value;
  if (spring?.at === null) {
    const root = spring.root();
    if (mayStart(root !== null && (root === scene || doors.admitted(root)), now, spring.until)) spring.begin();
    return;
  }
  if (spring && clock > 0.1) {
    edge.z = front((now - spring.at) / 1000, spring.lift);
    if (spring.solar) w.z = edge.z;
    edge.w =
      edge.z === waveEnd
        ? 0
        : reduce.matches || edge.z > camera.far * 2 + Math.hypot(me.x - edge.x, me.y - edge.y)
          ? -1
          : 1;
    if (edge.w === 0) spring = null;
    return;
  }
  if (w.z < 1e5) w.z += dt * (me.dream || clock > 0.1 ? 55 + w.z * 0.25 : 0);
  if (!me.dream && w.w === 1) w.z = 0;
};

const HOURS = [0, 3, 5, 6.5, 8, 9.6, 12, 15, 18, 20, 21, 22.5];
const later = (by: 1 | -1) => {
  const { hour } = world.get(),
    at = by > 0 ? HOURS.findIndex((h) => h > hour + 0.01) : HOURS.findLastIndex((h) => h < hour - 0.01);
  world.set({ hour: HOURS[at < 0 ? (by > 0 ? 0 : HOURS.length - 1) : at] });
};
input.on("later", () => later(1));
input.on("earlier", () => later(-1));
input.on("season", () => world.set({ month: (world.get().month % 12) + 1 }));
input.on("jump", walker.jump);
input.on("crouch", walker.crouches);
input.on("bail", walker.bail);
clockwork();

const touched = touches(),
  SELDOM = 600_000;
for (const kind of ["pointerdown", "keydown", "wheel", "touchstart"])
  addEventListener(kind, touched.touch, { capture: true, passive: true });
addEventListener(
  "pointermove",
  (e) => {
    if (e.movementX || e.movementY) touched.touch();
  },
  true,
);
if (handheld) staysOn(touched.quiet);
const mine = new Set(
  [...document.querySelectorAll("script[src], link[href]")].map(
    (e) => e.getAttribute("src") ?? e.getAttribute("href") ?? "",
  ),
);
if (!still) {
  const address = arrived(location.search);
  if (address !== null) history.replaceState(null, "", location.pathname + address);
  let line: EventSource | null = null;
  const listen = () => {
    if (PUBLIC) return;
    line?.close();
    line = new EventSource(aside("/news", location));
    for (const name of ["fresh", "build"]) line.addEventListener(name, () => check());
  };
  const playing = (): boolean =>
    world.get().game !== "none" || walker.pose().ride !== null || !!walker.trip() || takes.law.leaves() > 0;
  setInterval(() => {
    newer.calm(!playing());
  }, 1000);
  const newest = upToDate({
    mine,
    ask: async () => {
      const r = await fetch("/", { cache: "no-store", signal: AbortSignal.timeout(4000) });
      return r.ok ? r.text() : "";
    },
    may: () =>
      unseen({
        hidden: document.hidden,
        quiet: touched.quiet(),
        playing: playing(),
        later: newer.get().later,
        held: handheld && curtain.phase === "open",
      }),
    waits: newer.wait,
    asked: () => newer.get().asked,
    reload: () => {
      if (handheld) renewed();
      moveOn(
        () => !newer.get().asked && tell.writing(),
        (step) => {
          console.warn("update:", step);
          void live.send(faultOf(`update: ${step}`, buildOf(mine)));
        },
      );
    },
    stillHere: () => {
      window.stop();
      listen();
      live.follow();
    },
  });
  const check = (): void => {
    if (newer.get().asked || !tell.writing()) void newest();
  };
  newer.on(() => {
    if (newer.get().asked) check();
  });
  listen();
  setInterval(check, PUBLIC ? SELDOM : 5000);
  /** Not all at once, and a moment later, because a release takes some seconds to be everywhere. */
  onRelease(() => {
    setTimeout(check, 5000 + Math.random() * 25000);
  });
  for (const back of ["focus", "pageshow", "visibilitychange"])
    addEventListener(back, PUBLIC ? seldom(check, SELDOM) : check);
  addEventListener("pagehide", () => {
    if (!left.now) sessionStorage.setItem("me", JSON.stringify(me));
  });
}
addEventListener(
  "pagehide",
  () => {
    beat.stop();
    if (!still && !left.now && curtain.phase === "open") {
      paint(performance.now());
      cover.keep(shot());
    }
    empty([blocks, [...scene.children]], (o) => ("isMaterial" in o ? renderer.properties.get(o) : null));
    scene.clear();
    renderer.dispose();
    beat.surface.width = beat.surface.height = 1;
  },
  { once: true },
);
addEventListener("pageshow", ({ persisted }) => {
  if (persisted) location.reload();
});
/** When the browser takes the graphics back, the pictures are gone for good: they were let go once they lay on the chip, and all would stand there as dark shapes. So the page opens again where he was, and if he was looking at it, with a smaller city. */
const LOST = 700,
  again = (): void => {
    if (document.hidden) document.addEventListener("visibilitychange", () => location.reload(), { once: true });
    else location.reload();
  };
renderer.domElement.addEventListener("webglcontextlost", () => {
  if (handheld) blinded();
  if (handheld && !document.hidden) shrinks();
  window.setTimeout(again, LOST);
});

const paint = (now: number, longer = 1): void => {
  if (!me.indoors && spring?.at !== null) extras.neon?.now?.reflect(camera);
  const town = (eye: THREE.PerspectiveCamera) => {
    seen.render(scene, eye, now, longer);
  };
  if (indoor) indoor.draw(town);
  else town(camera);
};
const small = document.createElement("canvas"),
  pen = small.getContext("2d"),
  WIDE = 1600,
  KEPT = 20_000,
  /** Metres from where the last picture was taken: reading it back holds Safari up for 100 ms, so standing still needs no second one. */ ELSEWHERE = 60;
let shoot = Infinity,
  stood = { x: Infinity, y: 0 };
/** The frame that has just been drawn, as a small picture for the loading screen. */
const shot = (): HTMLCanvasElement => {
  const { width, height } = beat.surface;
  Object.assign(small, { width: WIDE, height: Math.round((WIDE * height) / width) });
  pen?.drawImage(beat.surface, 0, 0, small.width, small.height);
  return small;
};
saves.sees({
  picture: () => {
    paint(performance.now());
    return shot();
  },
  me,
  place: () => see("place") || "Ottawa",
  money: () => money(purse.get().money, past()),
});
const calmly = rests();
let rest = true,
  street = "",
  ahead = 0,
  lifted = Infinity,
  nearby = 0,
  placed = false,
  awake = 0,
  told = 0,
  before = 0,
  clock = 0,
  count = 0,
  slow = 0;
const townAt = (x: number, y: number) =>
  cellsWithin(x, y, NEAR, CELL).every(([i, j]) => !sourced(i, j) || city.failed(i, j) || doors.ready(i, j) > 0);
/** Metres from which a jump to a place that does not stand yet goes behind the loading screen. */
const LONG = 500,
  /** So far from the walls of the hall he is not in it, whatever brought him there. */ STRAYS = 20;
const hide = (to: { x: number; y: number }): void => {
  if (curtain.phase !== "open") return;
  paint(performance.now());
  cover.close(shot(), to);
  curtain = closed(performance.now());
  lifted = shoot = Infinity;
};
const leave: typeof walker.leave = (x, y, down = true, more = {}) => {
  const open = curtain.phase === "open";
  if (open && (Math.hypot(x - me.x, y - me.y) < LONG || townAt(x, y))) {
    walker.leave(x, y, down, more);
    return;
  }
  hide({ x, y });
  me.indoors = null;
  walker.put(x, y, { ...more, lift: more.lift ?? (down ? 0 : me.lift) });
};
/** Into a room of a hall, however far away: behind the loading screen he comes to its front door, and from there into the room. */
const arrive = (to: Stand): void => {
  const { x, y } = justice.stepsOf(to.hall) ?? to;
  hide({ x, y });
  me.indoors = null;
  walker.put(x, y, {
    then: () => {
      indoor?.admit(to);
      if (to.look !== null) walker.turn(to.look);
    },
  });
};
const ui = chrome({
  me,
  still,
  tiles: blocks,
  busy: city.busy,
  decks,
  go: leave,
  enter: walker.enter,
  arrive,
  there: (x, y) => (land.at(x, y) !== undefined ? true : !land.coming(x, y) && (beyond.now?.there(x, y) ?? false)),
  mall: halls,
  house: () => (inDoors() ? (indoor?.at() ?? null) : null),
  clearSpot: land.clearSpot,
  solid: land.solid,
  turn,
  tour: walker.trip,
  speed: walker.speed,
  limit: () =>
    engined(world.get().ride) && me.lift < 1 && me.indoors === null && me.dream < 0.5 && !past()
      ? (wheels.now?.limit(me.x, me.y) ?? null)
      : null,
  street: () => walker.indoors()?.label(walker.eye() ?? 0) ?? put.books.named(me.x, me.y) ?? street,
  roads: ways,
  shown: () => curtain.phase === "open",
  share: () => curtain.share,
});
known.catch(() => ui.broken());
const probe = probing({ asked: ask.has("probe"), minds: lean && !still });
const sorts = kinds(scene);
addEventListener("lacks", (e) => {
  const step = String((e as CustomEvent).detail);
  probe.wish(step);
  sorts.leave(step.startsWith("kind ") ? step.slice(5) : "");
  if (step === "kinds") document.body.dataset.kinds = JSON.stringify(sorts.list().slice(0, 40));
});
const nerd = stats(renderer, () => ({
    blocks: blocks.size,
    growing: city.busy.size,
    built: city.took(),
    fronts: [...blocks.values()].filter((t) => t.fronts?.group).length,
    x: me.x,
    y: me.y,
    height: (walker.eye() ?? 0) + me.lift,
    speed: walker.speed(),
    scale: sharp,
    finished: beat.finished(),
  })),
  log = report(renderer, still, buildOf(mine), probe.told),
  start = performance.now();
input.on("stats", nerd.cycle);
if (still)
  Object.assign(window, {
    lab: Object.assign(lab, {
      alarm,
      justice,
      shops: () => indoor?.shops() ?? [],
      now: () => uni.uT.value,
      happen,
      onHappen,
      knocks: () => knocks,
      street: () => stuff.now,
      crashed,
      loads: () => loads,
      traffic: () => wheels.now,
      people: () => crowd.now,
      takes,
      renderer,
      scene,
      mall: halls,
      homes,
      tiles: blocks,
      camera,
      THREE,
      hit,
      pointer,
      beat,
      me,
      land,
      floor,
      solid: land.solid,
      wallAt,
      trip: walker.trip,
      walker,
      turn: walker.turn,
      drowned: walker.drowned,
      world,
      cast: shadows.drawn,
      sunWay,
      frost,
      seen,
    }),
  });

/** What has to stand around him before the city is shown. Everything else may still arrive, but farther away. */
/** Parts whose absence would look broken near him. Everything else comes when it is ready. */
const HOLD: ReadonlySet<string> = new Set(
  lean && !me.dream
    ? ["beyond", "sights", "stuff", "canal", "rinks", "crowd", "wheels"]
    : ["beyond", "sights", "stuff", "drawn", "canal", "rinks", "crowd", "wheels"],
);
const needed = (): Part[] => {
  const comes = ([i, j]: [number, number]) => sourced(i, j) && !city.failed(i, j),
    near = cellsWithin(me.x, me.y, NEAR, CELL),
    cells = near.filter(comes),
    all = cells.length,
    standing = cells.map(([i, j]) => blocks.get(`${i},${j}`)).filter((b) => b !== undefined);
  const count = (name: string, good: (b: Block) => boolean): Part => ({
    name,
    all,
    done: standing.filter(good).length,
  });
  const i = Math.floor(me.x / CELL),
    j = Math.floor(me.y / CELL);
  const underfoot =
    sourced(i, j) && !city.failed(i, j) ? doors.ready(i, j) === 1 : (beyond.now?.there(me.x, me.y) ?? false);
  return [
    { name: "street underfoot", all: 1, done: Number(underfoot), essential: true },
    { name: "blocks", all, done: standing.length },
    count("shown", (b) => doors.ready(b.i, b.j) > 0),
    count("houses", (b) => homes.state(b.i, b.j) !== "making"),
    count("paving", (b) => paved?.ready(b.i, b.j) ?? !cityOf(world.get().style).paving),
    count("shop fronts", (b) => !lacksFronts(b, me.x, me.y)),
    ...[...systems]
      .filter(([name]) => HOLD.has(name) || (name === "mall" && inDoors() && !indoor?.elsewhere()))
      .map(([name, done]) => ({
        name,
        all: 1,
        done: Number(done),
        essential: name === "crowd" || (name === "mall" && inDoors()),
      })),
    ...(indoor?.elsewhere() ? [{ name: "hall", all: 1, done: Number(indoor.at()?.ready() ?? false) }] : []),
    { name: "plants", all: 1, done: Number(grown) },
    ...(gpu ? [gpu.shaders(scene, camera)] : []),
    { name: "last pieces", all: 1, done: Number(doors.coming(NEAR) === 0) },
  ];
};
let pictureAt = Infinity,
  pavedAsked = false,
  treesAsked = false,
  physicsAsked = false;
const quiet = (): boolean =>
  curtain.phase === "open" &&
  performance.now() - pictureAt > limits.afterPictureMs &&
  rest &&
  !document.hidden &&
  !constrained();
const background = quietWork(quiet);
const helipads = helis.flatMap(({ places, cities }) => places.map(([lng, lat]) => ({ at: toLocal(lng, lat), cities })));
const aircraft = new Set(AIRCRAFT.map((row) => row.says));
const trails = demand("trail cells", () =>
  json<TrailCells>("/data/trail-cells.json").then(({ pistes, rolls }) => ({
    pistes: new Set(pistes),
    rolls: new Set(rolls),
  })),
);
const coast = demand("beach locations", () => json<Sands>("/models/far/beaches-1.json"));

const optional = (ahead: { x: number; y: number }, look: (x: number, y: number) => number): void => {
  const { style, game, ride } = world.get(),
    wheelPage = see("wheel")?.page;
  const slots = wheelPage === undefined ? [] : wheelPages[wheelPage].slots;
  const flying = slots.some(({ set, found }) => set?.fly === "jet" || found?.some((make) => aircraft.has(make)));
  const skating = slots.some(({ set }) => set?.ride === "skis" || set?.ride === "inline");
  const nearbyAir =
    look(...FIELD) < limits.airfieldNear ||
    fighters.some(([x, y]) => look(x, y) < limits.helipadNear) ||
    helipads.some(({ at: [x, y], cities }) => among(cities, style) && look(x, y) < limits.helipadNear);
  if (!past() && (jet.now || nearbyAir || me.lift > limits.cabinHeight || flying)) void flights.ask();
  if (gameOf(game).needs.includes("animals")) void animals.ask();
  if (ride === "skis" || ride === "inline" || skating) void groomed.ask();
  if (inDoors() || curtain.phase !== "open" || (spare && !tablet.eagerOptional)) return;
  const byWater = [me, ahead].some(({ x, y }) =>
    [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([a, b]) => land.wet(x + a * limits.wildNear, y + b * limits.wildNear) !== null),
  );
  if (!animals.asked && (byWater || animalsAt.homes.some(({ at: [x, y], r }) => look(x, y) < r + limits.wildNear)))
    void animals.ask();
  if (!coast.asked) void coast.ask();
  if (
    !sands.asked &&
    (coast.now?.beaches.some(({ x, y }) => look(x, y) < limits.beachNear) ||
      coast.now?.nets.some(([x, y]) => look(x, y) < limits.pistesNear))
  )
    void sands.ask();
  if (!land.at(me.x, me.y) && !land.coming(me.x, me.y)) void gardens.ask();
  if (me.tilt > 0.55 && !past() && !flights.asked) background(flights.ask);
  if (!groomed.asked) {
    if (PUBLIC && !trails.asked) void trails.ask();
    const { month } = world.get(),
      snowy = day.air().snow > 0.35;
    const cells = trails.now && (snowy ? trails.now.pistes : month >= 5 && month <= 10 ? trails.now.rolls : null);
    if (cells && [me, ahead].some(({ x, y }) => trailsNear(cells, x, y, limits.pistesNear))) void groomed.ask();
    else if (!PUBLIC && (snowy || (month >= 5 && month <= 10))) background(groomed.ask);
  }
};
const survey = (): void => {
  city.grow(rest);
  put.books.settle(city.again);
  for (const g of sunk) g.visible = !past();
  const [vx, vy] = walker.drift(),
    ahead = { x: me.x + vx * limits.lookAheadSeconds, y: me.y + vy * limits.lookAheadSeconds };
  const target = walker.trip() ?? ahead;
  const look = (x: number, y: number): number =>
    Math.min(Math.hypot(x - me.x, y - me.y), constrained() ? Infinity : Math.hypot(x - target.x, y - target.y));
  sights.now?.[0].show(put.books.hidden, (mark) => past(mark.mx, mark.my) && missing(mark), {
    fine: curtain.phase === "open" && detailLevel() !== "low",
    spread: quiet(),
    look,
  });
  optional(target, look);
  sights.now?.[0].firm(land.height);
  tall.settle(me.x, me.y, (land.height(me.x, me.y) ?? 0) + me.lift);
  put.step((x, y) => levelAt(floor, x, y));
  props.show(me.x, me.y, me.lift);
  if (!placed && !land.coming(me.x, me.y)) {
    placed = true;
    if (!inDoors() && me.lift < 3 && (fresh ? !roomy(land.solid, me.x, me.y) : land.solid(me.x, me.y)))
      [me.x, me.y] = land.clearSpot(me.x, me.y);
  }
  ui.tick();
  tell.look();
  sights.now?.[2].show(me.x, me.y);
  for (let k = 0; k < (curtain.phase === "open" ? 1 : 9); k += 1) {
    ageing();
    homes.show(stand(), me.x, me.y, me.lift);
  }
  nordics?.show(me.x, me.y, me.lift);
  paved?.show();
  stuff.now?.step();
  city.forget();
  const budget = { left: curtain.phase === "open" ? 1 : 4 };
  nearby = 0;
  let airTile: Block | undefined,
    best = quality().reach;
  const dx = Math.cos(me.look),
    dy = Math.sin(me.look),
    spread = quiet();
  if (spread)
    for (const tile of blocks.values()) {
      if (tile.fine) continue;
      const x = tile.i * CELL + HALF,
        y = tile.j * CELL + HALF,
        distance = look(x, y);
      if (distance < best && (x - me.x) * dx + (y - me.y) * dy > -HALF) {
        best = distance;
        airTile = tile;
      }
    }
  for (const t of blocks.values()) {
    tend(t, Math.hypot(t.i * CELL + HALF - me.x, t.j * CELL + HALF - me.y, me.lift), me, {
      solid: land.solid,
      covers: sights.now?.[2].covers ?? (() => false),
      fronts: homes,
      budget,
      airAhead: t === airTile || (!constrained() && look(t.i * CELL + HALF, t.j * CELL + HALF) < limits.airAhead),
    });
    nearby += t.group.children.length;
  }
  if (past()) aged.now?.up.forEach(hang);
  if (!treesAsked && standingTrees()) {
    background(() => {
      treesAsked = true;
      return fineTrees(scene);
    });
  } else if (!pavedAsked) {
    background(() => {
      pavedAsked = true;
      return stonework();
    });
  } else if (!physicsAsked && (!spare || tablet.warmPhysics)) {
    background(() => {
      physicsAsked = true;
      tumbling.warm();
    });
  } else {
    background(() => {
      city.grow(rest, true);
    });
  }
};
const standingTrees = (): boolean =>
  shown().some(({ grove }) => grove.count > 0 && Math.hypot(grove.x - me.x, grove.y - me.y) < limits.airNear);
const fit = (): void => {
  if (camera.aspect === innerWidth / innerHeight) return;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
const find = (now: number): void => {
  if (now > told) {
    told = now + 300;
    street = (past() ? formerlyAt : streetAt)(ways(), me.x, me.y);
  }
};
let recent: Frames[] = [],
  offered = false,
  spikes = 0,
  sampled = detailChoice();
const resetFrames = (): void => {
  recent = [];
  count = slow = spikes = 0;
};
document.addEventListener("visibilitychange", resetFrames);
const measure = (raw: number): void => {
  const choice = detailChoice(),
    running = !document.hidden && !see("sizing") && see("sheet") === "none" && !see("wheel") && clock - lifted > 6;
  if (choice !== sampled || !running) {
    sampled = choice;
    resetFrames();
  }
  if (running) {
    count += 1;
    slow += raw;
    if (raw > spikeAt(beat.rate())) spikes += 1;
    if (count === 45) {
      const fps = 45000 / slow,
        rate = fair(fps, beat.rate(), beat.held());
      if (!still && choice === "automatic") {
        watching(rate, slow / 1000);
        eyes = judge(eyes, rate, slow / 1000, most, least);
      } else if (!still && !offered && (choice === "medium" || choice === "high")) {
        recent = frameHistory(recent, { fps: rate, seconds: slow / 1000, spikes });
        if (needsOffer(recent)) {
          offered = true;
          note(
            {
              symbol: "",
              says: "The game is running slowly. Lower the detail?",
              accept: () => ease.set({ detail: "automatic" }),
            },
            15_000,
          );
        }
      }
      document.body.dataset.fps = fps.toFixed(0);
      count = slow = spikes = 0;
    }
  }
  const next = pixels();
  if (next !== sharp) {
    sharp = next;
    renderer.setPixelRatio(halved ? sharp / 2 : sharp);
  }
  Object.assign(document.body.dataset, {
    detail: detailLevel(),
    tiles: shown().length,
    calls: renderer.info.render.calls,
    tris: renderer.info.render.triangles,
    shapes: renderer.info.memory.geometries,
    pictures: renderer.info.memory.textures,
  });
};
MeshoptDecoder.useWorkers(spare ? tablet.workers : 2);
const rounds = new URLSearchParams(location.search).get("sweep"),
  broom = rounds === "off" ? null : sweep(Number(rounds) * 1000 || undefined);
if (broom) Object.assign(window, { broom });
city.grow();
/** Seconds that pass at once behind the curtain, so that nothing is still rising or fading when it opens. */
const SETTLED = 4,
  AT_ONCE = 10,
  UPLOAD = 18;
/** Safari allows sound only after a finger, a click or a key, and never after a button of a controller. On a tablet the one tap may come while the city loads, so it counts from the start. */
const hears = (): void =>
  wakes((yes) => {
    if (see("mute") === yes && (yes || curtain.phase === "open")) show("mute", !yes);
  });
if (handheld) hears();
const reveal = (raw: number, now: number): void => {
  const { phase } = curtain;
  if (phase === "open") return;
  curtain = unveil(curtain, now, raw, needed());
  if (phase === "work" && curtain.phase !== "work") ahead += SETTLED;
  if (curtain.phase !== "open") return;
  lifted = clock;
  resetFrames();
  performance.mark("open");
  pictureAt = now;
  if (!handheld) hears();
  window.setTimeout(() => {
    show("mute", deaf());
  }, 2500);
  shoot = now + KEPT / 2;
  if (!curtain.missing.length) return;
  const lacking = `opened without ${[...curtain.missing, ...doors.lacking(NEAR)].join(", ")}`;
  console.warn(lacking);
  if (!still && !navigator.webdriver) void live.send(faultOf(lacking, buildOf(mine)));
};
const prepare = (raw: number, dt: number, now: number): void => {
  const from = performance.now();
  while (drain(1, Infinity) && performance.now() - from < UPLOAD);
  log.part("load");
  heaven.tick(uni.uT.value);
  day.shift(dt, now);
  input.read(still);
  walker.step(dt);
  fit();
  find(now);
  survey();
  log.part("city");
  if (inDoors())
    safe(
      "mall",
      () => {
        indoor?.step(dt, walker.eye() ?? 0, 0, []);
      },
      undefined,
    );
  beyond.now?.step(AT_ONCE, shown(), null, doors.ready, true);
  log.part("beyond");
  doors.step(raw, city.busy.keys(), grown, homes.state);
  log.part("gate");
  reveal(raw, now);
  clock += dt;
};
emotes.begin({
  pose: walker.pose,
  turn: walker.turn,
  push: (dx, dy) => {
    site.view?.push(dx, dy);
  },
  crowd: () => crowd.now,
  rides: () => wheels.now?.rides ?? [],
});
witness.begin({ crowd: () => crowd.now ?? null, solid: land.solid, serves: takes.law.is });
watchers.begin(() => crowd.now ?? null);
if (!still)
  discover({
    me,
    day: () => date().day,
    calm: () => world.get().game === "none" && !takes.law.leaves() && !walker.trip() && me.lift < 3,
  });
remarks.begin({
  crowd: () => crowd.now ?? null,
  calm: () =>
    world.get().game === "none" &&
    !takes.law.leaves() &&
    !walker.trip() &&
    !walker.seated() &&
    [null, "walk", "skates", "board"].includes(walker.pose().ride) &&
    me.lift < 3,
});
aftermath.begin({
  crowd: () => crowd.now ?? null,
  serves: takes.law.is,
  push: (dx, dy) => {
    site.view?.push(dx, dy);
  },
  covers: () => [
    ...(wheels.now?.parked ?? []).filter((p) => p.car),
    ...(wheels.now?.rides ?? []).filter((r) => r.fleet === "cars" && r.v < 0.3),
  ],
  up: takes.rises,
  high: takes.high,
  falls: tumbling.falls,
  wakes: tumbling.wakes,
});
listens();
const talk = murmur(),
  band = music(),
  stage = stagehand(),
  din = rumbles(),
  hisOwn = own(),
  breath = airs({
    wet: (x, y) => land.wet(x, y) !== null,
    green: (x, y) => soil.under(x, y) === "bare",
    lamp: () => extras.neon?.now?.close(me.x, me.y) ?? Infinity,
  }),
  CYCLES = new Set<string>(["bike", "ebike", "cargo"]);
/** What gives way to him in the streets, and the signal of his ride. */
const knocks = crashes({
  things: () => stuff.now,
  pose: walker.pose,
  body: takes.body,
  level: (x, y) => levelAt(floor, x, y),
  out: () => !inDoors() && me.lift < 1.6 && !walker.trip() && !walker.pose().fly && !walker.seated(),
  rams: walker.rams,
  dims: (spots) => {
    wheels.now?.dims(spots);
  },
  scene,
  throws: tumbling,
  warm: (things) => site.view!.warm(things),
  blocks: stand,
  homes: () => homes.up,
  fronts: () => indoor?.glass() ?? [],
  ray,
});
powers.blows = (from, look) => {
  knocks.blown(from, look);
};
shelter.now = () => {
  const him = walker.pose();
  return him.ride || inDoors()
    ? null
    : {
        him,
        between: {
          walls: walker.walls(),
          cars: boxesOf(
            [...(wheels.now?.rides ?? []).filter((r) => r.fleet !== "bikes"), ...halted(), ...(buses.now?.rides ?? [])],
            him,
          ),
          struck: (from, way, reach) => knocks.struck(from, way, reach),
        },
      };
};
/** What the working trucks let go when he holds the signal. */
const loads = loading({
  scene,
  pose: walker.pose,
  out: () => !inDoors(),
  world: tumbling,
  ready: () => tumbling.now().ready,
  level: (x, y) => levelAt(floor, x, y),
  crashed,
  body: takes.body,
  rams: walker.rams,
  spills: takes.spills,
  meets: takes.rolled,
  tips: takes.tipped,
  peace: atPeace,
  warm: (things) => {
    void site.view!.warm(things);
  },
  others: () => [...(wheels.now?.rides ?? []), ...(wheels.now?.stands() ?? []), ...(buses.now?.rides ?? [])] as Other[],
  people: () => crowd.now?.people ?? [],
});
const calls = calling({
  scene,
  pose: walker.pose,
  gong: () => {
    const on = walker.aboard();
    return on?.ringing ? null : (on?.rings ?? null);
  },
  boat: () => {
    const his = canal.now?.his();
    return his?.model === "police-boat" ? { model: his.model, ...his.now() } : null;
  },
  crowd: () => crowd.now,
  street: () => wheels.now,
  load: loads.load,
});
/** What falls is reckoned by the physics, which is fetched when the city stands. */
tumbling.begins({
  height: (x, y) => levelAt(floor, x, y) ?? 0,
  walls: (x, y) => wallsNear(walker.walls(), x, y, (levelAt(floor, x, y) ?? 0) + 0.5),
  posts: land.posts,
  wet: openWater,
  splashes: ripples.splash,
  free: (x, y) => !land.solid(x, y) && !walker.drowned(x, y),
  wheeled: () => [wheels.now?.rides ?? [], buses.now?.rides ?? [], frost.small(), halted()],
  his: () => {
    const { ride, x, y, z, face, goes } = walker.pose(),
      body = ride ? takes.body(ride) : null;
    return ride && body?.steel
      ? {
          ...(loads.hull() ?? { of: walker, model: ride }),
          x,
          y,
          z,
          face,
          vx: goes.x,
          vy: goes.y,
          front: body.front,
          rear: body.rear,
          wide: body.wide,
          heavy: weightOf(ride),
        }
      : null;
  },
});
/** Everything that lives, in the order it moves. What is `out` of doors rests while he is inside. */
const LIFE: readonly { name: string; out: boolean; part: (dt: number, out: boolean) => void }[] = [
  {
    name: "mall",
    out: false,
    part: (dt) => {
      indoor?.step(dt, walker.eye() ?? 0, walker.speed(), crowd.now?.people ?? []);
    },
  },
  {
    name: "seats",
    out: true,
    part: () => {
      seats.now?.step();
      onBenches.now?.();
    },
  },
  {
    name: "flags",
    out: true,
    part: () => {
      flags.now?.step();
    },
  },
  {
    name: "drawn",
    out: true,
    part: (dt) => {
      drawn.now?.step(dt);
    },
  },
  {
    name: "painted",
    out: true,
    part: (dt) => {
      painted.now?.step(dt);
    },
  },
  {
    name: "groomed",
    out: true,
    part: (dt) => {
      groomed.now?.step(dt);
    },
  },
  {
    name: "canal",
    out: true,
    part: (dt) => {
      canal.now?.(dt, uni.uT.value);
    },
  },
  {
    name: "crossed",
    out: true,
    part: (dt) => {
      crossed.now?.step(dt);
    },
  },
  {
    name: "events",
    out: true,
    part: () => {
      if (curtain.phase === "open") feasts.now?.(uni.uT.value);
    },
  },
  {
    name: "lights",
    out: true,
    part: () => {
      if (curtain.phase === "open") beams.now?.(uni.uT.value);
    },
  },
  {
    name: "band",
    out: true,
    part: () => {
      if (curtain.phase === "open") pipers.now?.step(uni.uT.value);
    },
  },
  {
    name: "rinks",
    out: true,
    part: (dt) => {
      rink.now?.(dt, uni.uT.value);
    },
  },
  {
    name: "courts",
    out: true,
    part: (dt) => {
      sport.now?.(dt, uni.uT.value);
    },
  },
  {
    name: "pitches",
    out: true,
    part: (dt) => {
      field.now?.(dt, uni.uT.value);
    },
  },
  {
    name: "play",
    out: false,
    part: (dt, out) => {
      play.step(dt, out);
    },
  },
  {
    name: "takes",
    out: false,
    part: (dt, out) => {
      takes.step(dt, out);
    },
  },
  {
    name: "calls",
    out: false,
    part: (dt, out) => {
      calls.step(out);
    },
  },
  {
    name: "sitting",
    out: false,
    part: (dt) => {
      sitting.step(dt);
    },
  },
  {
    name: "powers",
    out: true,
    part: (dt) => {
      tells(
        dt,
        input.layers.every((l) => l === "base"),
      );
    },
  },
  {
    name: "shops",
    out: false,
    part: (dt) => {
      shops.step(dt);
    },
  },
  {
    name: "bars",
    out: false,
    part: (dt) => {
      bars.step(dt);
    },
  },
  {
    name: "emotes",
    out: false,
    part: (dt) => {
      emotes.step(dt);
    },
  },
  {
    name: "witness",
    out: true,
    part: () => {
      witness.step();
    },
  },
  {
    name: "falls",
    out: true,
    part: (dt) => {
      if (crowd.now) tumbling.joins(crowd.now);
      crashed.step();
      tumbling.step(dt);
      loads.step(dt);
      ripples.step(me);
    },
  },
  {
    name: "wild",
    out: true,
    part: (dt) => {
      animals.now?.step(dt);
    },
  },
  {
    name: "crowd",
    out: true,
    part: (dt) => {
      crowd.now?.step(dt);
    },
  },
  {
    name: "music",
    out: false,
    part: (_, out) => {
      const { style, hour, month } = world.get();
      stage({
        x: me.x,
        y: me.y,
        look: me.look,
        month: Math.round(month),
        day: date().day,
        hour,
        style: past() || !cityOf(style).events ? null : me.dream > 0.5 ? SOLAR : TODAY,
        out: out && !walker.indoors(),
      });
      band({ style, leaves: takes.law.leaves() });
    },
  },
  {
    name: "talk",
    out: true,
    part: (dt) => {
      talk(dt, indoor?.aloft() ? [] : (crowd.now?.people ?? []), heard(me.x, me.y));
    },
  },
  {
    name: "wheels",
    out: true,
    part: (dt) => {
      wheels.now?.step(dt);
    },
  },
  {
    name: "alarms",
    out: true,
    part: () => {
      rung(uni.uT.value);
    },
  },
  {
    name: "buses",
    out: true,
    part: (dt) => {
      buses.now?.step(dt);
    },
  },
  {
    name: "own",
    out: false,
    part: () => {
      const { ride } = world.get();
      hisOwn({
        ride,
        speed: walker.speed(),
        ice: walker.onIce(),
        stop: walker.pose().stop,
        x: me.x,
        y: me.y,
        look: me.look,
        ramps: inDoors() ? (halls()?.plan.ramps ?? null) : null,
        level: me.indoors ?? 0,
      });
    },
  },
  {
    name: "din",
    out: true,
    part: (dt) => {
      const { ride } = world.get(),
        speed = walker.speed();
      din(dt, [wheels.now?.rides ?? [], buses.now?.rides ?? []], {
        x: me.x,
        y: me.y,
        look: me.look,
        past: past(),
        dream: me.dream > 0.5,
        snow: uni.uSeason.value.x,
        bike: CYCLES.has(ride) ? { speed, pedals: input.stick("walk")[1] > 0.1 } : null,
        cart: ride === "carriage" ? { x: me.x, y: me.y, v: speed, dx: Math.cos(me.look), dy: Math.sin(me.look) } : null,
        paved: (x, y) => deckAt(x, y) !== null,
      });
    },
  },
  {
    name: "air",
    out: true,
    part: (dt) => {
      lies.snow = uni.uSeason.value.x;
      const { hour, month, style } = world.get(),
        { snow, snowing, rain, bare } = day.air();
      breath(dt, {
        x: me.x,
        y: me.y,
        look: me.look,
        lift: me.lift,
        hour,
        month: Math.round(month),
        snow,
        snowing,
        rain,
        bare,
        people: flow("people"),
        city: me.dream > 0.5 ? SOLAR : atPoint(style, past()),
      });
    },
  },
  {
    name: "flights",
    out: true,
    part: (dt) => {
      flights.now?.step(dt);
    },
  },
];
const safe = fuses(reportError),
  FLAT = new THREE.MeshBasicMaterial({ color: 0x8899aa });
const backdrop = behind(),
  PAGES = ["none", "world", "player"];
let halved = false,
  tiny = false;
gifts();
world.on(() => {
  backdrop.stirs(performance.now());
});
beat.start(renderer, (now) => {
  const paged = curtain.phase === "open" && !PAGES.includes(see("sheet"));
  /** Behind the wheel the world nearly stands still, and a band that plays at that speed is no music. */
  behindDoor(paged || see("wheel") !== null);
  /** His hands are read in every picture, also while the city stands still: else a short press on a controller is lost. */
  if (!(paged && dusk.wants()) && backdrop.rests(now, paged, dusk.pictured())) {
    before = now;
    input.read(still);
    if (count || recent.length) resetFrames();
    return;
  }
  const began = performance.now();
  nerd.begin();
  log.begin();
  const raw = now - before,
    runs = tempo.at(now / 1000),
    dt = Math.min(0.05, raw / 1000) * runs,
    calm = Math.min(dt, 0.1);
  before = now;
  ahead -= (raw / 1000) * (1 - runs);
  uni.uT.value = (now - start) / 1000 + ahead;
  if (curtain.phase === "work") {
    prepare(raw, dt, now);
    return;
  }
  probe.step(now / 1000, raw, curtain.phase === "open");
  if (probe.lacks("half") !== halved) {
    halved = !halved;
    renderer.setPixelRatio(halved ? sharp / 2 : sharp);
  }
  if (probe.lacks("tiny") !== tiny) {
    tiny = !tiny;
    renderer.setPixelRatio(tiny ? sharp / 12 : sharp);
  }
  scene.overrideMaterial = probe.lacks("flat") ? FLAT : null;
  rest = calmly(now, me.look);
  drain(24, doors.room(), doors.time(rest));
  log.part("load");
  heaven.tick(uni.uT.value);
  day.shift(dt, now);
  const { snow, snowing, rain, bare } = day.air();
  flakes(snowing, innerHeight * sharp);
  drops(rain);
  if (open)
    safe(
      "frost",
      () => {
        frost.step(snow, calm);
      },
      undefined,
    );
  pointer.glide(dt);
  wheel.step();
  safe(
    "knocks",
    () => {
      knocks.step(dt);
    },
    undefined,
  );
  walker.step(dt);
  if (!still && curtain.phase === "open") {
    const { ride, trips, stands, speed, drift, sits } = walker.pose();
    const p =
      ride && rows[ride].engine && !trips && !sits && stands && !walker.seated() ? { kind: ride, speed, drift } : null;
    driving.now = p;
    if (p?.kind === "car" && speed > 0) driving.seconds += dt;
    const { next, done } = sliding(driving.slide, p, dt);
    driving.slide = next;
    if (next?.fast && next.much > 0) driving.found = true;
    if (done) happen("drifted", done.kind, done.much);
  }
  play.eyes(camera);
  honours.step(now / 1000, { out: !walker.indoors(), snowing });
  touched.felt([...input.down, ...input.stick("look").map((v) => v.toFixed(1))].join(), walker.speed() > 0.2);
  person.now?.(dt, !walker.indoors());
  log.part("move");
  /** What he points with keeps its own time while the city runs slowly. */
  point(Math.min(0.05, raw / 1000));
  wave(dt, clock, now);
  safe(
    "neon",
    () => {
      layered("neon", now);
      lamps(now);
    },
    undefined,
  );
  safe(
    "old",
    () => {
      layered("old", now);
    },
    undefined,
  );
  const up = indoor?.aloft() ? (walker.eye() ?? 0) - (land.height(me.x, me.y) ?? 0) : 0,
    cast = shadows.step(
      now,
      walker.eye() ?? 0,
      `${bare.toFixed(1)} ${doors.tide()} ${blocks.size} ${nearby} ${roofsUp()} ${put.mark()} ${props.changed()} ${knocks.mark()} ${loads.mark()} ${gardens.now?.cells.size ?? 0} ${sands.now?.changed() ?? ""}`,
      up,
    ),
    out = indoor?.look(walker.eye() ?? 0) ?? true;
  if (probe.lacks("shade")) renderer.shadowMap.needsUpdate = false;
  fit();
  log.part("pointer");
  if (now > awake) {
    awake = now + 60;
    const hall = inDoors() && mall.now?.holds() ? mall.now : null;
    if (hall && !up && apart(hall.plan.outline, me.x, me.y) > STRAYS) {
      console.warn("he stood outside", hall.plan.name, me.x.toFixed(), me.y.toFixed());
      walker.put(me.x, me.y, { lift: 0 });
    }
    survey();
  }
  if (!probe.lacks("city")) {
    if (doors.open() && out)
      safe(
        "forest",
        () => {
          forest(
            camera,
            joined(
              shown().map((t) => (t.older ?? t).grove),
              gardens.now?.groves(),
            ),
            cast,
          );
        },
        undefined,
      );
    const eye = (walker.indoors() && !up) || lab.whole ? null : camera; // a check asks for the whole city, also what lies behind him
    doors.look(eye, cast);
    props.look(eye, cast);
    if (out)
      safe(
        "beyond",
        () => {
          beyond.now?.step(curtain.phase === "open" ? dt : AT_ONCE, shown(), walker.trip(), doors.ready, doors.open());
        },
        undefined,
      );
    if (out) {
      safe(
        "gardens",
        () => {
          gardens.now?.step(calm);
        },
        undefined,
      );
      safe(
        "beaches",
        () => {
          sands.now?.step(uni.uT.value);
        },
        undefined,
      );
    }
  }
  log.part("city");
  if (!probe.lacks("life"))
    for (const one of LIFE)
      if ((out || !one.out) && !((one.name === "crowd" || one.name === "wheels") && probe.lacks(one.name)))
        safe(
          one.name,
          () => {
            one.part(calm, out);
          },
          undefined,
        );
  log.part("people");
  const rush = walker.rush(),
    longer = 1 + (rush?.much ?? 0) * uni.uNight.value * 1.4;
  const clear = doors.step(raw, city.busy.keys(), grown, homes.state, rest);
  log.part("gate");
  if (clear && !probe.lacks("paint")) {
    sorts.hide();
    log.draw(() => {
      doors.watch(() => {
        paint(now, longer);
      });
    });
    sorts.back();
  }
  streaks(
    rush?.much ?? walker.gusts(),
    0.5 +
      Math.max(
        -0.35,
        Math.min(0.35, (-Math.tan(rush?.aside ?? 0) * 0.5) / (camera.aspect * Math.tan((camera.fov * Math.PI) / 360))),
      ),
  );
  if (paged && dusk.wants()) dusk.takes(renderer.domElement);
  cutting.drawn(now);
  tell.drawn();
  if (
    !still &&
    now > shoot &&
    curtain.phase === "open" &&
    walker.speed() < 0.2 &&
    !walker.trip() &&
    Math.hypot(me.x - stood.x, me.y - stood.y) > ELSEWHERE
  ) {
    shoot = now + KEPT;
    stood = { x: me.x, y: me.y };
    cover.remember(shot());
  }
  if (!still)
    meet(
      now / 1000,
      clear &&
        curtain.phase === "open" &&
        !paged &&
        !walker.indoors() &&
        !walker.trip() &&
        !probe.lacks("life") &&
        !probe.lacks("paint") &&
        !probe.lacks("crowd"),
      camera,
      walker.speed(),
      walker.walls(),
      crowd.now?.people,
      pipers.now?.rounds(),
    );
  log.part("draw");
  nerd.end();
  if (doors.open()) broom?.step(now);
  clock += dt;
  reveal(raw, now);
  if (curtain.phase === "open") measure(raw);
  find(now);
  backdrop.took(now, performance.now() - began);
});
