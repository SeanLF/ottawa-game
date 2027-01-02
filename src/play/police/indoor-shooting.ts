import { me, uni } from "../../base/core/runtime-globals.ts";
import type { Person } from "../../life/people/crowd.ts";
import { alarm } from "../../life/traffic/alarm.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { panic } from "../../place/buildings/interiors/panic.ts";
import type { Blow, Body, Part } from "../games/zombies/gun-state.ts";
import { marks } from "../games/zombies/laser-dots.ts";
import type { noise } from "../games/zombies/melee-sounds.ts";
import { grazed, through } from "../games/zombies/shot-bystanders.ts";
import type { Rack } from "../games/zombies/weapon-rack.ts";
import type { ArmId } from "../melee/blades.ts";
import { bell } from "./alarm-bell.ts";
import type { Site } from "./index.ts";
import { oath } from "./officer-costume.ts";
import { CHILD, scold } from "./scold.ts";
import type { Siege } from "./siege.ts";
import { quiet } from "./weapon-free-rooms.ts";

export interface Guard {
  is: (p: Person) => boolean;
  hurt: (p: Person, part: Part, much?: number) => boolean;
  down: (p: Person) => void;
}
interface Target extends Body {
  p?: Person;
  who: { x: number; y: number; z: number; face: number };
  own: number;
  walks: boolean;
  high: boolean;
}
interface Range {
  home: Inside;
  rack: Rack<Target> | null;
  pools: ReturnType<typeof marks> | null;
}
const SCREAMS = 3,
  MORE = 5,
  EVERY = 1.3,
  HEARD = 30,
  STILL = 1.6,
  LIES = 0.9,
  SPREADS = 7,
  RED: [number, number, number] = [0.1, 0.002, 0.002],
  KNOWS = 40;
