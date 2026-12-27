import * as THREE from "three";
import { company } from "../people/bodies";
import { me, uni } from "../core/core";
import { day } from "../day";
import { awaited } from "../day/wait";
import type { Row } from "../placed/rows";
import { past } from "../old/shader";
import { tall } from "../core/solids";
import { layers, world } from "../core/world";
import { happen } from "../core/happens.ts";
import { all, attends, awaits, type Event, open, type Style, stands, moment } from "./on";
import type { mass } from "./mass";
import { crowdDay, rim, thronged, today } from "./mass/areas";
import { barsOf, edgeOf } from "./mass/bars";
import type { carvings } from "./ice";
import { LAMPS, SLOW } from "./ice/lamps";
import { isCarved, plinthOf, SNOW } from "./ice/plinths";
import { party, type Person, type Place } from "./party";
import type { cloths, Hung } from "./ribs/cloths";
import { counterOf, counters, crewOf } from "./ribs/counter";
import { shows } from "./shows";
import { icy } from "../player/glide.ts";
import type { slides } from "./slides";
import { isHill } from "./slides/hill.ts";
import { isTug } from "./tug/match.ts";

interface Laid {
  pieces: [model: string, x: number, y: number, turn: number, size: Row["size"]][];
  people: Place[] /** Poles with a flag. */;
  flags?: [x: number, y: number][];
  lights: [
    x: number,
    y: number,
    turn: number,
    long: number,
    wide: number,
    power: number,
    /** 1 for the changing colours of the ice. */ ice?: number,
  ][];
}
interface Placed {
  put: (row: Row) => void;
  drop: (id: string) => void;
}
interface Up {
  event: Event;
  ids: string[];
  people: Person[];
  light: THREE.Mesh | null;
  laid: Laid;
  mid: number[];
}
const REACH = 750,
  HIGH = 90,
  STEP = 2,
  WAIT = 0.5,
  /** Looks he stands still before he is told what begins here later. */ STANDS = 8,
  ABOVE = 0.07,
  TOWN = [-800, 0, 4000];
