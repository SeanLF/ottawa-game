import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { cityOf, LISTED, type Scene } from "./base/city-styles/city.ts";
import { joined } from "./base/core/append-all.ts";
import { input } from "./base/core/controls.ts";
import { outdoorStep, peopleStep, type Step, stepIn, stepping } from "./base/core/frame-phases.ts";
import { missing } from "./base/core/load-failure.ts";
import { toLocal } from "./base/core/map-frame.ts";
import { around } from "./base/core/nearby-outlines.ts";
import { past } from "./base/core/old-city-check.ts";
import { way } from "./base/core/public-paths.ts";
import { ask, CELL, drain, HALF, lean, lifts, me, name, still, uni } from "./base/core/runtime-globals.ts";
import { assembly } from "./base/core/system.ts";
import { see } from "./base/core/ui-store.ts";
import { Marked, whileMarked } from "./base/core/versioned-map.ts";
import { world } from "./base/core/world-settings.ts";
import { gameOf } from "./base/core/world-state-schema.ts";
import { fuses } from "./base/drawing/circuit-breaker.ts";
import { probing } from "./base/drawing/probe.ts";
import { restyling } from "./base/drawing/restyle.ts";
import { kinds } from "./base/drawing/scene-inventory.ts";
import limits from "./base/idle-work/limits.json" with { type: "json" };
import { blinded, endings, falling, small as shrinks } from "./base/quality/crash-history.ts";
import { detailChoice, handheld, phone, spare, tablet } from "./base/quality/settings.ts";
import { sharpening } from "./base/quality/sharpness.ts";
import { hearing } from "./base/sound/ambient-sounds.ts";
import { listens } from "./base/sound/event-reactions.ts";
import { feet, steps as treads } from "./base/sound/footsteps.ts";
import { opensLab } from "./checks/lab.ts";
import { pageFiles, touching, updating } from "./interface/app/auto-update.ts";
import { shell } from "./interface/app/city-editing-setup.ts";
import { tell } from "./interface/app/feedback-form.ts";
import { sweep } from "./interface/app/periodic-check.ts";
import { bodiesOf } from "./interface/app/tap-target-names.ts";
import { curtaining } from "./interface/browser-page/curtain-control.ts";
import { opening } from "./interface/browser-page/curtain-opening.ts";
import { travelling } from "./interface/browser-page/fast-travel.ts";
import { framing } from "./interface/browser-page/frame-loop.ts";
import { chrome } from "./interface/browser-page/hud-mount.tsx";
import {
  afterwards as afterwardsAt,
  demand as demandOf,
  late as lateOf,
} from "./interface/browser-page/lazy-loading.ts";
import { needing } from "./interface/browser-page/load-requirements.ts";
import { cellsWithin, NEAR, readyAt } from "./interface/browser-page/loading-curtain.ts";
import { surveying, surveyor } from "./interface/browser-page/model-survey.ts";
import { buildOf } from "./interface/browser-page/new-build-check.ts";
import { asking } from "./interface/browser-page/on-demand-systems.ts";
import { report } from "./interface/browser-page/performance-report.ts";
import { stats } from "./interface/browser-page/performance-stats.ts";
import { pointing } from "./interface/browser-page/pointer-targeting.ts";
import { pictures } from "./interface/browser-page/render-pipeline.ts";
import { warming } from "./interface/browser-page/shader-warmup.ts";
import { leaving } from "./interface/browser-page/teardown.ts";
import { preparing } from "./interface/browser-page/world-preparation.ts";
import { loading } from "./interface/carried-loads/index.ts";
import { wheel } from "./interface/command-wheel/index.ts";
import * as dusk from "./interface/hud/backdrop-blur.ts";
import { cover } from "./interface/loading-screen/index.ts";
import { jet } from "./life/aircraft/parked-aircraft.ts";
import type { Other } from "./life/crashes/car-collisions.ts";
import { colliding } from "./life/crashes/collision-setup.ts";
import { crashes } from "./life/crashes/index.ts";
import { alarms } from "./life/damage/car-alarms.ts";
import { standing as halted } from "./life/damage/parked-damage.ts";
import { heard } from "./life/events/crowd-days/crowd-areas.ts";
import { events } from "./life/events/index.ts";
import { counters } from "./life/events/rib-fest/stall-counters.ts";
import { parade } from "./life/parades/index.ts";
import { aftermath } from "./life/people/aftermath.ts";
import { benches as sitters } from "./life/people/benches.ts";
import { bushes, within } from "./life/people/bushes.ts";
import { chillOf } from "./life/people/clothes.ts";
import { folk } from "./life/people/crowd.ts";
import { faces } from "./life/people/faces.ts";
import { footing } from "./life/people/footing.ts";
import { chill, loads as loads_, riding, signed, still as still_, uncovered } from "./life/people/port.ts";
import { peopling } from "./life/people/system.ts";
import { stands as levelAt } from "./life/people/walkability.ts";
import { dry } from "./life/people/walking-ground.ts";
import { falls, tumbling } from "./life/physics/city-physics-bridge.ts";
import { around as physical } from "./life/physics/nearby-colliders.ts";
import { doorAt, stairsOf, halls as stations, withHalls } from "./life/public-transport/concourse.ts";
import { transit } from "./life/public-transport/index.ts";
import { portals } from "./life/public-transport/station-entrances.ts";
import { bussing } from "./life/public-transport/system.ts";
import { motoring } from "./life/traffic/system.ts";
import { birds, driven, loose, others, swept, takers } from "./life/traffic/system-ports.ts";
import { traffic } from "./life/traffic/traffic.ts";
import { vehicleLamps } from "./life/traffic/vehicle-lamps.ts";
import { heft, share, weightOf } from "./life/traffic/vehicle-weight.ts";
import { surroundings } from "./life/wildlife/animal-senses.ts";
import { landmarks } from "./place/buildings/building-models/landmarks.ts";
import type { Neon } from "./place/buildings/cyberpunk/index.ts";
import { next } from "./place/buildings/cyberpunk/rules.ts";
import { embassies } from "./place/buildings/embassies/index.ts";
import { POLES } from "./place/buildings/emergency-stations/stations.ts";
import { houses } from "./place/buildings/houses/index.ts";
import { type Buildings, buildings } from "./place/buildings/interiors/hall-streaming.ts";
import { straying } from "./place/buildings/interiors/stray.ts";
import { ageing } from "./place/buildings/old-town/era-switch.ts";
import type { Old } from "./place/buildings/old-town/index.ts";
import { pierce, rooming } from "./place/buildings/passages/index.ts";
import type { Through } from "./place/buildings/passages/passage-openings.ts";
import { bridgeIndex, buildBridges } from "./place/ground/bridges/bridge-builder.ts";
import { type Deck, deckAt } from "./place/ground/bridges/bridge-decks.ts";
import { type Block, raze } from "./place/ground/city-blocks/block.ts";
import { growth } from "./place/ground/city-blocks/block-streaming.ts";
import { sourced } from "./place/ground/city-blocks/data-coverage.ts";
import { turns } from "./place/ground/city-blocks/frame-queue.ts";
import { ground } from "./place/ground/city-blocks/port.ts";
import { raising } from "./place/ground/city-blocks/raising.ts";
import { emptied } from "./place/ground/city-blocks/removed-buildings.ts";
import { scenery } from "./place/ground/city-blocks/scenery.ts";
import { gate } from "./place/ground/city-blocks/stream.ts";
import { rests } from "./place/ground/city-blocks/streaming-pace.ts";
import { terrain } from "./place/ground/city-blocks/terrain.ts";
import { during, shutAt } from "./place/ground/roads/road-closures.ts";
import { drives, walks } from "./place/ground/roads/road-network.ts";
import { formerly, formerlyAt, type Named, streetAt } from "./place/ground/roads/street-names.ts";
import { settle, stairAt, stairs } from "./place/ground/stairs/index.ts";
import { spiralAt } from "./place/ground/stairs/spiral-stairs.ts";
import type { Stair } from "./place/ground/stairs/stair-flight.ts";
import { dig, part, passages } from "./place/ground/underground/index.ts";
import type { Dug } from "./place/ground/underground/passages.ts";
import { beaches } from "./place/nature/beach/index.ts";
import { far } from "./place/nature/distance/index.ts";
import { sprout } from "./place/nature/plants/plants.ts";
import { daylight } from "./place/nature/sky/daylight.ts";
import { nextHour } from "./place/nature/sky/hour-steps.ts";
import { clockwork } from "./place/nature/sky/live-sky.ts";
import { casting } from "./place/nature/sky/shadow-casting.ts";
import { shade } from "./place/nature/sky/shadows.ts";
import { weather } from "./place/nature/sky/weather.ts";
import { waterside } from "./place/nature/water/boaters.ts";
import { openWater as openWaterAt } from "./place/nature/water/open-water.ts";
import { pondAt } from "./place/nature/water/skateway.ts";
import { marks as onWater } from "./place/nature/water/splash-render.ts";
import { winter } from "./place/nature/winter/winter.ts";
import { yards } from "./place/nature/yards/index.ts";
import { icecross } from "./place/sport/ice-cross/index.ts";
import { barred, frozen, iceAt } from "./place/sport/rinks/ice-sheets.ts";
import { rinks } from "./place/sport/rinks/index.ts";
import { day as date, days } from "./place/street/daily-schedule/index.ts";
import { terrace } from "./place/street/daily-schedule/patio-diners.ts";
import { lights as projections } from "./place/street/festive-lights/index.ts";
import { furniture } from "./place/street/furniture/index.ts";
import { placed as standing } from "./place/street/props/index.ts";
import { resting } from "./place/street/sitting/index.ts";
import { chalk } from "./place/street/street-art/chalk.ts";
import { murals } from "./place/street/street-art/murals.ts";
import { runaway } from "./place/street/street-life/runaway.ts";
import { witness } from "./place/street/street-life/witness.ts";
import { honours } from "./play/achievements/index.ts";
import { remarks } from "./play/character/costume-remarks.ts";
import { meet } from "./play/character/meeting-people.ts";
import { gifts } from "./play/character/reward-outfits.ts";
import { discover } from "./play/discoveries/index.ts";
import { engined } from "./play/drinking/drink-state.ts";
import { drinking } from "./play/drinking/index.ts";
import { emotes } from "./play/emotes/index.ts";
import { sky } from "./play/flying/balloon-controls.ts";
import { staging } from "./play/games/game-setup.ts";
import { games } from "./play/games/index.ts";
import { everyVehicle } from "./play/games/shared/vehicle-list.ts";
import { purse } from "./play/money/index.ts";
import { money } from "./play/money/rules.ts";
import { aimer } from "./play/player/aim.ts";
import { boxesOf, around as shelter } from "./play/player/cover.ts";
import { screened } from "./play/player/crouch.ts";
import { taken } from "./play/player/current-vehicle.ts";
import { pace } from "./play/player/frame-loop.ts";
import { fair } from "./play/player/frame-rate.ts";
import { hands } from "./play/player/hands.ts";
import { rows } from "./play/player/move.ts";
import { player } from "./play/player/player.ts";
import { self } from "./play/player/player-body.ts";
import { powers } from "./play/player/powers.ts";
import { barriersOf } from "./play/player/rails.ts";
import { fade } from "./play/player/screen-fade.ts";
import { tells } from "./play/player/shrink-tips.ts";
import { rushing } from "./play/player/traffic-presence.ts";
import { views } from "./play/player/views.ts";
import { driverOf } from "./play/police/drivers.ts";
import { taking } from "./play/police/index.ts";
import { driven as driving, handing } from "./play/police/player-vehicle.ts";
import { atPeace } from "./play/police/protected-places.ts";
import { drifting } from "./play/rides/drifting.ts";
import { calling } from "./play/rides/horn-signals.ts";
import { paving } from "./play/rides/surface-sampling.ts";
import { saves } from "./play/saves/index.ts";
import { serves, shopping } from "./play/shops/index.ts";
import { watchers } from "./play/tricks/trick-watchers.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#view");
if (!canvas) throw new Error("no #view");
const gpu = await import("./place/rendering/index.ts").then((m) => m.begin(canvas));
const LOST = 700,
  again = (): void => {
    if (document.hidden) document.addEventListener("visibilitychange", () => location.reload(), { once: true });
    else location.reload();
  };
