import * as THREE from "three";
import { TODAY } from "../../../base/city-styles/city.ts";
import { way } from "../../../base/core/public-paths.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { layers, world } from "../../../base/core/world-settings.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";
import { folk } from "../../../life/people/crowd.ts";
import { crowds as companies } from "../../../life/people/scene-cache.ts";
import { banks, type Seat } from "../../street/sitting/seat-registry.ts";
import { comes, type Gait, gait, leaving, type Nearing, nearings, share, takes } from "./approach-prediction.ts";
import { build } from "./build.ts";
import { december } from "./december.ts";
import { house } from "./door-view.ts";
import { spotOf } from "./doorway-lanes.ts";
import type { Eye } from "./draw-order.ts";
import { WASHROOMS } from "./drawing.ts";
import { entrances } from "./entrances.ts";
import { lit, placed } from "./fill-worker.ts";
import type { Piece } from "./furnish.ts";
import { glow } from "./glow.ts";
import { type Goods, type Kept, things } from "./goods-instances.ts";
import { seatsOf } from "./guests.ts";
import { type Dress, dress, emptied } from "./hall-contents.ts";
import { eats, full } from "./hours.ts";
import { alongside, type Put, patient, ready, showing, tries, type Work } from "./incremental-loading.ts";
import { type Ceiling, ceilingOf } from "./lamps.ts";
import { planned } from "./mall-worker.ts";
import { paned } from "./panes.ts";
import { panic, type Souls } from "./panic.ts";
import type { Plan, Room, Story } from "./plan.ts";
import { broughtBy } from "./plants.ts";
import { portal } from "./portal.ts";
import { release, taken } from "./release.ts";
import { type Green, garden } from "./shelves.ts";
import { shelved } from "./shelves-worker.ts";
import { dreamed } from "./solarpunk-plan.ts";
import { stock } from "./stock.ts";
import { type City, styleOf } from "./style.ts";
import { surroundings } from "./surroundings.ts";
import { tillAt } from "./till.ts";
import { visitors } from "./visitors.ts";
import { walkersNear } from "./walkers.ts";

type Folk = Awaited<ReturnType<typeof folk>>;
const BITE = 3,
  FIRST = 22,
  SOON = 4,
  WORK = 1500,
  PATIENCE = 20_000,
  ASKED = 1,
  DENSE = 9;
