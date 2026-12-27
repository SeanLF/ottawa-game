import { cityOf } from "../cities/city";
import * as THREE from "three";
import { clear } from "../air/hunter.ts";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import type { Body } from "../games/zombies/gun.ts";
import { sounds } from "../games/sounds";
import { WORN } from "../people/clothes.ts";
import { sirens } from "../player/calls";
import { offered } from "../seats/places.ts";
import { ear } from "../sound/ear.ts";
import { out as door } from "../sound/out.ts";
import { recorded } from "../sound/recorded";
import { signals } from "../street/signals";
import { coat, solid } from "../water/boats";
import { flooding } from "../water/flood.ts";
import type { waterside } from "../water/life";
import { cutter, DEEP, LAMPS, letters } from "../water/police.ts";
import { world } from "../core/world";
import { aside } from "./chase.ts";
import { table } from "./drivers.ts";
import { allowed, type Him, NONE, type Patrol, patrol, patrols, struck } from "./patrol.ts";
import type { Site } from ".";

const ID = -7201,
  SAYS = 5200,
  HALF = 0.5,
  SEAT = 0.46,
  AFLOAT = 1.6,
  REACH = 60,
  FRONT = 0.35,
  RED = "#d52b1e",
  HELD = 9,
  BROAD = 4.2,
  HUMS = 0.16;