void gpu.lost.then(() => {
  blinded();
  if (handheld && !document.hidden) shrinks();
  if (falling(endings(), Date.now())) cover.broken("The graphics stopped. This device may be short of memory.");
  else window.setTimeout(again, LOST);
});
const beat = pace(
    () =>
      phone && !ask.has("hz") && ["automatic", "low"].includes(detailChoice())
        ? Number(ask.get("most") ?? (ask.has("page") ? 30 : 60))
        : null,
    Number(ask.get("kick") ?? 0),
  ),
  { renderer } = gpu;
const curtain = curtaining(performance.now());
const camera = new THREE.PerspectiveCamera(68, 1, 0.12, 2600),
  scene = new THREE.Scene(),
  json = <T>(path: string): Promise<T> => fetch(path).then((r) => r.json()),
  doors = gate(renderer, scene, camera, still, () => curtain.phase),
  life = doors.together(new THREE.Scene());
lifts(renderer);
scene.add(life);
const sharpness = sharpening({
  renderer,
  camera,
  scene,
  still,
  beat,
  fair,
  tiles: () => shown().length,
});
const heaven = gpu.sky(scene),
  airSteps = weather(scene, (x, y) => beyond.now?.height(x, y) ?? 0),
  day = daylight(heaven, still),
  shadows = shade(renderer, heaven.sun);

