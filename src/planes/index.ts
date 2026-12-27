import { among } from "../cities/city";
import * as THREE from "three";
import { me, uni } from "../core/core";
import { hash } from "../design/compose";
import { past } from "../old/shader";
import { world } from "../core/world";
import { field } from "./field";
import { colourOf } from "./coats";
import { cockpit } from "./cockpit";
import { hear, lost, type Report, report, type Row, type Track, where } from "./flight";
import { chop } from "./chop";
import { hum } from "./hum";
import { down, onward } from "./alone.ts";
import { FIELD, jet, jets, type Parked, SMOKY } from "./jet";
import { burnt, over as done, row } from "./blast.ts";
import { bangs, burst } from "./burst";
import fighters from "./fighters.json" with { type: "json" };
import { toLocal } from "../core/frame";
import { FIGHTER, HELI, helis, NAMES } from "./hull.ts";
import { clear, LAMPS, lamps, paint, trail, under } from "./look";
import { type Airport, between, pattern, SOLARPUNK, type Stand, TODAY } from "./pattern";
import { engined } from "../drink/state.ts";
import { hold } from "../player/hold.ts";
import { plume } from "../traffic/plume";
import { kinds, shared } from "./shapes";

/** What the data server says: the clock of the answer, whether it is live, and how long to wait before asking again. */
export interface Heard {
  now: number;
  at: number;
  live: boolean;
  next: number;
  planes: Row[];
}
interface Seen {
  id: number;
  kind: number;
  coat: number;
  x: number;
  y: number;
  z: number;
  way: number;
  pitch: number;
  bank: number;
  speed: number;
  flies: boolean /** Its wheels are in, however low it flies. */;
  clean?: boolean;
  wreck?: boolean;
  burns?: number;
  marks?: number;
}
const MOST = 64,
  HIGH = 7800,
  LINE = 13000,
  NEAR = 4000,
  DOWN = 2200,
  GUEST = 2e10,
  PADS = 3e10,
  STAND = 45,
  SHOWN = 2500,
  G = 9.81,
  STREAK = 900;
/** A broken one lies on its belly, a little on one wing: how far down, and how far over. Smoke comes from the engine on that side. */
const BELLY = 1.15,
  TIPPED = 0.07,
  /** The same for a helicopter, which stands on skids. */ SKIDS = 0.35,
  ASKEW = 0.2,
  /** Up to this speed on the ground, in metres per second, he can still get into it: it taxies at 9. */ CATCH = 12,
  SMOKES = { at: [-5.7, 1.8, 3], to: [0, 1, 0], fume: true },
  ENGINE = { at: [0, 2.3, 0.4], to: [0, 1, 0], fume: true },
  /** How long it smokes over the water, how far over the roofs an empty one stays, and how fast it can climb for that. */ FUMES = 90,
  OVER = 18,
  LEAPS = 45,
  /** How near his own engines sound, idle and at full power, in metres. */ IDLE = 900,
  FULL = 60,
  /** The same for a rotor, from the seat and from behind it. */ ABOARD = 70,
  BESIDE = 45;