export const indoors = (
  view: NonNullable<Site["view"]>,
  sounds: ReturnType<typeof noise>,
  height: () => number,
  guard: Guard,
  did: (what: "bang" | "shot" | "splat" | "blow" | "mountie" | "indoors" | "child") => void,
) => {
  const rings = bell(),
    wounds: { at: { x: number; y: number; z: number; face: number }; t: number }[] = [];
  let range: Range | null = null,
    house: Inside | null = null,
    fired: Inside | null = null,
    last = -Infinity,
    began = 0,
    screams = 0,
    next = Infinity;
  const heard = (p: { x: number; y: number }): { left: number; far: number } => ({
    left: Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.look),
    far: Math.hypot(p.x - me.x, p.y - me.y),
  });
  const targets = (): Target[] => {
    if (!house || oath()) return [];
    const { folk, standers } = house.souls(height());
    return [
      ...(folk?.people ?? [])
        .filter(
          (p) =>
            folk &&
            !folk.child(p) &&
            !folk.spared(p) &&
            folk.parts.get(p)?.shown !== "pram" &&
            panic.of(p)?.does !== "hit",
        )
        .map(
          (p): Target => ({
            x: p.x,
            y: p.y,
            z: p.z,
            face: p.face,
            size: p.size,
            p,
            who: p,
            own: p.own,
            walks: true,
            high: folk?.nameOf(p).startsWith("Female") ?? false,
          }),
        ),
      ...(standers?.souls() ?? [])
        .filter((s) => !s.child && !s.spared && panic.of(s.who)?.does !== "hit")
        .map(
          (s): Target => ({
            x: s.x,
            y: s.y,
            z: s.z,
            face: s.face,
            size: s.size,
            who: s.who as Target["who"],
            own: s.own,
            walks: false,
            high: s.high,
          }),
        ),
    ];
  };
  const children = (): { x: number; y: number; z: number }[] => {
    const { folk, standers } = house?.souls(height()) ?? { folk: null, standers: null };
    return [...(folk?.people.filter(folk.child) ?? []), ...(standers?.souls().filter((s) => s.child) ?? [])];
  };
  const strike = ({ p, who, x, y, z, face, own, walks, high }: Target, part: Part, { by, soft, push }: Blow): void => {
    if (soft) {
      panic.ducks(who);
      if (soft !== "air") did(soft === "paint" ? "splat" : "blow");
      return;
    }
    if (house) panic.bangs(house, height());
    const mountie = p !== undefined && guard.is(p);
    if (mountie && !guard.hurt(p, part, push)) {
      sounds.cry(heard({ x, y }), high);
      did(by ? "blow" : "bang");
      return;
    }
    if (mountie) guard.down(p);
    panic.hits(who, { x, y, z, face, own }, walks);
    wounds.push({ at: panic.of(who) ?? who, t: uni.uT.value + STILL });
    sounds.cry(heard({ x, y }), high);
    did(mountie ? "mountie" : by ? "blow" : "shot");
  };
  const loads = async (own: Range): Promise<void> => {
    const { scene } = own.home,
      [{ rack }] = await Promise.all([
        import("../games/zombies/weapon-rack.ts"),
        house?.souls(height()).folk?.learn("undead-4"),
        house?.souls(height()).standers?.learn("undead-4"),
      ]),
      at = (x: number, y: number): number => house?.ground(x, y, height()) ?? height();
    const made = rack<Target>({
      view: {
        ...view,
        scene,
        breaks: undefined,
        hit: (px, py) => house?.hit(px, py) ?? null,
        wall: (x, y) => house !== null && house.ground(x, y, height()) === null,
        push: (dx, dy) => {
          if (house && house.ground(me.x + dx, me.y + dy, height()) !== null) {
            me.x += dx;
            me.y += dy;
          }
        },
      },
      sounds,
      hit: strike,
      others: targets,
      town: { ground: at, street: () => null },
      bleeds: () => true,
      past: (from, way, reach) => {
        if (
          children().some((c) => through(from, way, c, CHILD, reach + 2)) &&
          scold(house?.souls(height()).folk ?? null, uni.uT.value)
        )
          did("child");
        for (const t of targets()) if (grazed(from, way, t, reach + 2)) panic.ducks(t.who);
      },
    });
    if (range === own) own.rack = made;
    else made.stow();
  };
  const away = (): void => {
    range?.rack?.stow();
    range?.pools?.stow();
    range = null;
  };
  const bangs = (one: Inside): void => {
    const t = uni.uT.value,
      first = fired !== one;
    did("bang");
    if (first) {
      fired = one;
      began = t;
      screams = MORE;
      next = t + EVERY;
      did("indoors");
    }
    last = t;
    rings.rings(t);
    panic.bangs(one, height());
    alarm.raise({ kind: "shot", x: me.x, y: me.y, by: "player", t });
    if (first)
      targets()
        .map(heard)
        .filter((q) => q.far < HEARD)
        .sort((a, b) => a.far - b.far)
        .slice(0, SCREAMS)
        .forEach((way, k) => sounds.scream(way, 0.3 + k * 0.45));
  };
  const cries = (t: number): void => {
    if (!screams || t < next) return;
    const near = targets()
      .filter((p) => panic.of(p.who)?.does === "runs")
      .map(heard)
      .filter((q) => q.far < HEARD);
    screams -= 1;
    next = t + EVERY * (0.7 + Math.random());
    if (near.length) sounds.scream(near[Math.floor(Math.random() * near.length)], 0);
  };
  return {
    state: () => range?.rack?.state() ?? null,
    quiet: (one: Inside): boolean => quiet(one, one.called(me.x, me.y, height())),
    knows: (): boolean => house !== null && fired === house && uni.uT.value - last < KNOWS,
    siege: (): Siege | null =>
      house && fired === house ? { house, since: began, floor: height(), crowd: house.souls(height()).folk } : null,
    step: (dt: number, one: Inside | null, drawn: boolean, which: ArmId): void => {
      const t = uni.uT.value;
      if (range?.home.gone?.()) away();
      if (one !== house) {
        house = one;
        if (one && one !== fired) fired = null;
      }
      if (one && drawn) {
        if (range?.home.scene !== one.scene) {
          away();
          const own: Range = (range = { home: one, rack: null, pools: null });
          loads(own).catch((e: unknown) => {
            if (range === own) range = null;
            console.warn("no weapon indoors", String(e));
          });
        }
        if (which !== "fingergun") panic.readies(one, height());
      }
      if (range?.rack?.step(dt, drawn && one !== null, [], which).bang && one) bangs(one);
      while (wounds.length && wounds[0].t < t) {
        const { at } = wounds.shift()!;
        if (range)
          (range.pools ??= marks(range.home.scene)).put(
            [at.x - Math.cos(at.face) * LIES, at.y - Math.sin(at.face) * LIES, at.z],
            [0, 0, 1],
            0.9 + Math.random() * 0.5,
            RED,
            null,
            SPREADS,
          );
      }
      range?.pools?.spread(t);
      if (one) cries(t);
      else screams = 0;
      rings.step(t, one !== null);
      panic.step(dt, one);
    },
    away,
  };
};
