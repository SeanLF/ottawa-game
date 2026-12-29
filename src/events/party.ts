import * as THREE from "three";
import type { Company } from "../people/bodies";
import { lots, me } from "../core/core";
import { flags } from "./flags";
import { tee } from "../people/clothes";
import { CARVER } from "./ice/carver.ts";
import type { tools } from "./ice/tools";
import { TEAMS } from "./teams.ts";
import { doing, type Look, lookOf, turned } from "./guests.ts";
import { DYES } from "./mass/look.ts";
import type { Close } from "./mass";
import type { Spot } from "./shows";
import { worn } from "./worn";

export type Place = [
  x: number,
  y: number,
  face: number,
  does: string,
  lift?: number,
  sway?: number,
  team?: number,
  guide?: 1,
];
export interface Person {
  x: number;
  y: number;
  z: number | null;
  face: number;
  turn: number;
  kind: number;
  does: string;
  now: string;
  act: number[];
  since: number;
  size: number;
  seed: number;
  lift: number;
  sway: number;
  look: Look | null;
  guide: THREE.Color | null;
  tip?: number;
}
const PEOPLE = 95,
  BEAT = 5.2,
  LESSON = "feasts-1",
  OVER = 0.35,
  TOP = { long: 1.3, stick: 0.8, thick: 0.025 },
  POLE = { high: 4.6, long: 1.9, thick: 0.045, far: 420 },
  HAND = { long: 0.3, stick: 0.2, thick: 0.006 },
  LEADS = { long: 0.75, stick: 1.15, thick: 0.016 },
  LIVELY = new Set(["sways", "dances", "grooves", "waves"]),
  WIND = 0.5,
  HANDS = ["stand", "stand", "hear", "talk", "phone"];