const soft = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** The planes around the airport: the real ones while the city shows this very minute, a few invented ones otherwise. */
export const planes = async (
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  ground: (x: number, y: number) => number | null,
  ready: (x: number, y: number) => boolean,
) => {
  const port = await fetch("/models/far/airport-2.json").then((r) => {
      if (!r.ok) throw new Error(`the airport ${r.status}`);
      return r.json() as Promise<Airport>;
    }),
    shapes = await kinds(),
    sound = hum(),
    beats = chop(),
    tracks = new Map<number, Track>(),
    turned = new Map<number, { way: number; bank: number }>();
  const many = (g: THREE.BufferGeometry, m: THREE.Material, order: number, name: string): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(g, m, MOST);
    Object.assign(mesh, { frustumCulled: false, count: 0, visible: false, renderOrder: order, name });
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const extra = (g: THREE.BufferGeometry, name: string, size: number): THREE.InstancedBufferAttribute => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  };
  const bodies = shapes.map((k, n) => many(shared(k.body), paint(k, NAMES[n]), 6.5, `planes ${n}`)),
    coats = bodies.map((b) => extra(b.geometry, "coat", 4));
  const canopies = many(shapes[FIGHTER].glass!, clear(), 9, "canopies");
  const flat = new THREE.PlaneGeometry(1, 1),
    beads = new THREE.BufferGeometry(),
    index = flat.index!.array;
  beads
    .setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        Array.from({ length: LAMPS }, () => [...flat.attributes.position.array]).flat(),
        3,
      ),
    )
    .setAttribute(
      "lamp",
      new THREE.Float32BufferAttribute(
        Array.from({ length: LAMPS * 4 }, (_, k) => Math.floor(k / 4)),
        1,
      ),
    )
    .setIndex(Array.from({ length: LAMPS }, (_, k) => [...index].map((v) => v + k * 4)).flat());
  const lights = many(beads, lamps(shapes), 13, "plane lamps"),
    who = extra(beads, "who", 4),
    ribbon = new THREE.PlaneGeometry(1, 1, 24, 1).translate(0.5, 0, 0),
    lines = many(ribbon, trail(), 9.5, "contrails"),
    tips = extra(ribbon, "tip", 4),
    backs = extra(ribbon, "back", 3),
    dark = many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), under(), 7.6, "plane shadows");
  const all = [...bodies, canopies, lights, lines, dark],
    place = new THREE.Matrix4(),
    spin = new THREE.Quaternion(),
    lean = new THREE.Euler(0, 0, 0, "YZX"),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    home = ground(...FIELD) ?? 114;
  let asked = -Infinity,
    every = 15,
    busy = false,
    live = false,
    shift = 0,
    marks: ReturnType<typeof field> | null = null;
  let smoke: ReturnType<typeof plume> | null = null;
  const blows = burst(scene, ground),
    { bang, wants } = bangs(),
    banged = new Set<object>();
  const frame = cockpit(scene, camera),
    over = new THREE.Vector3(0, 1, 0);
  const clock = (): number => Date.now() / 1000 + shift;
  const ask = (now: number): void => {
    if (busy || document.hidden || !world.get().now || me.dream || now - asked < every) return;
    asked = now;
    busy = true;
    fetch("/planes")
      .then((r) => {
        if (!r.ok) throw new Error(`/planes ${r.status}`);
        return r.json() as Promise<Heard>;
      })
      .then((h) => {
        every = Math.max(5, h.next);
        live = h.live;
        for (const row of h.planes) {
          const r: Report = report(row, h.at);
          tracks.set(r.id, hear(tracks.get(r.id), r, clock(), home));
        }
      })
      .catch((e) => {
        live = false;
        every = 60;
        console.warn("no live planes", String(e));
      })
      .finally(() => {
        busy = false;
      });
  };
  const standing = (dream: boolean): Seen[] =>
    (dream ? port.parked : [...port.parked, ...(live && world.get().now ? port.seats : [])]).flatMap(
      ([x, y, turn]: Stand, k) =>
        hash(k, 31) < (dream ? 0.55 : 0.8) && !jet.gone.has(1e10 + k)
          ? [
              {
                id: 1e10 + k,
                kind: dream || hash(k, 32) < 0.35 ? 1 : 0,
                coat: hash(k, 33),
                x,
                y,
                z: ground(x, y) ?? home,
                way: turn,
                pitch: 0,
                bank: 0,
                speed: 0,
                flies: false,
              },
            ]
          : [],
    );
  /** One stands beside the aviation museum, two before the halls in the south of the airport. */
  const guests = (dream: boolean): Seen[] =>
    dream
      ? []
      : fighters.flatMap(([x, y, way], k) => {
          const z = Math.hypot(me.x - x, me.y - y) < NEAR && !jet.gone.has(GUEST + k) ? ground(x, y) : null;
          return z === null
            ? []
            : [{ id: GUEST + k, kind: FIGHTER, coat: 0, x, y, z, way, pitch: 0, bank: 0, speed: 0, flies: false }];
        });
  /** The helicopters on their pads, where this city has them. */
  const pads = helis.flatMap(({ places, cities }, k) =>
    places.map(([lng, lat, way], n) => {
      const [x, y] = toLocal(lng, lat);
      return { id: PADS + k * 100 + n, kind: HELI + k, cities, x, y, way };
    }),
  );
  const perched = (): Seen[] => {
    const { style } = world.get();
    return pads.flatMap(({ cities, ...p }) => {
      const z =
        among(cities, style) && Math.hypot(me.x - p.x, me.y - p.y) < NEAR && !jet.gone.has(p.id)
          ? ground(p.x, p.y)
          : null;
      return z === null ? [] : [{ ...p, z, coat: 0, pitch: 0, bank: 0, speed: 0, flies: false }];
    });
  };
  const heard = (now: number, dt: number): Seen[] =>
    [...tracks].flatMap(([id, t]) => {
      if (lost(t, now)) {
        tracks.delete(id);
        turned.delete(id);
        return [];
      }
      const p = where(t, now),
        q = where(t, now + 0.5),
        speed = Math.hypot(p.vx, p.vy),
        flies = p.z !== null,
        had = turned.get(id) ?? { way: speed > 1 ? Math.atan2(p.vy, p.vx) : hash(id % 1e5, 3) * 6.28, bank: 0 },
        turning = flies && now - t.last.at < 20 ? t.last.turn : 0;
      had.way = between(
        had.way,
        Math.hypot(q.x - p.x, q.y - p.y) > 0.5 ? Math.atan2(q.y - p.y, q.x - p.x) : had.way,
        1 - Math.exp(-dt * 1.5),
      );
      had.bank +=
        (Math.max(-0.5, Math.min(0.5, Math.atan((speed * turning) / G))) - had.bank) * (1 - Math.exp(-dt * 0.8));
      turned.set(id, had);
      const low = p.z === null ? 0 : p.z - home,
        z = ground(p.x, p.y) ?? home,
        climb = t.last.climb / Math.max(speed, 40);
      return [
        {
          id,
          kind: t.last.kind,
          coat: hash(id % 1e5, 8),
          x: p.x,
          y: p.y,
          z: flies ? Math.max(z, p.z ?? z) : z,
          way: had.way,
          pitch: flies ? Math.max(-0.05, Math.min(0.2, climb)) + 0.045 * (1 - soft(300, 1500, low)) : 0,
          bank: had.bank,
          speed,
          flies,
        },
      ];
    });
  const invented = (now: number, dream: boolean): Seen[] =>
    pattern(port, now, dream ? SOLARPUNK : TODAY).map((p) => {
      const z = ground(p.x, p.y) ?? home,
        up = p.up ?? 0,
        k = soft(0, 60, up);
      return {
        ...p,
        z: p.kind === 2 ? Math.max(z, home - 45) + up : z * (1 - k) + home * k + up,
        flies: p.up !== null,
      };
    });
  const step = (dt: number): void => {
    frame();
    if (past()) {
      jet.near = jet.empty = jet.blasts = jet.soots = jet.flames = [];
      blows([], [], 0, false);
      smoke?.begin();
      smoke?.end();
      for (const mesh of all) mesh.visible = false;
      marks?.show(Infinity, 0);
      sound(Infinity, false);
      beats(Infinity);
      return;
    }
    const now = clock(),
      dream = me.dream > 0.5,
      { now: minute, month } = world.get(),
      real = minute && live && !dream,
      eye = camera.position,
      near = Math.hypot(me.x - FIELD[0], me.y - FIELD[1]);
    ask(now);
    const moving = (real ? heard(now, dt) : invented(now, dream)).filter((m) => !jet.gone.has(m.id)),
      still = standing(dream).filter((s) => !moving.some((m) => !m.flies && Math.hypot(m.x - s.x, m.y - s.y) < STAND)),
      cold = month < 4 || month > 10 ? HIGH : HIGH + 700;
    const parks = [...guests(dream), ...perched()];
    jet.near = [...(near > SHOWN ? [] : [...still, ...moving]), ...parks]
      .filter((p) => !p.flies)
      .map(
        ({ id, kind, coat, x, y, z, way, speed }): Parked => ({ id, kind, coat, x, y, z, way, rolls: speed > CATCH }),
      );
    const own = jet.left.map(
      (p): Seen => ({
        ...p,
        z: (ground(p.x, p.y) ?? p.z) + (p.perch ?? 0) - (p.wreck ? (p.kind >= HELI ? SKIDS : BELLY) : 0),
        pitch: 0,
        bank: p.wreck ? (p.kind >= HELI ? ASKEW : TIPPED) : 0,
        speed: 0,
        flies: false,
      }),
    );
    const t = uni.uT.value,
      empty = jet.empty.map((was): Seen => {
        const is = { ...was, ...onward(was, dt) },
          ahead = is.dives
            ? null
            : [1, 2.5].map(
                (s) => is.tops(is.x + Math.cos(is.face) * is.v * s, is.y + Math.sin(is.face) * is.v * s) ?? 0,
              ),
          least = ahead ? Math.max(...ahead) + OVER : 0;
        Object.assign(was, is, { z: Math.max(is.z, Math.min(least, was.z + LEAPS * dt)) });
        if (down(was)) jets.ends(was, t);
        return { ...was, way: was.face, speed: was.v, flies: true, clean: was.others };
      });
    if (jet.now) wants();
    for (const b of jet.blasts)
      if (!banged.has(b)) {
        banged.add(b);
        const [dx, dy, dz] = [b.x - eye.x, b.y + eye.z, b.z - eye.y];
        bang(Math.sin(Math.atan2(dy, dx) - me.look), Math.hypot(dx, dy, dz), b.into === "water");
      }
    jet.blasts = jet.blasts.filter((b) => {
      if (!done(t - b.t)) return true;
      banged.delete(b);
      if (b.stand !== undefined && jet.now?.stand !== b.stand) jet.gone.delete(b.stand);
      return false;
    });
    if (jet.soots.length && t - jet.soots[0].t > row.soot.fades) jet.soots = jet.soots.slice(1);
    jet.flames = jet.flames.filter((f) => !burnt(t - f.t));
    blows(jet.blasts, jet.soots, t, jet.now !== null || engined(hold.mount?.ride ?? null), jet.flames);
    jet.fumes = jet.fumes.filter((f) => t - f.t < FUMES);
    if (!smoke && (jet.fumes.length || own.some((p) => p.wreck) || jet.guests.some((g) => g.smokes)))
      smoke = plume(scene, 8);
    smoke?.begin();
    for (const p of own)
      if (p.wreck && p.burns !== 0)
        smoke?.put(
          place.compose(at.set(p.x, p.z, -p.y), spin.setFromAxisAngle(over, p.way + Math.PI / 2), size.setScalar(1)),
          SMOKES,
          p.burns ?? 1,
          p.z,
          0,
          0,
        );
    for (const g of jet.guests)
      if (g.smokes)
        smoke?.put(
          place.compose(at.set(g.x, g.z, -g.y), spin.setFromAxisAngle(over, g.way + Math.PI / 2), size.setScalar(1)),
          g.kind >= HELI ? ENGINE : SMOKES,
          1,
          g.flies ? g.z - 60 : g.z,
          0,
          0,
        );
    for (const f of jet.fumes)
      smoke?.put(place.compose(at.set(f.x, f.z, -f.y), spin.identity(), size.setScalar(1)), SMOKES, 1, f.z, 0, 0);
    smoke?.end();
    for (const mesh of all) mesh.count = 0;
    const chops = jet.now !== null && jet.now.kind >= HELI;
    let nearest = jet.now && !chops ? IDLE + (FULL - IDLE) * jet.works : Infinity,
      rotors = chops ? (jet.inside ? ABOARD : BESIDE) : Infinity;
    for (const s of [
      ...moving,
      ...jet.guests.map((g): Seen => ({ ...g, coat: 0, clean: true })),
      ...empty,
      ...(near < SHOWN * 4 ? still : []),
      ...parks,
      ...own,
    ]) {
      const body = bodies[s.kind],
        n = body.count,
        far = Math.hypot(s.x - eye.x, s.z - eye.y, -s.y - eye.z),
        up = s.z - (ground(s.x, s.y) ?? home),
        runs = s.speed > 0 || s.flies,
        wheels = !s.wreck && !s.clean && (!s.flies || (up < DOWN && s.pitch < 0.1) || s.kind === 2);
      if (n >= MOST || lights.count >= MOST) continue;
      /** A dot in the sky catches the eye better than it does on a screen: beyond 2.5 km a flying plane is drawn larger, three times at 10 km. */
      const big = 1 + (Math.max(1, far / SHOWN) ** 0.8 - 1) * soft(60, 400, up);
      const sits = s.flies || s.wreck ? undefined : shapes[s.kind].sits;
      place.compose(
        at.set(s.x, s.z - (sits ? sits[1] : 0), -s.y),
        spin.setFromEuler(lean.set(-s.bank, s.way, s.pitch + (sits ? sits[0] : 0))),
        size.setScalar(big),
      );
      body.setMatrixAt(n, place);
      const tone = colourOf(s.coat, dream);
      coats[s.kind].setXYZW(n, tone.r, tone.g, tone.b, (wheels ? 1 : 0) + (runs ? 2 : 0) + (s.marks ?? 0) * 4);
      body.count += 1;
      if (s.kind === FIGHTER) {
        canopies.setMatrixAt(canopies.count, place);
        canopies.count += 1;
      }
      if (runs) {
        if (s.kind >= HELI) rotors = Math.min(rotors, far);
        else nearest = Math.min(nearest, far);
        lights.setMatrixAt(lights.count, place);
        who.setXYZW(lights.count, s.kind, s.flies ? soft(3200, 2400, s.z) : s.speed > 20 ? 1 : 0.35, 1, s.coat);
        lights.count += 1;
      }
      if (!s.flies && far < NEAR) {
        dark.setMatrixAt(
          dark.count,
          place.compose(
            at.set(s.x, s.z + 0.06, -s.y),
            spin.setFromEuler(lean.set(0, s.way, 0)),
            size.set(shapes[s.kind].long, 1, shapes[s.kind].span),
          ),
        );
        dark.count += 1;
      }
      if (s.z > cold && !dream) {
        const c = Math.cos(s.pitch);
        tips.setXYZW(lines.count, s.x, s.z, -s.y, LINE * (0.6 + 0.8 * s.coat));
        backs.setXYZ(lines.count, -Math.cos(s.way) * c, 0, Math.sin(s.way) * c);
        lines.count += 1;
      }
    }
    /** Shot at, his own leaves a trail of smoke behind it. */
    if (jet.now && !jet.run.down && (jet.now.harm ?? 0) >= SMOKY && lines.count < MOST) {
      const { face, pitch } = jet.run,
        c = Math.cos(pitch);
      tips.setXYZW(
        lines.count,
        me.x - Math.cos(face) * 9,
        (ground(me.x, me.y) ?? home) + me.lift + 1.5,
        -(me.y - Math.sin(face) * 9),
        STREAK,
      );
      backs.setXYZ(lines.count, -Math.cos(face) * c, -Math.sin(pitch), Math.sin(face) * c);
      lines.count += 1;
    }
    for (const e of jet.empty)
      if (e.smokes && !e.others && lines.count < MOST) {
        const c = Math.cos(e.pitch);
        tips.setXYZW(lines.count, e.x - Math.cos(e.face) * 9, e.z + 1.5, -(e.y - Math.sin(e.face) * 9), STREAK);
        backs.setXYZ(lines.count, -Math.cos(e.face) * c, -Math.sin(e.pitch), Math.sin(e.face) * c);
        lines.count += 1;
      }
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    }
    for (const a of [...coats, who, tips, backs]) a.needsUpdate = true;
    if (!marks && near < 1600 && port.runways.every(([x, y]) => ready(x, y))) marks = field(scene, port, ground);
    marks?.show(near, innerHeight * devicePixelRatio);
    sound(nearest, dream);
    beats(rotors);
  };
  return {
    step,
    tracks,
    port,
    at: (seconds: number) => {
      shift = seconds - Date.now() / 1000;
    },
    live: () => live,
  };
};
