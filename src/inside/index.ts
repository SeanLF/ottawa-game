import * as THREE from "three";
import { TODAY } from "../cities/city";
import { me, uni } from "../core/core";
import { type Folk, folk } from "../people/folk";
import { banks, type Seat } from "../seats/places.ts";
import { layers, world } from "../core/world";
import { build, type Built } from "./build";
import { comes, gait, share } from "./coming";
import { december } from "./december";
import { entrances } from "./entrances";
import { glow } from "./glow";
import { eats, full } from "./hours";
import { house } from "./house";
import { type Ceiling, ceilingOf } from "./lamps";
import { spotOf } from "./lanes";
import { whole } from "./mall";
import { type Souls, panic } from "./panic.ts";
import type { Plan, Room } from "./plan";
import { portal } from "./portal";
import { seatsOf } from "./guests.ts";
import { type Public, visitors } from "./public";
import { ready, type Work } from "./ready";
import { type City, styleOf } from "./style";
import { surroundings } from "./surroundings";
import type { Piece } from "./furnish";
import { WASHROOMS } from "./drawing";
import { dreamed } from "./dreamed";
import places from "./places.json";
import { garden, type Goods, things } from "./things";
import { tillAt } from "./till.ts";
import { walkersNear } from "./walkers";
import { way } from "../core/ways.ts";

/** Milliseconds of a frame for building while he is in the halls: `FIRST` as long as he sees none, `SOON` as long as they are not those of his city, `BITE` for the rest. */
const BITE = 3,
  FIRST = 22,
  SOON = 4,
  /** Milliseconds that all of it takes on a slow day until the doors can open. */ WORK = 1500,
  PATIENCE = 600,
  DENSE = 9;