const AGAIN = 4000,
  lab: Record<string, unknown> = {},
  systems = new Map<string, boolean>(),
  late = <T>(name: string, making: Promise<T>): { now: T | null } => lateOf(name, making, lab, systems),
  demand = <T>(name: string, make: () => Promise<T>) => demandOf(name, make, lab, AGAIN);
const wait = (ms: number) =>
    new Promise((done) => {
      setTimeout(done, ms);
    }),
  pause = (ms: number) => (curtain.phase === "work" ? Promise.resolve() : wait(ms)),
  opened = async () => {
    while (curtain.phase !== "open") await wait(200);
  };
const HALLS = { x: 410, y: 505, near: 430 },
  comes = async ({ x, y, near }: typeof HALLS) => {
    while (!gameOf(world.get().game).needs.includes("halls") && Math.hypot(me.x - x, me.y - y) > near) await wait(500);
  };
const afterwards = <T>(name: string, make: () => Promise<T>): { now: T | null } =>
  afterwardsAt(name, make, opened, lab);

const centred = afterwards("centred", () =>
  json<{ outline: [x: number, y: number][][] }>(way("/indoor")).then((plan) => plan.outline),
);
const decks = bridgeIndex(barriersOf),
  blocks = new Marked<string, Block>();
const put = shell(scene, blocks);
const old = ageing({
    scene,
    blocks,
    height: () => land.height,
    homes: () => homes,
    again: AGAIN,
  }),
  { aged, stand } = old;
const outskirts = far(scene, camera, renderer),
  beyond = late("beyond", outskirts);
let nordics: ReturnType<typeof import("./place/buildings/nordic").nordic> | null = null;
const land = terrain(blocks, {
    ...put,
    gone: (x, y) => put.gone(x, y) || (!past(x, y) && emptied(x, y)) || (indoor?.before(x, y) ?? false),
    pond: pondAt,
    far: (x, y) => beyond.now?.height(x, y) ?? null,
    sea: (x, y) => beyond.now?.wet(x, y) ?? null,
    house: (x, y) => beyond.now?.roof(x, y) ?? 0,
    top: (x, y) => nordics?.top(x, y) ?? aged.homes?.top(x, y) ?? null,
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
        sport.now?.posts(x, y, room),
        around(x, y, room),
        drawn.now?.posts(x, y, room),
        stuff.now?.posts(x, y, room),
        gardens.now?.posts(x, y, room),
        sands.now?.posts(x, y, room),
      ),
  }),
  props = standing(scene, land, () => world.get().month);
if (ask.has("items"))
  (await import("./interface/items-page/items.ts")).items(scene, land, outskirts, () => [walker, furnishing, opened]);
if (ask.has("corner"))
  (await import("./interface/app/showroom.ts")).corner(scene, land, outskirts, () => [walker, furnishing, opened]);