const SEATS: readonly [ahead: number, high: number][] = [
  [-0.78, 0.7],
  [1.05, 0.6],
];
/** The hum of the small motor. */
const motor = () => {
  let gain: GainNode | null = null,
    tone: OscillatorNode | null = null;
  return (far: number, v: number): void => {
    const c = ear(),
      much = document.hidden || !Number.isFinite(far) ? 0 : HUMS / (1 + (far / 16) ** 2);
    if (!c || (!gain && much < 0.002)) return;
    if (!gain || !tone) {
      const low = new BiquadFilterNode(c, { type: "lowpass", frequency: 520 });
      gain = new GainNode(c, { gain: 0 });
      tone = new OscillatorNode(c, { type: "sawtooth", frequency: 60 });
      tone.connect(low).connect(gain).connect(door(c));
      tone.start();
    }
    gain.gain.setTargetAtTime(much, c.currentTime, 0.2);
    tone.frequency.setTargetAtTime(52 + 11 * Math.abs(v), c.currentTime, 0.25);
  };
};
export interface Afloat {
  seen: boolean;
  held: number | null;
  arrows: number[];
  spots: {
    x: number;
    y: number;
    face: number;
    tone: string;
  }[] /** He sits in a boat: they follow him along the bank as well. */;
  his: boolean;
}
const QUIET: Afloat = { seen: false, held: null, arrows: [], spots: [], his: false };
/** The police on the water: they come where he is afloat, lie beside him and have him. */
export const launches = (site: Site, canal: () => Awaited<ReturnType<typeof waterside>> | null) => {
  const scene = site.view?.scene,
    { say, wants } = recorded(sounds()),
    { sound: siren, each } = sirens["police-suv"],
    hums = motor(),
    place = new THREE.Matrix4(),
    at3 = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1),
    crew: { kind: number; act: number[] }[] = [];
  let now: Patrol = NONE,
    look: { whole: THREE.Group; lamps: ReturnType<typeof signals> } | null = null,
    asked = false,
    wailed = -99,
    flood: ReturnType<typeof flooding> | null = null;
  const load = (folk: NonNullable<ReturnType<typeof canal>>["folk"]): void => {
    asked = true;
    wants(siren);
    const { bodies, suit, cut, coat: cloth, second, leather } = table.clothes.officer,
      hex = (c: string): number => Number.parseInt(c.slice(1), 16);
    Promise.all(
      bodies
        .slice(0, 2)
        .map((b) => folk.hire(b, suit, { cut, wear: [hex(cloth), hex(second), hex(leather), WORN.hat + WORN.boots] })),
    )
      .then((ids) => {
        for (const id of ids) {
          const kind = folk.all.findIndex((k) => k.id === id),
            [first, count, fps] = folk.all[kind].acts.sit;
          crew.push({ kind, act: [first, count, fps, crew.length * 17] });
        }
      })
      .catch((e: unknown) => {
        console.warn("nobody on the police boat", String(e));
      });
    if (!scene) return;
    const whole = new THREE.Group(),
      body = new THREE.Mesh(solid(cutter), coat),
      words = letters(),
      lamps = signals(scene),
      made = { whole, lamps };
    body.castShadow = body.receiveShadow = true;
    whole.add(body, words);
    whole.name = "police boat";
    whole.visible = false;
    scene.add(whole);
    (site.view?.warm([whole]) ?? Promise.resolve()).then(
      () => {
        look = made;
      },
      () => {
        look = made;
      },
    );
  };
  const draws = (water: NonNullable<ReturnType<typeof canal>>, t: number): void => {
    if (!look) return;
    const l = now.launch;
    look.whole.visible = l !== null;
    look.lamps.begin();
    if (l) {
      const { x, y, z, face, v } = l.at,
        c = Math.cos(face),
        s = Math.sin(face),
        bob = Math.sin(t * 1.7) * 0.02,
        fast = Math.max(0, v) / patrol.boat.pace;
      look.whole.position.set(x, z - DEEP + bob + fast * 0.05, -y);
      look.whole.rotation.set(0, face, fast * 0.06, "YZX");
      if (l.does !== "drifts")
        look.lamps.siren(place.compose(at3.set(x, z - DEEP + bob, -y), turn.setFromAxisAngle(up, face), one), LAMPS);
      crew.forEach(({ kind, act }, k) => {
        const [ahead, high] = SEATS[k];
        water.folk.put(
          kind,
          x + c * ahead,
          y + s * ahead,
          z - DEEP + bob + high - SEAT + ahead * fast * 0.06,
          face,
          1,
          act,
          k,
        );
      });
      water.wake?.(x, y, z, face, v, patrol.boat.long);
    }
    look.lamps.end();
  };
  return {
    id: ID,
    /** `leaves` is 0 where nobody comes for him. `child`: it is only brought to the bank. */
    step: (
      dt: number,
      { leaves, z, face, child }: { leaves: number; z: number; face: number; child: boolean },
    ): Afloat => {
      const water = canal(),
        t = uni.uT.value,
        own = water?.his(),
        drives = own?.model === "police-boat" ? own.now().v : null,
        still = (): void => {
          hums(drives === null ? Infinity : 0, drives ?? 0);
        };
      if (!water || (!now.launch && !leaves)) {
        if (now.since !== null) now = { ...now, since: null };
        still();
        return QUIET;
      }
      const mine = water.his(),
        boat = mine?.now(),
        open = water.openWater(),
        level = open ? water.water(me.x, me.y) : null,
        afloat = mine !== null || (level !== null && z - level < AFLOAT && !offered.carried);
      if (!open || !cityOf(world.get().style).police.boat) {
        now = NONE;
        draws(water, t);
        still();
        return { ...QUIET, his: mine !== null };
      }
      if (!now.launch && !afloat) {
        now = { ...now, since: null };
        still();
        return QUIET;
      }
      if (!asked) load(water.folk);
      const allows = allowed(water.water);
      flood ??= flooding(allows, patrol.flood);
      flood.step(me, t);
      const him: Him = {
          x: boat?.x ?? me.x,
          y: boat?.y ?? me.y,
          z: boat?.z ?? z,
          face: boat?.face ?? face,
          v: boat?.v ?? 0,
          long: mine ? water.sizes[mine.model].long : 0,
          wide: mine ? water.sizes[mine.model].wide : 0,
          heavy: mine ? patrol.weighs[mine.model] : 80,
          pace: mine?.pace() ?? 0,
          afloat,
          leaves,
        },
        top = site.above?.top ?? site.ground;
      const next = patrols(
        now,
        him,
        {
          water: allows,
          flood: flood.field,
          clear: (a, b) => clear(a, b, top),
          inView: (p) => {
            const x = p.x - me.x,
              y = p.y - me.y,
              far = Math.hypot(x, y);
            return (
              far < REACH ||
              (x * Math.cos(me.look) + y * Math.sin(me.look) > far * FRONT && clear({ ...p, z: him.z + 1 }, him, top))
            );
          },
        },
        t,
        dt,
        Math.random,
      );
      now = next.patrol;
      if (next.push) mine?.shoves(next.push.x, next.push.y, next.push.spin);
      if (next.came)
        note({ symbol: "", says: child ? "Back to the bank, please." : "A police boat. Get to the bank" }, SAYS);
      if (next.has && child) offered.off = true;
      draws(water, t);
      const l = now.launch,
        runs = l !== null && l.does !== "drifts",
        far = l ? Math.hypot(l.at.x - me.x, l.at.y - me.y) : Infinity,
        left = l ? Math.sin(Math.atan2(l.at.y - me.y, l.at.x - me.x) - me.look) : 0;
      if (drives === null) hums(runs ? far : Infinity, l?.at.v ?? 0);
      else still();
      if (runs && l.does === "comes" && t - wailed > each) {
        wailed = t;
        say(siren, { left, far });
      }
      return {
        seen: next.sees && !child,
        held: next.has && !child ? t - HELD : null,
        arrows: runs && next.sees ? [aside(me, me.look, l.at, HALF)].filter((a) => a !== null) : [],
        spots: runs ? [{ x: l.at.x, y: l.at.y, face: l.at.face, tone: RED }] : [],
        his: mine !== null,
      };
    },
    /** What a shot can meet: the motor and the hull, not those who sit in it. */
    bodies: (): (Body & { flyer: number })[] => {
      const l = now.launch;
      return l && l.does !== "drifts"
        ? [{ flyer: ID, x: l.at.x, y: l.at.y, z: l.at.z - 0.5, face: l.at.face, size: 1, wide: BROAD }]
        : [];
    },
    /** It is hit. Says whether that stopped its motor. */
    down: (): boolean => {
      const was = now.launch?.does;
      now = struck(now, uni.uT.value);
      say("dent", { left: 0, far: now.launch ? Math.hypot(now.launch.at.x - me.x, now.launch.at.y - me.y) : 40 });
      return now.launch?.does === "drifts" && was !== "drifts";
    },
    now: (): Patrol => now,
  };
};