/** Metres to the nearest door beyond which nobody moves or is drawn in the halls: behind its glass they are 30 pixels tall there. */
const STIR = 45;
interface Crowd {
  level: number;
  folk: Folk;
  people: Folk["people"];
}
interface Dress {
  plan: Plan;
  all: THREE.Group;
  map: THREE.DataArrayTexture | null;
  made: Built;
  goods: Goods | null;
  standers: Public | null;
  feast: { all: THREE.Group; posts: { x: number; y: number; r: number }[] } | null;
  shown: boolean;
}
const nameOf = (r: Room | null): string => r?.name || (r?.fitted ? WASHROOMS : "");
/** The Rideau Centre. `holds` says whether he is in it when he is indoors, and not in another house. */
export const inside = async (
  outdoors: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  holds: () => boolean = () => true,
) => {
  const plan = whole((await fetch(way("/indoor"), { cache: "no-cache" }).then((r) => r.json())) as Plan),
    scene = new THREE.Scene(),
    view = portal(renderer),
    shine = glow(plan),
    prep = ready(renderer, scene, shine.dress);
  plan.doors.forEach((d, k) => uni.uDoors.value[k]?.set(...spotOf(d, 0, 1.5), d.street, d.half));
  const dress = (own: Plan): Dress => ({
      plan: own,
      all: new THREE.Group(),
      map: null,
      made: { roll: () => {}, day: () => {} },
      goods: null,
      standers: null,
      feast: null,
      shown: false,
    }),
    sets: Record<City, Dress> = { today: dress(plan), dream: dress(dreamed(plan)) },
    crowds: Crowd[] = [];
  const begun = new Set<City>(),
    coming = gait();
  let afterHours = false,
    stirred = false,
    clock = 0,
    /** What had been spent before the halls that are built now. */ paid = 0;
  const city = (): City => (me.dream ? "dream" : "today"),
    now = (): Dress => {
      const own = sets[city()],
        other = sets[me.dream ? "today" : "dream"];
      return own.shown || !other.shown ? own : other;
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
      renderer,
      camera,
      plan,
      view,
      holds,
      shown: () => now().shown,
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
  scene.add(sets.today.all, sets.dream.all);
  const settle = function* (all: Promise<unknown>[]): Work {
    let left = all.length;
    for (const p of all)
      void p.finally(() => {
        left -= 1;
      });
    for (let k = 0; k < PATIENCE && left; k += 1) yield "wait";
  };
  const list: () => Promise<Piece[]> = () =>
    Promise.all(
      ["index", "winter", "court"].map((f) =>
        fetch(`/models/shop/${f}.json`, { cache: "no-cache" }).then((r) => r.json() as Promise<Piece[]>),
      ),
    ).then((all) => {
      const shop = all.flat(),
        tree = shop.find((p) => p.id === "tree");
      return [
        ...shop.map((p) => (p.id === "planter" && tree ? { ...p, file: tree.file, size: tree.size } : p)),
        ...(places.kit as unknown as Piece[]),
      ];
    });
  let stands: Awaited<ReturnType<typeof visitors>> | null = null;
  const all: Promise<unknown>[] = [],
    came: Crowd[] = [];
  const people = function* (): Work {
    const lamp = new THREE.DirectionalLight(0xfff3e0, 0.55);
    lamp.position.set(0.4, 1, 0.3);
    prep.light(new THREE.HemisphereLight(0xfff6ea, 0xf2ebe1, 1.12));
    prep.light(lamp);
    all.push(
      visitors(scene).then(
        (v) => {
          stands = v;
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
            came.push({ level: s.level, folk: f, people: f.people });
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
      here =
        me.indoors ??
        plan.doors.reduce((a, b) =>
          Math.hypot(b.at[0] - me.x, b.at[1] - me.y) < Math.hypot(a.at[0] - me.x, a.at[1] - me.y) ? b : a,
        ).level,
      mark = (what: string) => {
        performance.mark(`hall ${which} ${what}`);
      },
      near: Plan = {
        ...own.plan,
        stories: [...own.plan.stories].sort((a, b) => Math.abs(a.level - here) - Math.abs(b.level - here)),
      },
      style = styleOf(which),
      ceilings = new Map<number, Ceiling>(),
      put = prep.into(own.all),
      green = style.hall.garden ? yield* garden(own.plan) : null,
      found: { pieces: Piece[]; goods: Goods | null } = { pieces: [], goods: null },
      wait = list().then(
        (l) => {
          found.pieces = l;
        },
        (e) => {
          console.warn("empty shops", String(e));
        },
      );
    own.all.visible = false;
    mark("start");
    if (first) yield* people();
    yield "frame";
    for (const s of own.plan.stories) {
      ceilings.set(s.level, yield* ceilingOf(s, own.plan));
      yield "frame";
    }
    yield* shine.paint(own.plan, style, ceilings, (map) => {
      renderer.initTexture(map);
      own.map = map;
    });
    mark("light");
    yield* build(near, gates, style, ceilings, own.made, put, green, function* (): Work {
      mark("floor");
      yield* settle([wait]);
      yield* things(found.pieces, near, green, put, (g) => {
        own.goods = found.goods = g;
      });
      mark("goods");
      if (first) {
        yield* settle(all);
        crowds.push(...came);
      }
      if (found.goods && stands)
        yield* stands(near, found.goods.puts, [...(green?.islands.values() ?? [])].flat(), (p) => {
          own.standers = p;
        });
      mark("people");
      if (first) yield* prep.warm();
      own.shown = true;
      if (first) document.body.dataset.hall = `${Math.round(performance.now())}`;
      mark("open");
    });
    yield* december(own.plan, ceilings, put, style.hall.garden, (all, at) => {
      own.feast = { all, posts: at ? [{ x: at[0], y: at[1], r: 1.5 }] : [] };
    });
    if (first) yield* prep.warm();
    mark("all");
    document.body.dataset[first ? "hallFull" : "hallBoth"] = `${Math.round(performance.now())}`;
  };
  /** Builds the halls as they are in one city. Those of the other one come only when he is in the halls or in that city. */
  const begin = (which: City) => {
    const first = !begun.size;
    begun.add(which);
    if (first) {
      document.body.dataset.hallFrom = `${Math.round(performance.now())}`;
      prep.add(
        surroundings(renderer, scene),
        (function* (): Work {
          renderer.compile(view.scene, view.lens);
          yield "frame";
        })(),
      );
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
  return {
    ...base,
    hall: "mall",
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
    /** The shop at whose counter he stands, when somebody is behind it. In a shop on the street he can also ask from `anywhere` in the room; here there are too many counters for that. */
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
    /** Everybody who is in the halls now, for the checks. */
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
      clock += dt;
      const inn = within(),
        near = Math.min(...plan.doors.map((d) => Math.hypot(d.at[0] - me.x, d.at[1] - me.y)));
      const g = coming(dt, me.x, me.y, me.lift, near),
        next = city();
      if (!begun.has(next) && (inn || comes(g))) begin(next);
      else if (inn && begun.size === 1 && !prep.busy()) begin(next === TODAY ? "dream" : TODAY);
      if (begun.size) {
        if (!prep.busy() && Math.floor(clock * 2) !== Math.floor((clock - dt) * 2)) prep.add(prep.warm());
        const own = sets[next].shown,
          { ms, hurry } = !inn
            ? share(g, own ? 0 : WORK + paid - prep.spent())
            : own
              ? { ms: document.body.dataset.hallFull ? BITE : SOON, hurry: false }
              : { ms: now().shown ? SOON : FIRST, hurry: true };
        prep.run(ms, hurry);
      }
      doors.step(dt, [outer, ...crowds.map((c) => c.people), panic.runs({ scene })], me.x, me.y, pace, opens());
      if (inn) me.indoors = walk.near(z).level;
      if (!inn && !peeked()) return;
      const own = now(),
        { made, goods, standers, feast } = own;
      for (const one of Object.values(sets)) one.all.visible = one === own;
      shine.show(own.map);
      made.roll(clock);
      if (feast) feast.all.visible = world.get().month === 12;
      if (outdoors.fog) day.copy(outdoors.fog.color).multiplyScalar(1.5 * (1 - 0.94 * uni.uNight.value));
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
/** `hall` and `shop` are for the tables that have a row for each hall or each kind of shop. */
export type Inside = Omit<Mall, "afterHours" | "hall"> & Partial<Pick<Mall, "afterHours" | "hall">> & { shop?: string };