const frost = winter(scene, land, { deck: (x, y) => deckAt(x, y), people: () => crowd.port.people() });
const seen = gpu.look(day.light, heaven.sun);
const laid = json<{ decks: Deck[] }>(way("/bridges")).then((l) =>
  buildBridges(decks, l.decks, { scene, stands: (held) => doors.stands(held), land: outskirts, wait }),
);
const sunk: THREE.Group[] = [];
const underground = (steps: Promise<Stair[]>) =>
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
    });
const dug = Promise.all([
  underground(json<Stair[]>(way("/stairs"))),
  json<Through[]>(way("/through")).then(
    (l) => {
      sunk.push(rooming(scene, pierce(l)));
    },
    () => {},
  ),
]);
let roads: Named[] = [];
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
marked.then((m) => {
  aged.models = m;
}, missing("the landmarks"));

let mall: { now: import("./place/buildings/interiors").Inside | null } = { now: null },
  indoor: Buildings | null = null,
  open = false,
  grown = false;
void sprout(scene).then(() => {
  grown = true;
});
const halls = (): typeof mall.now => (past() ? null : mall.now);
const inDoors = () => me.indoors !== null && me.indoors !== undefined,
  shown = whileMarked(
    () => blocks.mark + doors.mark(),
    (): readonly Block[] => [...blocks.values()].filter(doors.shown),
  ),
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
const furnishing = Promise.all([marked, laid.catch(missing("the bridges"))]).then(([marks]) =>
    furniture(scene, blocks, (x, y) => levelAt(floor, x, y), marks.holds),
  ),
  stuff = late("stuff", furnishing);
late("day", days());
const animals = demand("wild", () =>
  import("./life/wildlife/index.ts").then(({ wild }) =>
    wild(
      life,
      camera,
      surroundings({
        floor,
        land,
        deck: deckAt,
        soil: () => soil,
        beyond,
        stuff,
        walker: () => walker,
        walkers: { people: () => crowd.port.people() },
        child: (p) => crowd.now?.child(p),
        blocks,
        push: (dx, dy) => {
          site.view?.push(dx, dy);
        },
        spills: (vx, vy, up) => {
          takes.spills(vx, vy, up);
        },
      }),
    ),
  ),
);
const beds = bushes(
  (x, y) => {
    const b = blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
    return (b?.older ?? b)?.grove;
  },
  () => Boolean(me.dream),
);
const systemsOf = assembly((name, after, make) =>
  late(
    name,
    after
      ? started()
          .then(() => pause(after))
          .then(make)
      : started().then(make),
  ),
);
systemsOf.give(ground, floor);
systemsOf.give(still_, (x, y) => joined(land.posts(x, y, 1.6), frost.posts(x, y), beds(x, y)));
systemsOf.give(loads_, (x, y) => loads.posts(x, y));
systemsOf.give(
  riding,
  rushing(() => walker),
);
systemsOf.give(signed, shown);
systemsOf.give(chill, () => chillOf(world.get().month, day.air().snow));
systemsOf.give(uncovered, curtain.shown);
systemsOf.give(birds, () => animals.now?.crossing() ?? []);
systemsOf.give(
  takers,
  handing(() => takes, { alight: (id, at, habit) => crowd.port.alight(id, at, habit) }, runaway.from),
);
systemsOf.give(
  driven,
  driving(
    () => walker,
    () => takes,
  ),
);
systemsOf.give(loose, () => {
  const marching = pipers.now?.rounds() ?? [],
    logs = loads.rounds();
  return logs.length ? [...logs, ...marching] : marching;
});
systemsOf.give(swept, frost.swept);
systemsOf.give(others, () => [...frost.small(), ...walker.train()]);
const crowd = systemsOf.add(peopling(folk, life));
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
const ripples = onWater(scene);
const openWater = (x: number, y: number): number | null =>
  openWaterAt(
    uni.uSeason.value.x,
    () => land.wet(x, y),
    () => levelAt(floor, x, y),
  );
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
  marked.then((m) => projections(scene, m.shown, land)),
);
const feasts = late(
  "events",
  started().then(() => events(life, props, land.height, camera)),
);
frozen.canal = land.wet;
const rink = late(
  "rinks",
  started().then(async () => rinks(life, land.height, (await furnishing.catch(missing("the furniture")))?.light)),
);
const sport = late(
  "courts",
  started()
    .then(() => import("./place/sport/courts/index.ts"))
    .then(async ({ courts }) =>
      courts(
        life,
        land.height,
        () => day.air().rain,
        {
          camera,
          seize: (to) => pointer.seize(to),
          speed: () => walker.speed(),
        },
        (await furnishing.catch(missing("the furniture")))?.light,
      ),
    ),
);
const field = late(
  "pitches",
  started()
    .then(() => import("./place/sport/pitches/index.ts"))
    .then(({ pitches }) => pitches(life, land.height)),
);
const wheels = systemsOf.add(motoring(traffic, life));
const buses = systemsOf.add(bussing(transit, scene));
systemsOf.sealed();
const crossed = late(
  "icecross",
  started().then(() => icecross(scene)),
);
const groomed = demand("pistes", () =>
  import("./place/sport/ski-slopes/index.ts").then(({ pistes }) => pistes(scene, land.height)),
);
const flights = demand("planes", () =>
  import("./life/aircraft/index.ts").then(({ planes }) =>
    planes(
      scene,
      camera,
      land.height,
      (x, y) => beyond.now?.there(x, y) ?? false,
      () => (walker.pose().ride && taken.now?.model === "apron-tug" ? { ...me, face: walker.pose().face } : null),
    ),
  ),
);
const sands = demand("beaches", () => outskirts.then((out) => beaches(life, out.height, asks.coast.now!)));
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
const cutting = fade(canvas);
const soil = paving(land);
const vehicles = () =>
  everyVehicle({
    rides: wheels.now?.rides,
    parked: wheels.now?.parked,
    buses: buses.port.rides(),
    machines: frost.small(),
  });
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
  rides: vehicles,
  named: (box) => wheels.port.named(box) ?? "bus",
  yields: (box, dx, dy) => {
    const street = wheels.now,
      one = street?.rides.find((r) => r === box);
    if (!street || !one) {
      if (crashed.fresh(box)) return 0;
      const small = frost.small().find((r) => r === box);
      return small ? share(weightOf(walker.pose().ride), heft({ fleet: small.fleet, model: small.row.id })) : 1;
    }
    if (crashed.fresh(one)) return 0;
    const mine = share(weightOf(walker.pose().ride), heft(one));
    if (mine < 1) street.nudge(one, dx * (1 - mine), dy * (1 - mine));
    return mine;
  },
  clashes: (box, him, at, n) => crashed.met(box, him, at, n),
  decks,
  people: () => crowd.port.people(),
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
  (inDoors() ? Promise.resolve() : opened().then(() => comes(HALLS)))
    .then(() => import("./place/buildings/interiors/index.ts"))
    .then(({ inside }) => inside(scene, renderer, camera, () => (indoor?.at() ?? null) === mall.now))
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
  dropScene: gpu.drop,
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
const crashed = colliding({
  wheels,
  buses,
  crowd,
  solid: (x, y) => land.solid(x, y),
  wet: openWater,
  driver: (model, own) => driverOf(model, own, false).body,
  ride: () => walker.pose().ride,
  body: (ride) => takes.body(ride),
  weight: weightOf,
});
const site = staging({
    land,
    floor,
    soil,
    blocks,
    walker,
    frost,
    scene,
    camera,
    gpu,
    gardens,
    crowd,
    wheels,
    buses,
    stuff,
    vehicles,
    mall: () => mall.now,
    halls,
    indoor: () => indoor,
    inDoors,
    ways,
    knocks: () => knocks,
    hit: (px, py) => hit(px, py),
    ray: (from, way, far) => ray(from, way, far),
    seize: (to) => pointer.seize(to),
    leave: (x, y, cut) => leave(x, y, true, {}, cut),
    open: () => curtain.phase === "open",
    townAt: (x, y) => townAt(x, y),
  }),
  play = games(site),
  takes = taking(site, (x, y) => buses.port.offers(x, y), { canal: () => canal.now, board: walker.sit });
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
const HOUSES = {
  nordic: () =>
    import("./place/buildings/nordic/index.ts").then(
      (m) => (nordics = m.nordic(scene, (i, j) => blocks.get(name(i, j)))),
    ),
};
let market: ReturnType<(typeof HOUSES)["nordic"]> | null = null;
let paved: ReturnType<typeof import("./place/ground/paving").paving> | null = null,
  paver: Promise<unknown> | null = null;