const style = (): Style => (me.dream ? "solarpunk" : "today");
/** The light of an event on the ground: one mesh that follows the street, brightest in the middle of every lamp's ground. */
const glow = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uNight: uni.uNight, uSeason: uni.uSeason, uT: uni.uT },
    vertexShader: `attribute vec4 spot; attribute vec3 hue; varying vec4 p; varying vec3 vHue; uniform float uT; float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${LAMPS}
void main() { p = spot; vHue = hue.z > 0.5 ? lampI(uT * ${SLOW} + hash2(floor(hue.xy * 3.0)) * 6.0 + 0.4) * 0.75 : vec3(1.0, 0.60, 0.27); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uNight; uniform vec4 uSeason; varying vec4 p; varying vec3 vHue; void main() { vec2 inside = (1.0 - abs(p.xy)) * p.zw; float edge = min(p.z, p.w), a = smoothstep(0.0, edge, inside.x) * smoothstep(0.0, edge, inside.y); gl_FragColor = vec4(vHue * a * uNight * mix(0.3, 0.15, smoothstep(0.0, 0.3, uSeason.x)), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
const spread = (
  lights: Laid["lights"],
  height: (x: number, y: number) => number | null,
): THREE.BufferGeometry | null => {
  const at: number[] = [],
    spot: number[] = [],
    hue: number[] = [],
    index: number[] = [];
  for (const [x, y, turn, long, wide, power, ice = 0] of lights) {
    const n = Math.max(3, Math.round(long / STEP)),
      m = Math.max(3, Math.round(wide / STEP)),
      c = Math.cos(turn),
      s = Math.sin(turn),
      o = at.length / 3,
      share = Math.sqrt(power);
    for (let a = 0; a <= n; a += 1)
      for (let b = 0; b <= m; b += 1) {
        const u = (a / n) * 2 - 1,
          v = (b / m) * 2 - 1,
          px = x + (c * u * long - s * v * wide) / 2,
          py = y + (s * u * long + c * v * wide) / 2,
          z = height(px, py);
        if (z === null) return null;
        at.push(px, z + ABOVE, -py);
        hue.push(x, -y, ice);
        spot.push(u, v, (long / 2) * share, (wide / 2) * share);
        if (a < n && b < m) {
          const k = o + a * (m + 1) + b;
          index.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2);
        }
      }
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("spot", new THREE.Float32BufferAttribute(spot, 4))
    .setAttribute("hue", new THREE.Float32BufferAttribute(hue, 3))
    .setIndex(index);
};
export const events = async (
  scene: THREE.Scene,
  { put, drop }: Placed,
  height: (x: number, y: number) => number | null,
  camera: THREE.PerspectiveCamera,
) => {
  const folk = await company(scene),
    guests = party(scene, folk, height),
    sky = shows(scene),
    shine = glow(),
    up = new Map<string, Up>();
  let there: string[] = [],
    spot = "",
    stood = 0,
    told = "",
    plans: Record<string, Laid> | null = null,
    looked = -WAIT,
    asked = false,
    sea: Awaited<ReturnType<typeof mass>> | null = null,
    called = false,
    red = false,
    fronts: Awaited<ReturnType<typeof cloths>> | null = null,
    asks = false,
    ribbed: typeof import("./ribs/cloths") | null = null,
    hung = "",
    ice: Awaited<ReturnType<typeof carvings>> | null = null,
    cut = false,
    froze = "",
    hill: Awaited<ReturnType<typeof slides>> = null,
    heaps = false,
    tugs: typeof import("./tug") | null = null,
    ropes = false,
    last = 0,
    tops: [x: number, y: number, z: number][] = [];
  const raise = (event: Event, laid: Laid): void => {
    const ids = laid.pieces.map(([model, x, y, turn, size], k) => {
        const id = `event-${event.id}-${k + 1}`;
        const block = plinthOf(model);
        if (isHill(model) || isTug(model)) return id;
        if (!isCarved(model)) put({ id, model, x, y, turn, size, world: event.city });
        else if (block)
          put({ id, model: "snow_block", x, y, turn, size: [block[0] + 0.5, 1, block[1] + 0.5], world: event.city });
        return id;
      }),
      [[ax, ay], [bx, by]] = event.line;
    up.set(event.id, {
      event,
      ids,
      laid,
      people: laid.people.map((p) => guests.person(p, event.red === true)),
      light: null,
      mid: [(ax + bx) / 2, (ay + by) / 2],
    });
  };
  const clear = ({ event, ids, light }: Up): void => {
    ids.forEach(drop);
    if (light) {
      scene.remove(light);
      light.geometry.dispose();
    }
    up.delete(event.id);
  };
  /** The great crowd of a single day is fetched when he is in the middle of the city on it. */
  const calls = (month: number, date: number): void => {
    Object.assign(today, past() ? { month: 0, day: 0 } : { month, day: date });
    red = crowdDay() && Math.hypot(me.x - TOWN[0], me.y - TOWN[1]) < TOWN[2];
    if (red && !called) {
      called = true;
      import("./mass")
        .then((m) => m.mass(scene, camera))
        .then(
          (made) => {
            sea = made;
            const riding = (): boolean => world.get().ride !== "walk" && me.lift < 3;
            tall.add(barsOf(made.bars), () => today.out);
            tall.add(edgeOf(rim(), thronged), () => today.out && riding());
          },
          (e: unknown) => {
            console.warn("no crowd", String(e));
          },
        );
    }
  };
  /** The rib stands get their cloths and their flags as soon as the ground below them is known. */
  const hangs = (): void => {
    const { hour } = world.get(),
      ribbers = ({ laid }: Up) => laid.pieces.filter(([model]) => crewOf(model) >= 0),
      ribs = [...up.values()].flatMap(ribbers);
    counters.silent = [...up.values()]
      .filter((u) => open(u.event, hour))
      .flatMap(({ laid }) =>
        laid.pieces.map(([model, x, y, turn]) => counterOf(model, x, y, turn)).filter((front) => front !== null),
      );
    if (ribs.length && !asks) {
      asks = true;
      import("./ribs/cloths")
        .then(async (m) => {
          ribbed = m;
          fronts = await m.cloths(scene);
        })
        .catch((e: unknown) => {
          console.warn("no cloths on the rib stands", String(e));
        });
    }
    if (!fronts || !ribbed) return;
    const { POLES } = ribbed,
      all = ribs.flatMap(([model, x, y, turn]): Hung[] => {
        const z = height(x, y),
          crew = crewOf(model);
        return z === null || crew < 0 ? [] : [{ x, y, z, turn, crew }];
      }),
      key = all.map((h) => `${h.x},${h.y},${h.z}`).join();
    if (key === hung) return;
    hung = key;
    fronts.show(all);
    tops = all.flatMap(({ x, y, z, turn }) =>
      POLES.along.map((a): [number, number, number] => [
        x + Math.cos(turn) * POLES.ahead - Math.sin(turn) * a,
        y + Math.sin(turn) * POLES.ahead + Math.cos(turn) * a,
        z + POLES.up,
      ]),
    );
  };
  /** Told once, when he has stood there for a while, and again after he has been away or has changed the hour. */
  const offers = (month: number, date: number): void => {
    const { hour } = world.get(),
      x = me.x,
      y = me.y,
      here = `${x.toFixed()} ${y.toFixed()}`,
      next = past() || me.lift > 2 || me.indoors !== null ? null : awaits(x, y, month, hour, style(), date);
    if (here !== spot) {
      spot = here;
      stood = 0;
    } else stood += 1;
    if (!next) {
      told = "";
      return;
    }
    const what = `${next.id} ${date} ${hour}`;
    if (stood < STANDS || told === what) return;
    told = what;
    awaited(next.name, next.from, next.at, () => Math.hypot(me.x - x, me.y - y) < 12);
  };
  /** The carvings stand on blocks of snow, which are placed like any other thing. */
  const freezes = (): void => {
    const own = [...up.values()].flatMap(({ laid }) => laid.pieces.filter(([model]) => isCarved(model)));
    if (own.length && !cut) {
      cut = true;
      import("./ice")
        .then(async (m) => {
          ice = await m.carvings(scene);
        })
        .catch((e: unknown) => {
          console.warn("no ice carvings", String(e));
        });
    }
    if (!ice) return;
    const all = own.flatMap(([model, x, y, turn]) => {
        const z = height(x, y);
        return z === null ? [] : [{ name: model.slice(7), x, y, z: z + (plinthOf(model) ? SNOW : 0), turn }];
      }),
      key = JSON.stringify(all);
    if (key !== froze) {
      froze = key;
      ice.show(all);
    }
  };
  /** The hill of the snow slides is made once, when he first comes near it in its month. */
  const heaped = (): void => {
    const [piece] = [...up.values()].flatMap(({ laid }) => laid.pieces.filter(([model]) => isHill(model)));
    if (!piece || heaps || height(piece[1], piece[2]) === null) return;
    heaps = true;
    const [, x, y, turn] = piece,
      there = (): boolean => [...up.values()].some(({ laid }) => laid.pieces.includes(piece));
    import("./slides")
      .then((m) => m.slides(scene, { x, y, turn }, height, folk, guests, there))
      .then(
        (made) => {
          hill = made;
        },
        (e: unknown) => {
          console.warn("no snow slides", String(e));
        },
      );
  };
  /** A rope for a tug of war is there as long as its event, and kept for the next day. */
  const played = new Map<string, ReturnType<typeof import("./tug").tug>>(),
    plays = (dt: number, people: boolean): void => {
      const now = [...up.values()].flatMap(({ event, laid }) =>
        laid.pieces
          .filter(([model]) => isTug(model))
          .map(([, x, y, turn]) => ({ key: `${x} ${y}`, x, y, turn, out: people && open(event, world.get().hour) })),
      );
      if (now.length && !ropes) {
        ropes = true;
        import("./tug").then(
          (m) => {
            tugs = m;
          },
          (e: unknown) => {
            console.warn("no tug of war", String(e));
          },
        );
      }
      for (const { key, x, y, turn } of now)
        if (tugs && !played.has(key) && height(x, y) !== null)
          played.set(key, tugs.tug(scene, [x, y, turn], height, folk, guests));
      for (const [key, one] of played) {
        const at = now.find((n) => n.key === key);
        one?.step(dt, at !== undefined, at?.out ?? false);
      }
    };
  const look = (): void => {
    const { month } = world.get(),
      { day: date } = day(),
      near = (e: Event) =>
        Math.hypot((e.line[0][0] + e.line[1][0]) / 2 - me.x, (e.line[0][1] + e.line[1][1]) / 2 - me.y) < REACH,
      due = past() ? [] : all.filter((e) => stands(e, month, style(), date) && near(e));
    calls(month, date);
    offers(month, date);
    moment.now = past() ? null : { month, hour: world.get().hour, style: style(), day: date };
    const now = past() || me.lift >= HIGH ? [] : attends(me.x, me.y, month, world.get().hour, style(), date);
    for (const id of now) if (!there.includes(id)) happen("attended", id);
    there = now;
    if (crowdDay() && !past() && me.lift > 5 && me.indoors === null) happen("dressed", "captain");
    for (const u of [...up.values()]) if (!due.includes(u.event)) clear(u);
    if (due.length && !plans && !asked) {
      asked = true;
      import("./laid.json").then(
        (got) => {
          plans = got.default as unknown as Record<string, Laid>;
        },
        (e) => {
          asked = false;
          console.warn("no events", String(e));
        },
      );
    }
    if (plans) for (const e of due) if (!up.has(e.id)) raise(e, plans[e.id]);
    hangs();
    freezes();
    heaped();
    for (const u of up.values()) {
      if (!u.light) {
        const shape = spread(u.laid.lights, height);
        if (shape) {
          u.light = Object.assign(new THREE.Mesh(shape, shine), { renderOrder: 12, name: `event ${u.event.id}` });
          scene.add(u.light);
        }
      }
      if (u.light) u.light.visible = uni.uNight.value > 0.03;
    }
  };
  return (now: number): void => {
    const above = sky();
    ice?.step(me.x, me.y);
    const passed = now - last;
    last = now;
    if (now - looked >= WAIT || now < looked) {
      looked = now;
      look();
    }
    const { hour } = world.get(),
      people = layers().people,
      close = sea?.step(now, hour, red && people, above, people) ?? [];
    today.out = sea?.stands() ?? false;
    if ((!up.size && !close.length) || me.lift >= HIGH || !people) {
      guests.none();
      hill?.step(passed, false, icy.rides);
      plays(passed, false);
      return;
    }
    guests.begin(now, above);
    close.forEach((p) => {
      guests.close(p);
    });
    for (const {
      event,
      people,
      laid: { flags = [] },
    } of up.values()) {
      if (open(event, hour)) people.forEach(guests.put);
      flags.forEach(guests.pole);
    }
    tops.forEach(guests.top);
    hill?.step(
      passed,
      [...up.values()].some(({ event, laid }) => open(event, hour) && laid.pieces.some(([model]) => isHill(model))),
      icy.rides,
    );
    plays(passed, true);
  };
};