const STIR = 45;
type Crowd = { level: number; folk: Folk; people: Folk["people"] };
const nameOf = (r: Room | null): string => r?.name || (r?.fitted ? WASHROOMS : "");
export const inside = async (
  outdoors: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  holds: () => boolean = () => true,
) => {
  const plan = await planned(way("/indoor")),
    scene = new THREE.Scene(),
    view = portal(renderer),
    shine = glow(plan),
    worn = new Set<THREE.Material>(),
    brought = new Set<{ dispose: () => void }>(),
    models: Kept = {
      shapes: new Map(),
      pictures: new Map(),
      brings: (file) => {
        for (const one of broughtBy(file)) brought.add(one);
      },
    },
    prep = ready(renderer, scene, camera, (m, o) => {
      const seen = shine.dress(m, o);
      worn.add(m).add(seen);
      return seen;
    });
  plan.doors.forEach((d, k) => uni.uDoors.value[k]?.set(...spotOf(d, 0, 1.5), d.street, d.half));
  const sets: Record<City, Dress> = { today: dress(plan), dream: dress(dreamed(plan)) },
    crowds: Crowd[] = [];
  const begun = new Set<City>(),
    around = spare ? tablet.hallAround : undefined,
    coming = gait(),
    gone = leaving(around),
    nearing: Nearing = {
      far: () => Math.min(...plan.doors.map((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y))),
      comes: false,
      stands: false,
    };
  nearings.add(nearing);
  let called = -Infinity;
  let afterHours = false,
    stirred = false,
    clock = 0,
    paid = 0;
  const city = (): City => (me.dream ? "dream" : "today"),
    now = (): Dress => {
      const own = sets[city()],
        other = sets[me.dream ? "today" : "dream"];
      return own.whole || !other.whole ? own : other;
    };
  const {
      gates,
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
      shown: (level) => now().open.has(level),
      whole: () => now().whole,
      leaves: (g) => entrances(outdoors, scene, plan, g),
    }),
    { walk } = base;
  const renamed = new Map<Room, Room>(
      plan.stories.flatMap((s, k) => s.rooms.map((r, q) => [r, sets.dream.plan.stories[k].rooms[q]] as const)),
    ),
    room = (x: number, y: number, z: number): Room | null => {
      const r = walk.room(x, y, z);
      return r && me.dream ? (renamed.get(r) ?? r) : r;
    };
  const lamps = new THREE.Group();
  scene.add(sets.today.all, sets.dream.all, lamps);
  const settle = function* (all: Promise<unknown>[]): Work {
    let left = all.length;
    for (const p of all)
      void p.finally(() => {
        left -= 1;
      });
    for (const from = performance.now(); left && performance.now() - from < PATIENCE; ) yield "wait";
  };
  const list = async (): Promise<Piece[]> => {
    const shop = await stock(),
      tree = shop.find((p) => p.id === "tree");
    return [...shop.map((p) => (p.id === "planter" && tree ? { ...p, file: tree.file, size: tree.size } : p))];
  };
  let stands: Awaited<ReturnType<typeof visitors>> | null = null;
  const all: Promise<unknown>[] = [],
    came: Crowd[] = [];
  let visit = 0;
  const leave = (): void => {
    if (!begun.size || within() || prep.compiling() || clock - called < ASKED) return;
    const both = Object.values(sets),
      maps = both.flatMap(({ map }) => map ?? []);
    prep.stop();
    companies.end(scene);
    const old = taken([lamps, ...both.flatMap((one) => [one.shell, one.names, one.rest])]);
    const wear = [...worn],
      others = [...brought, ...maps];
    prep.lets(
      (function* (): Work {
        yield* release(old, wear, others);
        performance.mark("hall let go");
      })(),
    );
    for (const one of both) Object.assign(one, emptied());
    shine.show(null);
    models.shapes.clear();
    models.pictures.clear();
    for (const list of [worn, brought, begun]) list.clear();
    for (const list of [crowds, came, all]) list.length = 0;
    visit += 1;
    stands = null;
    seats = { of: null, all: [] };
    stirred = false;
    performance.mark("hall left");
  };
  const people = function* (): Work {
    const mine = visit;
    all.push(
      visitors(scene).then(
        (v) => {
          if (mine === visit) stands = v;
        },
        (e) => {
          console.warn("nobody stands inside", String(e));
        },
      ),
    );
    yield "frame";
    for (const s of plan.stories) {
      all.push(
        folk(
          scene,
          {
            height: () => s.floor,
            deck: () => null,
            posts: (x, y) => now().goods?.posts(x, y, s.floor) ?? [],
            solid: (x, y) => walk.ground(x, y, s.floor) !== s.floor,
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
            if (mine === visit) came.push({ level: s.level, folk: f, people: f.people });
          },
          (e) => {
            console.warn("nobody inside", String(e));
          },
        ),
      );
      yield "frame";
    }
  };
  const open = function* (which: City, first: boolean): Work {
    const own = sets[which],
      near = plan.doors.reduce((a, b) =>
        Math.hypot(b.at[0] - me.x, b.at[1] - me.y) < Math.hypot(a.at[0] - me.x, a.at[1] - me.y) ? b : a,
      ),
      here = me.indoors ?? near.level,
      eye = (): Eye => {
        const level = me.indoors ?? near.level,
          z = plan.stories.find((s) => s.level === level)?.floor ?? 0;
        return me.indoors === null
          ? { x: near.at[0], y: near.at[1], z, look: Math.atan2(-near.out[1], -near.out[0]) }
          : { x: me.x, y: me.y, z, look: me.look };
      },
      mark = (what: string) => {
        performance.mark(`hall ${which} ${what}`);
      },
      sorted: Plan = {
        ...own.plan,
        stories: [...own.plan.stories].sort((a, b) => Math.abs(a.level - here) - Math.abs(b.level - here)),
      },
      style = styleOf(which),
      ceilings = new Map<number, Ceiling>(),
      found: { goods: Goods | null } = { goods: null },
      [walls, wares] = [prep.line(), prep.line()],
      listed = patient(list),
      light = patient(() => lit(own.plan, style));
    const ceiled = function* (s: Story): Generator<"more", Ceiling> {
      const had = ceilings.get(s.level) ?? (yield* ceilingOf(s, own.plan));
      ceilings.set(s.level, had);
      return had;
    };
    let green: Green | null = null,
      filled: ReturnType<typeof patient<Awaited<ReturnType<typeof shelved>>>> | null = null,
      later: ((put: Put) => Work)[] = [],
      [stocked, seen, asked] = [false, false, !first];
    const sees = (): void => {
      if (seen || !stocked || !own.open.size) return;
      seen = true;
      mark("seen");
    };
    mark("start");
    const building = function* (): Work {
      yield* tries(own.shell, function* () {
        own.open.clear();
        if (style.hall.garden) green ??= yield* garden(own.plan);
        later = yield* build(sorted, gates, style, ceiled, own.made, walls.into(own.shell), green, function* (level) {
          yield* walls.shaders();
          own.open.add(level);
          mark(`open ${level}`);
          if (first) document.body.dataset.hall ??= `${Math.round(performance.now())}`;
          sees();
        });
      });
      if (first) yield* people();
      asked = true;
      yield* tries(own.names, function* () {
        for (const more of later) yield* more(walls.into(own.names));
        yield* walls.shaders();
      });
    };
    const filling = function* (): Work {
      const shop = yield* listed();
      while (style.hall.garden && !green) yield "wait";
      filled ??= patient(() => shelved(shop, sorted, green));
      const shelves = yield* filled();
      yield* tries(own.rest, function* () {
        const put = wares.into(own.rest);
        yield* things(
          shop,
          shelves,
          put,
          (g) => {
            own.goods = found.goods = g;
          },
          {
            eye,
            kept: models,
            seen: () => {
              stocked = true;
              sees();
            },
          },
        );
        mark("goods");
        const map = shine.map(yield* light());
        renderer.initTexture(map);
        own.map = map;
        mark("light");
        while (!asked) yield "wait";
        if (first) {
          yield* settle(all);
          crowds.push(...came.splice(0));
        }
        if (found.goods && stands) {
          const { puts } = found.goods,
            had = yield* patient(() => placed(sorted, puts))();
          yield* stands(
            sorted,
            puts,
            [...(green?.islands.values() ?? [])].flat(),
            (p) => {
              own.standers = p;
            },
            [],
            had,
          );
        }
        mark("people");
        for (const s of sorted.stories) yield* ceiled(s);
        yield* december(own.plan, ceilings, put, style.hall.garden, (all, at) => {
          own.feast = { all, posts: at ? [{ x: at[0], y: at[1], r: 1.5 }] : [] };
        });
        yield* wares.shaders();
      });
    };
    yield* alongside([building(), filling()], () => Number(own.open.size > 0 && !seen));
    own.whole = true;
    mark("whole");
    document.body.dataset[first ? "hallFull" : "hallBoth"] = `${Math.round(performance.now())}`;
  };
  const begin = (which: City) => {
    const first = !begun.size;
    begun.add(which);
    if (first) {
      const lamp = new THREE.DirectionalLight(0xfff3e0, 0.55);
      lamp.position.set(0.4, 1, 0.3);
      lamps.add(new THREE.HemisphereLight(0xfff6ea, 0xf2ebe1, 1.12), lamp);
      document.body.dataset.hallFrom = `${Math.round(performance.now())}`;
      prep.add(surroundings(renderer, scene));
    }
    paid = prep.spent();
    prep.add(open(which, first));
  };
  const day = new THREE.Color();
  let seats: { of: Goods | null; all: Seat[] } = { of: null, all: [] };
  banks.set("mall", {
    near: () => {
      const { goods } = now();
      if (!within() || !goods) return [];
      if (seats.of !== goods) seats = { of: goods, all: seatsOf(goods.puts) };
      return seats.all;
    },
    sat: () => (within() && layers().people ? (now().standers?.here() ?? []).filter((g) => g.act === "sit") : []),
  });
  if (within()) begin(city());
  const ages = (dt: number): Gait => {
    clock += dt;
    const g = coming(dt, me.x, me.y, me.lift, nearing.far());
    if (gone(dt, g) && !within()) leave();
    prep.clears(BITE);
    Object.assign(nearing, { comes: false, stands: begun.size > 0 });
    return g;
  };
  return {
    ...base,
    hall: "mall",
    leave,
    ages,
    wants: (): boolean => {
      called = clock;
      return sets[city()].whole;
    },
    souls: (z: number): Souls => ({
      folk: afterHours ? null : (crowds.find((c) => c.level === walk.near(z).level)?.folk ?? null),
      standers: now().standers,
    }),
    afterHours: (yes: boolean) => {
      afterHours = yes;
      shine.night.value = Number(yes);
    },
    get plan() {
      return sets[city()].plan;
    },
    posts: (x: number, y: number, z: number) => {
      const { goods, standers, feast } = now(),
        stuff = goods?.posts(x, y, z) ?? [],
        folk =
          !afterHours && layers().people
            ? walkersNear(crowds, walk.near(z).level, x, y, [...(standers?.posts(x, y, z) ?? [])])
            : [],
        tree = feast?.all.visible && z < plan.stories[0].floor + 1 ? feast.posts : [];
      return folk.length || tree.length ? [...stuff, ...folk, ...tree] : stuff;
    },
    till: (z: number, anywhere = false): Room | null => {
      const { goods, standers } = now(),
        who =
          !anywhere &&
          within() &&
          goods &&
          standers &&
          layers().people &&
          tillAt(goods.puts, standers.here(), { x: me.x, y: me.y, z, look: me.look });
      return who ? room(who.x, who.y, who.z) : null;
    },
    seen: (): [x: number, y: number, z: number][] => [
      ...(now().standers?.here() ?? []).map((g): [number, number, number] => [g.x, g.y, g.z]),
      ...crowds.flatMap((c) =>
        c.people.map((q): [number, number, number] => [
          q.x,
          q.y,
          plan.stories.find((s) => s.level === c.level)?.floor ?? 0,
        ]),
      ),
    ],
    called: (x: number, y: number, z: number) => nameOf(room(x, y, z)) || plan.name,
    label: (z: number) => {
      const s = walk.near(z),
        r = room(me.x, me.y, z);
      return nameOf(r) || `${plan.name}, level ${s.level}`;
    },
    step: (dt: number, z: number, pace: number, outer: Iterable<{ x: number; y: number }>) => {
      const g = ages(dt),
        near = g.far,
        inn = within(),
        next = city();
      nearing.comes = comes(g, around);
      const wanted = nearing.comes && (!spare || takes(nearing, nearings, tablet.hallAround));
      if (!begun.has(next) && (inn || clock - called < ASKED || wanted)) begin(next);
      else if (!spare && inn && begun.size === 1 && !prep.busy()) begin(next === TODAY ? "dream" : TODAY);
      if (begun.size) {
        const { whole, open } = sets[next],
          hold = clock - called < ASKED && !whole,
          { ms, hurry } = hold
            ? { ms: FIRST, hurry: true }
            : inn
              ? whole
                ? { ms: BITE, hurry: false }
                : { ms: open.size || now().whole ? SOON : FIRST, hurry: true }
              : share(g, whole ? 0 : WORK + paid - prep.spent());
        showing(
          open,
          () => prep.run(open.size && !hold ? Math.min(ms, SOON) : ms, hurry),
          () => !inn && base.look(z),
        );
      }
      doors.step(dt, [outer, ...crowds.map((c) => c.people), panic.runs({ scene })], me.x, me.y, pace, opens);
      if (inn) me.indoors = walk.near(z).level;
      if (!inn && !peeked()) return;
      const own = now(),
        { made, goods, standers, feast } = own;
      for (const one of Object.values(sets)) one.all.visible = one === own;
      shine.show(own.map);
      made.roll(clock);
      if (feast) feast.all.visible = world.get().month === 12;
      if (outdoors.fog) paned(day, outdoors.fog.color, uni.uNight.value, 1.5);
      shine.day.copy(day);
      made.day(day);
      goods?.step(
        me.x,
        me.y,
        inn
          ? z
          : (plan.stories.find(
              (s) => s.level === plan.doors.find((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y) === near)?.level,
            )?.floor ?? z),
      );
      if (afterHours) {
        for (const c of crowds) c.folk.rest();
        return;
      }
      const lively = inn || near < STIR;
      if (!lively) {
        if (stirred) for (const c of crowds) c.folk.rest();
        stirred = false;
        return;
      }
      stirred = true;
      if (layers().people)
        standers?.step(
          dt,
          me.x,
          me.y,
          z,
          full(world.get().hour, world.get().month),
          eats(world.get().hour, world.get().month),
        );
      for (const c of crowds) if (Math.abs(c.level - walk.near(z).level) < 2) c.folk.step(dt);
    },
  };
};
type Mall = Awaited<ReturnType<typeof inside>>;
type Extra = "afterHours" | "ages" | "hall" | "leave" | "wants";
export type Inside = Omit<Mall, Extra> & Partial<Pick<Mall, Extra>> & { shop?: string; gone?: () => boolean };
