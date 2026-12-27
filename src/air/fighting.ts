import { note, show } from "../chrome/view";
import type { Duelling } from "../chrome/duel";
import { input } from "../core/controls";
import { me, uni } from "../core/core";
import { happen } from "../core/happens.ts";
import { sounds } from "../games/sounds";
import { FIGHTER } from "../planes/hull.ts";
import { type Guest, jet, jets, SMOKY } from "../planes/jet";
import { aside } from "../taking/chase.ts";
import type { Site } from "../taking";
import { begun, type Duel, fights, type Told, warns } from "./duel.ts";
import type { Air } from "./escorting.ts";
import { apart, fight, type Foe, free, goes, type Him, nose, type Point } from "./fight.ts";
import { flying, type Glow } from "./flying.ts";
import { marks } from "./marks.ts";
import { type Puff, smoke } from "./smoke.ts";
import type { tracers } from "./tracers.ts";

/** Layers over the flight in which the buttons of the fight stay his. */
const BESIDE = new Set(["riding", "fighter", "newer", "dogfight"]),
  FIRST = -7200,
  MANY = 80,
  SAYS = 9000,
  HALF = 0.5,
  AIM = 900,
  GONE = 7000,
  NEAR = 1500,
  /** So far up goes the nose of one that brakes. */ REARS = 0.7,
  HINTS = 12,
  LOWS = 100,
  /** A puff every so many metres of a missile's way, and no more at once. */ EVERY = 13,
  MOST = 6,
  FLARED = 0.045,
  DARK = 0.07,
  REACH = 350;
const PUFFS = {
  trail: { size: 5, grows: 9, lasts: 3.2, tone: 0 },
  flare: { size: 0.8, grows: 4, lasts: 2.2, tone: 0 },
  hurt: { size: 3, grows: 10, lasts: 3, tone: 1 },
  falls: { size: 13, grows: 14, lasts: 6, tone: 1 },
  spark: { size: 2.5, grows: 4, lasts: 0.35, tone: 2 },
  bang: { size: 7, grows: 26, lasts: 0.9, tone: 2 },
  cloud: { size: 9, grows: 34, lasts: 6, tone: 1 },
  pop: { size: 3, grows: 14, lasts: 2, tone: 1 },
} satisfies Record<string, Puff>;
const { play, rush, tone } = sounds();
const radio = (): void =>
  play((c) => {
    rush(c, 0.16, 0.12, 2600, 2200, undefined, 0, "bandpass");
    tone(c, 0.1, 0.1, 1150, 1150, "square", undefined, 0.1);
    rush(c, 0.12, 0.5, 2100, 1700, undefined, 0.2, "bandpass");
  });