const rehouse = (): void => {
  const { houses, paving, sets } = cityOf(world.get().style);
  if (houses) market ??= HOUSES[houses]();
  if ((paving || sets.kerbs !== "none") && !paver)
    paver = import("./place/ground/paving/index.ts").then((m) => {
      paved = m.paving(scene, blocks);
    });
};
rehouse();
const paces = turns(requestAnimationFrame, () => curtain.phase !== "open");
const city = growth(blocks, {
  raise: raising({
    scene,
    known,
    laid,
    block: doors.block,
    market: () => market,
    books: put.books,
    homes,
    turn: paces,
  }),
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

const { hit, ray, wall: wallAt } = aimer(blocks, land, camera);
const aimed = pointing({ scene, camera, land, walker: () => walker, hit, at: () => pointer.at() });
const pointer = hands(canvas, { glide: false, zoom: walker.closer, tap: aimed.tap });
tell.start({
  canvas: canvas,
  chip: gpu.chip,
  camera,
  things: put,
  pointer: pointer.at,
  hit: aimed.under,
  around: () => blocks.values(),
  street: (x, y) => streetAt(ways(), x, y),
  called: (own) => put.books.called(own) || (sights.now?.[0].list.find((m) => m.own.includes(own))?.name ?? ""),
  room: (x, y, z) => {
    const room = walker.indoors();
    return room ? room.called(x, y, z) : null;
  },
  bodies: () =>
    bodiesOf(
      [...wheels.port.rides(), ...frost.small()],
      buses.port.rides(),
      crowd.port.people(),
      (x, y) => levelAt(floor, x, y) ?? 0,
    ),
});
const extras: { [K in Scene]?: { now: Extras[K] | null } } = {};
const restyle = restyling({
  scene,
  camera,
  extras,
  admitted: (root) => doors.admitted(root),
  covered: () => curtain.phase !== "open",
});
type Extras = { neon: Neon; old: Old };
const SCENES: { [K in Scene]: () => Promise<Extras[K]> | null } = {
  neon: () => import("./place/buildings/cyberpunk/index.ts").then((m) => m.neon(scene, blocks)),
  old: () => {
    const { list } = stuff.now ?? {};
    return list
      ? Promise.all([
          import("./place/buildings/old-town/index.ts"),
          drives(),
          marked.catch(missing("the landmarks")),
        ]).then(([m, { ways }]) => m.old(scene, blocks, (x, y) => deckAt(x, y) ?? land.height(x, y), list, ways))
      : null;
  },
};
const lampsLit = vehicleLamps(scene, {
  engined,
  long: (ride: keyof typeof rows) => rows[ride].long,
  street: () => wheels.port.rides(),
  buses: () => buses.port.rides(),
  boats: () => canal.now?.lamps() ?? [],
  flights: () => flights.now?.lamps() ?? [],
});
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
const later = (by: 1 | -1) => {
  const { hour } = world.get();
  world.set({ hour: nextHour(hour, by) });
};
input.on("later", () => later(1));
input.on("earlier", () => later(-1));
input.on("season", () => world.set({ month: (world.get().month % 12) + 1 }));
input.on("jump", walker.jump);
input.on("crouch", walker.crouches);
input.on("bail", walker.bail);
clockwork();

const touched = touching(),
  mine = pageFiles();
if (!still)
  updating({
    mine,
    touched,
    walker,
    leaves: () => takes.law.leaves(),
    open: () => curtain.phase === "open",
  });
const picture = pictures({
  canvas,
  scene,
  camera,
  seen,
  indoor: () => indoor,
  walker,
  sorts: () => sorts,
  log: () => log,
  shown: () => curtain.phase === "open",
});
leaving({
  beat,
  picture,
  open: () => curtain.phase === "open",
  blocks,
  scene,
  renderer,
  canvas,
});
saves.sees({
  picture: () => {
    picture.paint();
    return picture.shot();
  },
  me,
  place: () => see("place") || "Ottawa",
  money: () => money(purse.get().money, past()),
});
const calmly = rests();
let rest = true,
  street = "",
  told = 0,
  clear = false;
const townAt = (x: number, y: number): boolean =>
  readyAt(cellsWithin(x, y, NEAR, CELL), sourced, (i, j) => city.failed(i, j), doors.ready);
const { leave, arrive } = travelling({
  curtain,
  picture: {
    paint: () => picture.paint(),
    shot: () => picture.shot(),
    covered: () => picture.covered(),
  },
  sharpness: { covered: () => sharpness.covered() },
  townAt,
  walker,
  indoor: () => indoor,
});
const ui = chrome({
  me,
  still,
  tiles: blocks,
  busy: city.busy,
  decks: decks.names,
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
      ? wheels.port.limit(me.x, me.y)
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
const nerd = stats(renderer, gpu.real, () => ({
    blocks: blocks.size,
    growing: city.busy.size,
    built: city.took(),
    fronts: [...blocks.values()].filter((t) => t.fronts?.group).length,
    x: me.x,
    y: me.y,
    height: (walker.eye() ?? 0) + me.lift,
    speed: walker.speed(),
    scale: sharpness.scale(),
  })),
  log = report(renderer, still, buildOf(mine), probe.told, () => times()),
  start = performance.now();
input.on("stats", nerd.cycle);
if (still)
  opensLab(lab, {
    indoor: () => indoor,
    knocks: () => knocks,
    stuff,
    crashed,
    loads: () => loads,
    wheels,
    crowd,
    takes,
    gpu,
    renderer,
    scene,
    mall: halls,
    homes,
    tiles: blocks,
    camera,
    hit,
    pointer,
    beat,
    land,
    floor,
    wallAt,
    walker,
    frost,
    shadows,
    seen,
  });

const needed = needing({
  blocks,
  failed: (i, j) => city.failed(i, j),
  doors,
  beyond,
  homes,
  paved: () => paved,
  systems,
  inDoors,
  indoor: () => indoor,
  grown: () => grown,
  shaders: () => gpu.shaders(scene, camera),
});
const standingTrees = (): boolean =>
  shown().some(({ grove }) => grove.count > 0 && Math.hypot(grove.x - me.x, grove.y - me.y) < limits.airNear);
const warm = warming({
  scene,
  city,
  rest: () => rest,
  open: () => curtain.phase === "open",
  trees: standingTrees,
  hangs: old.hangs,
});
const asks = asking({
  demand,
  json,
  systems: { flights, animals, groomed, sands, gardens },
  land,
  snow: () => day.air().snow,
  inDoors,
  open: () => curtain.phase === "open",
  background: warm.background,
});
const survey = surveyor({
  city,
  rest: () => rest,
  put,
  sunk,
  walker,
  sights,
  quiet: warm.quiet,
  ask: asks.ask,
  open: () => curtain.phase === "open",
  land,
  floorAt: (x, y) => levelAt(floor, x, y),
  props,
  inDoors,
  ui,
  look: () => tell.look(),
  ageing: old.step,
  homes,
  stand,
  nordics: () => nordics,
  paved: () => paved,
  stuff,
  blocks,
  next: warm.next,
});
const surveys = surveying({
  survey,
  stray: () => stray(sight.view.up),
});
const stray = straying({ mall: () => mall.now, inDoors, put: (x, y, how) => walker.put(x, y, how) });
const find = (now: number): void => {
  if (now > told) {
    told = now + 300;
    street = (past() ? formerlyAt : streetAt)(ways(), me.x, me.y);
  }
};
MeshoptDecoder.useWorkers(spare ? tablet.workers : 2);
const rounds = new URLSearchParams(location.search).get("sweep"),
  broom = rounds === "off" ? null : sweep(Number(rounds) * 1000 || undefined);
if (broom) Object.assign(window, { broom });
city.grow();
const SETTLED = 4;
const unveiled = opening({
  curtain,
  sharpness,
  warm,
  picture,
  lacking: doors.lacking,
  mine,
});
const reveal = (raw: number, now: number, clock: number): void => {
  const { rehearses, opens } = curtain.advance(now, raw, needed);
  if (rehearses) frames.leap(SETTLED);
  if (opens) unveiled(now, clock, opens);
};
const safe = fuses(reportError);
const prepare = preparing({
  log: () => log,
  heaven,
  day,
  walker,
  sharpness,
  find,
  surveys,
  inDoors,
  safe,
  indoor: () => indoor,
  beyond,
  shown,
  doors,
  busy: city.busy,
  grown: () => grown,
  homes,
  reveal,
});
emotes.begin({
  pose: walker.pose,
  turn: walker.turn,
  push: (dx, dy) => {
    site.view?.push(dx, dy);
  },
  crowd: () => crowd.now,
  rides: () => wheels.port.rides(),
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
    ...wheels.port.parked().filter((p) => p.car),
    ...wheels.port.rides().filter((r) => r.fleet === "cars" && r.v < 0.3),
  ],
  up: takes.rises,
  high: takes.high,
  falls: tumbling.falls,
  wakes: tumbling.wakes,
});
listens();
const sounds = hearing({
  ground: {
    wet: (x, y) => land.wet(x, y) !== null,
    green: (x, y) => soil.under(x, y) === "bare",
    lamp: () => extras.neon?.now?.close(me.x, me.y) ?? Infinity,
  },
  walker,
  leaves: () => takes.law.leaves(),
  day: () => date().day,
  sky: () => day.air(),
  crowds: () => (indoor?.aloft() ? [] : crowd.port.people()),
  heard,
  wheels: () => wheels.port.rides(),
  buses: () => buses.port.rides(),
  paved: (x, y) => deckAt(x, y) !== null,
  ramps: () => (inDoors() ? (halls()?.plan.ramps ?? null) : null),
});
const knocks = crashes({
  things: () => stuff.now,
  pose: walker.pose,
  body: takes.body,
  level: (x, y) => levelAt(floor, x, y),
  out: () => !inDoors() && me.lift < 1.6 && !walker.trip() && !walker.pose().fly && !walker.seated(),
  rams: walker.rams,
  dims: (spots) => {
    wheels.port.dims(spots);
  },
  scene,
  throws: tumbling,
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
            [...wheels.port.rides().filter((r) => r.fleet !== "bikes"), ...halted(), ...buses.port.rides()],
            him,
          ),
          struck: (from, way, reach) => knocks.struck(from, way, reach),
        },
      };
};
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
  others: () => [...wheels.port.rides(), ...wheels.port.stands(), ...buses.port.rides()] as Other[],
  people: () => crowd.port.people(),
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
tumbling.begins(
  physical({
    level: (x, y) => levelAt(floor, x, y),
    walls: () => walker.walls(),
    posts: land.posts,
    wet: openWater,
    splashes: ripples.splash,
    solid: (x, y) => land.solid(x, y),
    drowned: (x, y) => walker.drowned(x, y),
    wheeled: () => [wheels.port.rides(), buses.port.rides(), frost.small(), halted()],
    pose: () => walker.pose(),
    body: (ride) => takes.body(ride),
    hull: () => loads.hull(),
    weight: weightOf,
    self: walker,
  }),
);
const lively: readonly Step[] = [
  peopleStep("mall", ({ calm }) => indoor?.step(calm, walker.eye() ?? 0, walker.speed(), crowd.port.people())),
  outdoorStep("seats", () => {
    seats.now?.step();
    onBenches.now?.();
  }),
  outdoorStep("flags", () => flags.now?.step()),
  outdoorStep("drawn", ({ calm }) => drawn.now?.step(calm)),
  outdoorStep("painted", ({ calm }) => painted.now?.step(calm)),
  outdoorStep("groomed", ({ calm }) => groomed.now?.step(calm)),
  outdoorStep("canal", ({ calm }) => canal.now?.(calm, uni.uT.value)),
  outdoorStep("crossed", ({ calm }) => crossed.now?.step(calm)),
  outdoorStep("events", () => curtain.phase === "open" && feasts.now?.(uni.uT.value)),
  outdoorStep("lights", () => curtain.phase === "open" && beams.now?.(uni.uT.value)),
  outdoorStep("band", () => curtain.phase === "open" && pipers.now?.step(uni.uT.value)),
  outdoorStep("rinks", ({ calm }) => rink.now?.(calm, uni.uT.value)),
  outdoorStep("courts", ({ calm }) => sport.now?.(calm, uni.uT.value)),
  outdoorStep("pitches", ({ calm }) => field.now?.(calm, uni.uT.value)),
  peopleStep("play", ({ calm, out }) => play.step(calm, out)),
  peopleStep("takes", ({ calm, out }) => takes.step(calm, out)),
  peopleStep("calls", ({ out }) => calls.step(out)),
  peopleStep("sitting", ({ calm }) => sitting.step(calm)),
  outdoorStep("powers", ({ calm }) =>
    tells(
      calm,
      input.layers.every((l) => l === "base"),
    ),
  ),
  peopleStep("shops", ({ calm }) => shops.step(calm)),
  peopleStep("bars", ({ calm }) => bars.step(calm)),
  peopleStep("emotes", ({ calm }) => emotes.step(calm)),
  outdoorStep("witness", () => witness.step()),
  ...falls({ crowd, crashed, loads, ripples }),
  outdoorStep("wild", ({ calm }) => animals.now?.step(calm)),
  ...crowd.steps,
  ...sounds.talking,
  ...wheels.steps,
  outdoorStep("alarms", () => rung(uni.uT.value)),
  ...buses.steps,
  ...sounds.his,
  outdoorStep("flights", ({ calm }) => flights.now?.step(calm)),
];
const sight = casting({
  shadows,
  shadowMap: renderer.shadowMap,
  eye: () => walker.eye() ?? 0,
  aloft: () => Boolean(indoor?.aloft()),
  ground: () => land.height(me.x, me.y) ?? 0,
  marks: () =>
    `${day.air().bare.toFixed(1)} ${doors.shaded()} ${put.mark()} ${props.changed()} ${knocks.mark()} ${loads.mark()} ${gardens.now?.cells.size ?? 0} ${sands.now?.changed() ?? ""}`,
  look: (eye) => indoor?.look(eye) ?? true,
  unshaded: () => probe.lacks("shade"),
});
const { run, times } = stepping(
  [
    stepIn("load", "probe", ({ now, raw }) => probe.step(now / 1000, raw, curtain.phase === "open")),
    stepIn("load", "probed", () => sharpness.probed(probe.lacks("half"), probe.lacks("tiny"), probe.lacks("flat"))),
    stepIn("load", "calmly", ({ now }) => {
      rest = calmly(now, me.look);
    }),
    stepIn("load", "drain", () => drain(24, doors.room(), doors.time(rest))),
    stepIn("sky", "heaven", () => heaven.tick()),
    stepIn("sky", "day", ({ dt, now }) => day.shift(dt, now)),
    ...airSteps,
    { name: "frost", phase: "air", step: (f) => f.open && frost.step(f.snow, f.calm) },
    stepIn("move", "pointer", ({ dt }) => pointer.glide(dt)),
    stepIn("move", "wheel pages", () => wheel.step()),
    { name: "knocks", phase: "move", step: (f) => knocks.step(f.dt) },
    stepIn("move", "walker", ({ dt }) => walker.step(dt)),
    drifting({
      still,
      open: () => curtain.phase === "open",
      pose: walker.pose,
      seated: walker.seated,
      engined: (ride) => rows[ride].engine,
    }),
    stepIn("move", "eyes", () => play.eyes(camera)),
    stepIn("move", "honours", ({ now, snowing }) => honours.step(now / 1000, { out: !walker.indoors(), snowing })),
    stepIn("move", "touched", () => touched.felt(input.down, input.stick("look"), walker.speed() > 0.2)),
    stepIn("move", "person", ({ dt }) => person.now?.(dt, !walker.indoors())),
    stepIn("world", "point", ({ raw }) => aimed.point(Math.min(0.05, raw / 1000))),
    stepIn("world", "wave", ({ dt, clock, now }) => restyle.wave(dt, clock, now)),
    {
      name: "neon",
      phase: "world",
      step: ({ now }) => {
        layered("neon", now);
        const pose = walker.pose(),
          { ride, x, y } = pose;
        screened(!ride && within(beds(x, y), x, y));
        lampsLit(uni.uNight.value, me, {
          pose,
          taken: taken.now?.model,
          flight: jet.now ? jet.now.kind : null,
          heat: sky.heat,
        });
      },
    },
    { name: "old", phase: "world", step: ({ now }) => layered("old", now) },
    sight.step,
    stepIn("world", "fit", () => sharpness.fit()),
    stepIn("survey", "due", surveys.due),
    stepIn("survey", "advance", surveys.advance),
    ...scenery({
      camera,
      doors,
      props,
      beyond,
      gardens,
      sands,
      shown,
      groves: () =>
        joined(
          shown().map((t) => (t.older ?? t).grove),
          gardens.now?.groves(),
        ),
      view: sight.view,
      indoors: () => walker.indoors(),
      whole: () => Boolean(lab.whole),
      trip: walker.trip,
      ready: () => curtain.phase === "open",
    }),
    ...lively,
    stepIn("gate", "gate", ({ raw }) => {
      clear = doors.step(raw, city.busy.keys(), grown, homes.state, rest);
    }),
    stepIn("draw", "paint", ({ paged }) => clear && !probe.lacks("paint") && picture.draw(paged)),
    stepIn("draw", "dusk", ({ paged }) => paged && dusk.wants() && dusk.takes(renderer.domElement)),
    stepIn("draw", "cutting", ({ now }) => cutting.drawn(now)),
    stepIn("draw", "tell", () => tell.drawn()),
    stepIn("draw", "keep", ({ now }) => picture.keep(now)),
    stepIn("draw", "meet", ({ now, paged }) => {
      if (still) return;
      const free =
        clear &&
        curtain.phase === "open" &&
        !paged &&
        !walker.indoors() &&
        !walker.trip() &&
        !probe.lacks("life") &&
        !probe.lacks("paint") &&
        !probe.lacks("crowd");
      meet(now / 1000, free, camera, walker.speed(), walker.walls(), crowd.now?.people, pipers.now?.rounds());
    }),
    stepIn("after", "sweep", ({ now }) => doors.open() && broom?.step(now)),
    stepIn("after", "reveal", ({ raw, now, clock }) => reveal(raw, now, clock)),
    stepIn("after", "measure", ({ raw, clock }) => curtain.phase === "open" && sharpness.measure(raw, clock)),
    stepIn("after", "find", ({ now }) => find(now)),
  ],
  { safe, now: () => performance.now() },
);
gifts();
const frames = framing({
  start,
  working: () => curtain.phase === "work",
  shown: () => curtain.phase === "open",
  run,
  weather: () => {
    const { snow, snowing, rain } = day.air();
    return { snow, snowing, rain, open };
  },
  out: () => sight.view.out,
  lacks: probe.lacks,
  log,
  nerd,
  rested: sharpness.rest,
  prepare,
});
beat.start(frames.frame);