export const party = (scene: THREE.Scene, folk: Company, height: (x: number, y: number) => number | null) => {
  const chance = lots(1620),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    quaternion = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    leans = new THREE.Quaternion(),
    across = new THREE.Vector3(1, 0, 0),
    hand = new THREE.Vector3(),
    other = new THREE.Vector3(),
    floors = new Map<string, number>(),
    shirts = new Map<number, number | null>();
  let cloth: Awaited<ReturnType<typeof flags>> | null = null,
    over: Awaited<ReturnType<typeof worn>> | null = null,
    sewn = false,
    asked = false,
    taught = false,
    learned = false,
    trade: ReturnType<typeof tools> | null = null,
    hired = false,
    now = 0,
    passed = 0,
    above: (Spot & { t: number }) | null = null;
  const flies = (): void => {
    if (sewn) return;
    sewn = true;
    flags(scene).then(
      (made) => {
        cloth = made;
      },
      (e: unknown) => {
        console.warn("no flags", String(e));
      },
    );
  };
  const learns = (): void => {
    if (taught) return;
    taught = true;
    folk.learn(LESSON).then(
      () => {
        learned = true;
      },
      (e: unknown) => {
        console.warn("nobody waves", String(e));
      },
    );
  };
  const asks = (): void => {
    if (asked) return;
    asked = true;
    flies();
    worn(scene, folk).then(
      (made) => {
        over = made;
      },
      (e: unknown) => {
        console.warn("no hats", String(e));
      },
    );
    learns();
  };
  const hires = (): void => {
    if (hired) return;
    hired = true;
    Promise.all([import("./ice/tools"), folk.learn(CARVER.lesson)]).then(
      ([m]) => {
        trade = m.tools(scene);
      },
      (e: unknown) => {
        console.warn("nobody carves", String(e));
      },
    );
  };
  const shirted = (kind: number): number | null => {
    const ready = shirts.get(kind);
    if (ready !== undefined) return ready;
    shirts.set(kind, null);
    folk.hire(folk.all[kind].id, "tee-1").then(
      (id) => {
        const clothed = folk.all.findIndex((one) => one.id === id);
        if (clothed >= 0) shirts.set(kind, clothed);
      },
      (error: unknown) => console.warn("no event shirt", String(error)),
    );
    return null;
  };
  const actOf = (kind: number, does: string): number[] => {
    const [first, count, fps] = folk.all[kind].acts[does] ?? folk.all[kind].acts.stand;
    return [first, count, fps, chance() * count, first, count, 0, 0];
  };
  const changes = (p: Person, does: string): void => {
    const [first, count, fps, from] = p.act;
    p.now = does;
    p.act = actOf(p.kind, does);
    p.act.splice(4, 3, first, count, (((now * fps + from) % count) + count) % count);
    p.since = now;
  };
  const person = ([x, y, face, does, lift = 0, sway = 0, team, guide]: Place, red: boolean): Person => {
    const kind = Math.floor(chance() * folk.grown),
      seed = Math.floor(chance() * 4096);
    if (red) asks();
    if (does === CARVER.does) hires();
    if (guide) flies();
    if (guide || LIVELY.has(does)) learns();
    return {
      x,
      y,
      z: null,
      face,
      turn: face,
      kind,
      does,
      now: does === CARVER.does || LIVELY.has(does) ? "stand" : does,
      guide: guide && team !== undefined ? new THREE.Color(TEAMS[team]) : null,
      act: actOf(kind, does),
      since: -1,
      size: 0.94 + chance() * 0.1,
      seed,
      lift,
      sway,
      look:
        team !== undefined
          ? { wear: tee(TEAMS[team], false, false), flag: false, worn: 0 }
          : red && lift === 0
            ? lookOf(seed)
            : null,
    };
  };
  const known = new WeakMap<Close, Person>(),
    of = (p: Close): Person => {
      const had = known.get(p);
      if (had) return had;
      const { seed, face, dye, leafed, painted, flag, worn: on } = p,
        made = {
          ...person([p.x, p.y, face, HANDS[seed % HANDS.length], 0, 0.05], true),
          kind: folk.all.findIndex((k) => k.id === p.body),
          seed,
          size: 0.98,
          z: p.z - 0.02,
          look: { wear: tee(DYES[dye], leafed, painted), flag, worn: on },
        };
      made.act = actOf(made.kind, made.does);
      known.set(p, made);
      return made;
    };
  return {
    person,
    none: (): void => {
      cloth?.begin();
      over?.begin();
      trade?.none();
    },
    begin: (t: number, sky: (Spot & { t: number }) | null): void => {
      passed = Math.min(0.1, Math.max(0, t - now));
      now = t;
      above = sky;
      if (sky) asks();
      folk.begin();
      cloth?.begin();
      over?.begin();
      trade?.none();
    },
    put: (p: Person): void => {
      const { x, y, kind, seed, sway, look, lift } = p;
      if (Math.hypot(x - me.x, y - me.y) > PEOPLE) return;
      p.z ??= height(x, y);
      if (p.z === null) return;
      const does =
          p.does === CARVER.does
            ? trade
              ? p.does
              : "stand"
            : LIVELY.has(p.does) && !learned
              ? "stand"
              : learned && lift === 0
                ? doing(p.does, seed, now, look?.flag === true, above && above.t)
                : p.does,
        sees = above !== null && lift === 0 && does !== "sit";
      if (does !== p.now) changes(p, does);
      p.act[7] = p.since < 0 ? 0 : Math.max(0, 1 - (now - p.since) / OVER);
      p.turn = turned(p.turn, sees && above ? Math.atan2(above.y - y, above.x - x) : p.face, passed);
      const calm = does === p.does ? 1 : 0.3,
        swing = sway * calm * Math.sin((now * BEAT) / 2 + (seed % 7) * 0.2),
        aside = sway * calm * 0.3 * Math.sin((now * BEAT) / 2 + (seed % 5) * 0.3),
        px = x - Math.sin(p.turn) * aside,
        py = y + Math.cos(p.turn) * aside;
      place.compose(
        at.set(px, p.z + 0.02 + lift, -py),
        p.tip
          ? quaternion.setFromAxisAngle(up, p.turn + Math.PI / 2).multiply(leans.setFromAxisAngle(across, p.tip))
          : quaternion.setFromAxisAngle(up, p.turn + swing + Math.PI / 2),
        size.setScalar(p.size),
      );
      const dressed = look ? shirted(kind) : null;
      folk.set(
        dressed ?? kind,
        px,
        py,
        place,
        p.act,
        seed,
        false,
        0,
        0,
        dressed === null ? null : (look?.wear ?? null),
      );
      if (trade && does === CARVER.does && folk.palm(kind, false, p.act, other) && folk.palm(kind, true, p.act, hand))
        trade.put(
          other.applyMatrix4(place),
          hand.applyMatrix4(place),
          p.turn + swing,
          (now * p.act[2] + p.act[3]) / p.act[1],
        );
      if (look?.worn && learned) over?.put(look.worn, kind, p.act, place);
      if (p.guide && cloth && folk.palm(kind, true, p.act, hand)) {
        hand.applyMatrix4(place);
        cloth.put(
          hand.x,
          -hand.z,
          hand.y + LEADS.stick * 0.8,
          LEADS.long,
          LEADS.stick,
          WIND + 0.4 * Math.sin(seed),
          0.12 * Math.sin(now * 1.7 + seed),
          seed * 0.7,
          0.1,
          LEADS.thick,
          p.guide,
        );
        return;
      }
      if (!look?.flag || !cloth || does === "phone" || does === "sit" || !folk.palm(kind, true, p.act, hand)) return;
      hand.applyMatrix4(place);
      const waves = does === "waves",
        beat = seed * 0.7;
      cloth.put(
        hand.x,
        -hand.z,
        hand.y + HAND.stick * (waves ? 1 : 0.8),
        HAND.long,
        HAND.stick * 1.2,
        WIND + 0.4 * Math.sin(beat),
        waves ? 0.35 * Math.sin(now * 6.28 + beat) : -0.12,
        beat,
        waves ? 0.12 : 0.05,
        HAND.thick,
      );
    },
    close(p: Close): void {
      this.put(Object.assign(of(p), { x: p.x, y: p.y }));
    },
    top: ([x, y, z]: [number, number, number]): void => {
      flies();
      if (cloth && Math.hypot(x - me.x, y - me.y) < POLE.far)
        cloth.put(
          x,
          y,
          z,
          TOP.long,
          TOP.stick,
          WIND + 0.2 * Math.sin(now * 0.5 + x),
          0,
          x * 1.3 + y,
          0.1 + 0.03 * Math.sin(now * 0.8 + y),
          TOP.thick,
        );
    },
    pole: ([x, y]: [number, number]): void => {
      if (!cloth || Math.hypot(x - me.x, y - me.y) > POLE.far) return;
      const key = `${x},${y}`,
        z = floors.get(key) ?? height(x, y);
      if (z === null) return;
      floors.set(key, z);
      cloth.put(
        x,
        y,
        z + POLE.high,
        POLE.long,
        POLE.high,
        WIND + 0.12 * Math.sin(now * 0.4 + x),
        0,
        x * 1.7 + y,
        0.09 + 0.02 * Math.sin(now * 0.7 + y),
        POLE.thick,
      );
    },
  };
};