const heard = {
  shot: (): void =>
    play((c) => {
      rush(c, 0.34, 0.07, 1700, 300);
      tone(c, 0.26, 0.06, 130, 60, "sawtooth");
    }),
  off: (far: number): void =>
    play((c) => {
      rush(c, 0.5, 1.3, 2600, 260, { left: 0, far, reach: REACH });
    }),
  none: (): void =>
    play((c) => {
      tone(c, 0.08, 0.07, 240, 200, "square");
    }),
  threw: (): void =>
    play((c) => {
      for (const k of [0, 0.07, 0.14, 0.21]) rush(c, 0.26, 0.16, 1200, 300, undefined, k);
    }),
  bang: (far: number): void =>
    play((c) => {
      rush(c, 0.9, 1.5, 900, 70, { left: 0, far, reach: REACH });
      tone(c, 0.6, 0.7, 70, 28, "sine", { left: 0, far, reach: REACH });
    }),
  /** While it looks for the lock, and once it has it. */
  looks: (): void =>
    play((c) => {
      tone(c, 0.07, 0.06, 760, 760, "triangle");
    }),
  locked: (): void =>
    play((c) => {
      tone(c, 0.08, 0.11, 1240, 1240, "triangle");
    }),
  warned: (): void =>
    play((c) => {
      tone(c, 0.12, 0.08, 980, 980, "square");
      tone(c, 0.12, 0.08, 700, 700, "square", undefined, 0.09);
    }),
};
const pressed = { missile: false, flares: false };
input.on("missile", () => {
  pressed.missile = true;
  return true;
});
input.on("flares", () => {
  pressed.flares = true;
  return true;
});
/** The fight that begins by itself when the Air Force comes after a stolen fighter. */
export const fighting = (
  site: Site,
  shots: () => ReturnType<typeof tracers> | null,
  /** All waves are down: so many leaves fewer. */ won: (leaves: number) => void,
) => {
  const { scene, camera } = site.view ?? {},
    top = site.above?.top ?? site.ground,
    low = (x: number, y: number): number => site.ground(x, y) ?? 0,
    floor = (x: number, y: number): number => (top(x, y) ?? 0) + fight.foe.floor;
  let duel: Duel | null = null,
    since: number | null = null,
    warned = 0,
    begins: number | null = null,
    over = false,
    home: Foe[] = [],
    drawn: { smoke: ReturnType<typeof smoke>; air: ReturnType<typeof flying>; marks: ReturnType<typeof marks> } | null =
      null,
    told = "",
    beeps = 0,
    alarms = 0,
    bangs = 0,
    puffed = 0,
    dark = 0,
    faced = 0,
    yaw = 0;
  const trails = new Map<string, Point>(),
    shows = (now: Duelling | null): void => {
      const next = JSON.stringify(now);
      if (next !== told) {
        told = next;
        show("duel", now);
      }
    };
  const leaves = (): void => {
    if (duel) home = [...home, ...duel.foes];
    duel = null;
    begins = null;
    warned = 0;
    input.layer("dogfight", false);
    shows(null);
  };
  const loads = (): void => {
    if (drawn || !scene || !camera) return;
    const made = { smoke: smoke(scene), air: flying(scene, low), marks: marks(camera) };
    drawn = made;
    void site.view?.warm([made.smoke.mesh, ...made.air.things]);
  };
  const falls = (f: Foe): void => {
    drawn?.smoke.puff(f, PUFFS.bang);
    drawn?.smoke.puff(f, PUFFS.cloud);
    heard.bang(Math.hypot(f.x - me.x, f.y - me.y));
    drawn?.air.leaves(f);
    jets.falls({ x: f.x, y: f.y, z: f.z, v: f.v, face: f.face, pitch: f.pitch, bank: f.bank }, FIGHTER, top);
  };
  const tells = (all: readonly Told[], him: Him, t: number): void => {
    for (const e of all) {
      if (e.what === "shot") {
        const w = nose(him.face, him.pitch),
          to = e.at ?? { x: him.x + w.x * AIM, y: him.y + w.y * AIM, z: him.z + w.z * AIM };
        shots()?.fires(
          { x: him.x + w.x * 8, y: him.y + w.y * 8, z: him.z + w.z * 8 },
          to,
          { vx: w.x * him.v, vy: w.y * him.v, up: w.z * him.v },
          t,
        );
        if (t > bangs) {
          bangs = t + 0.075;
          heard.shot();
        }
        if (e.at) drawn?.smoke.puff(e.at, PUFFS.spark);
      } else if (e.what === "launched") heard.off(e.missile.mine ? 5 : apart(e.missile, him));
      else if (e.what === "none") heard.none();
      else if (e.what === "threw") heard.threw();
      else if (e.what === "ends") drawn?.smoke.puff(e.missile, PUFFS.pop);
      else if (e.what === "hit") {
        drawn?.smoke.puff(e.missile, PUFFS.bang);
        heard.bang(5);
        jets.worn(fight.worn);
        if ((jet.now?.harm ?? 0) >= 1) input.run("bail");
      } else if (e.what === "downed") falls(e.foe);
      else if (e.what === "won") {
        over = true;
        note({ symbol: "airplane", says: "They give up." }, SAYS);
        won(fight.eases);
        happen("over", "dogfight won", Math.round(t - (begins ?? t)));
      } else if (e.what === "rests") note({ symbol: "airplane", says: "All down. More are on their way." }, SAYS);
      else if (e.what === "wave") {
        note({ symbol: "airplane", says: "Here they come." }, SAYS);
        radio();
      }
    }
  };
  return {
    /** `up`: he flies a stolen fighter and they come for him; `obeys`: he turns to the airport, and they wait with the fight. */
    step: (dt: number, { up, obeys, him: his }: { up: boolean; obeys: boolean; him: Omit<Him, "yaw"> }): Air => {
      if (dt > 0) {
        const by = Math.atan2(Math.sin(his.face - faced), Math.cos(his.face - faced)) / dt;
        yaw += ((Math.abs(by) < 3 ? by : 0) - yaw) * (1 - Math.exp(-6 * dt));
        faced = his.face;
      }
      const him: Him = { ...his, yaw },
        t = uni.uT.value,
        may = up && free(him, me.lift);
      if (!up) {
        if (duel) leaves();
        since = null;
        over = false;
      } else since ??= t;
      if (up && !duel && !over && since !== null && t - since > fight.begins) {
        loads();
        duel = begun(him, t);
        note({ symbol: "airplane", says: "Follow us and land." }, SAYS);
        radio();
      }
      if (duel) {
        const hands = input.layers.every((l) => BESIDE.has(l)),
          cannon = hands && input.hold("cannon") > 0.4,
          wants = pressed.missile || cannon;
        input.layer("dogfight", hands);
        if (begins === null) {
          if (duel.foes.some((f) => apart(f, him) < NEAR) && !obeys) warned += dt;
          if (may && (warned > fight.warns || wants)) {
            begins = t;
            duel = { ...duel, theirs: t - 3 };
          }
        }
        const next = fights(
          duel,
          him,
          { cannon, missile: hands && pressed.missile, flares: hands && pressed.flares },
          { t, dt, may: may && begins !== null, floor },
        );
        duel = next.now;
        tells(next.told, him, t);
      }
      pressed.missile = pressed.flares = false;
      home = home.map((f) => goes(f, floor(f.x, f.y), dt)).filter((f) => apart(f, him) < GONE);
      const foes = duel ? [...duel.foes, ...home] : home,
        comes = duel && warns(duel, him);
      jet.guests = [
        ...jet.guests.filter((g) => g.id > FIRST || g.id < FIRST - MANY),
        ...foes.map(
          (f): Guest => ({
            id: FIRST - (f.id % MANY),
            kind: FIGHTER,
            x: f.x,
            y: f.y,
            z: f.z,
            way: f.face,
            pitch: f.pitch + (f.role === "brakes" ? REARS * Math.min(1, (t - f.since) * 2) : 0),
            bank: f.bank,
            speed: f.v,
            flies: true,
          }),
        ),
      ];
      if (drawn) {
        const { smoke: puffs, air } = drawn,
          missiles = duel?.missiles ?? [],
          flares = duel?.flares ?? [];
        const lays = (id: string, to: Point, puff: Puff, every: number): string => {
          const from = trails.get(id) ?? to,
            many = Math.min(MOST, Math.floor(apart(from, to) / every));
          for (let k = 1; k <= many; k += 1) {
            const s = k / many;
            puffs.puff(
              { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, z: from.z + (to.z - from.z) * s },
              puff,
            );
          }
          if (many || from === to) trails.set(id, { x: to.x, y: to.y, z: to.z });
          return id;
        };
        const lying = new Set([
          ...missiles.map((m) => lays(`missile ${m.id}`, m, PUFFS.trail, EVERY)),
          ...jet.empty.filter((e) => e.others).map((e) => lays(`plane ${e.id}`, e, PUFFS.falls, EVERY)),
        ]);
        for (const id of trails.keys()) if (!lying.has(id)) trails.delete(id);
        if (t > puffed) {
          puffed = t + FLARED;
          for (const f of flares) puffs.puff(f, PUFFS.flare);
        }
        if (t > dark) {
          dark = t + DARK;
          for (const f of foes) if (f.hp < SMOKY + 0.2) puffs.puff(f, PUFFS.hurt);
        }
        const glows: Glow[] = [
          ...missiles.map((m) => ({
            x: m.x - m.vx * 0.004,
            y: m.y - m.vy * 0.004,
            z: m.z - m.vz * 0.004,
            size: 0.35,
            hot: true,
          })),
          ...flares.map((f) => ({
            x: f.x,
            y: f.y,
            z: f.z,
            size: 0.7 * (1 - (t - f.born) / fight.flares.lasts / 2),
            hot: false,
          })),
        ];
        if (camera) air.draws(missiles, glows, camera.position);
        air.step(dt);
        puffs.step();
      }
      if (!duel) return { seen: false, arrows: [], spots: home.map(({ x, y }) => ({ x, y })), waits: false };
      const { lock, waves } = duel,
        target = duel.foes.find((f) => f.id === lock.id) ?? null;
      if (target && t > beeps) {
        beeps = t + (lock.on ? 0.13 : 0.3);
        if (lock.on && may) heard.locked();
        else heard.looks();
      }
      if (comes && t > alarms) {
        alarms = t + Math.max(0.2, Math.min(0.6, comes.far / 1400));
        heard.warned();
      }
      shows(
        begins === null || (!duel.foes.length && waves.phase === "won")
          ? null
          : {
              lock: !target ? "none" : lock.on && may ? "on" : "takes",
              missiles: [duel.missile.now, fight.missile.many],
              flares: [duel.flare.now, fight.flares.many],
              wave: fight.waves.length > 1 ? [waves.n + 1, fight.waves.length] : null,
              warned: comes?.now ?? false,
              quiet: !may,
            },
      );
      const w = nose(him.face, him.pitch),
        aim: Point = { x: him.x + w.x * AIM, y: him.y + w.y * AIM, z: him.z + w.z * AIM };
      drawn?.marks.step({
        aim,
        target,
        share: lock.held / fight.lock.takes,
        missile: comes?.missile ?? null,
        far: comes?.far ?? 0,
      });
      return {
        seen: duel.foes.length > 0,
        arrows: duel.foes.map((f) => aside(me, me.look, f, HALF)).filter((a) => a !== null),
        spots: duel.foes.map(({ x, y }) => ({ x, y })),
        waits: false,
      };
    },
    /** The buttons of the fight, for its first seconds. */
    hint: (): { action: string; says: string }[] | null =>
      duel && begins !== null && uni.uT.value - begins < HINTS && me.lift > LOWS
        ? [
            { action: "cannon", says: "Cannon" },
            { action: "missile", says: "Missile" },
            { action: "flares", says: "Flares" },
          ]
        : null,
    /** For whoever checks it. */
    now: () => ({ duel, begins, home, over, pilots: drawn?.air.pilots() ?? [] }),
  };
};
