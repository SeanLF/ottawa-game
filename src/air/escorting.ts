import { cityOf } from "../cities/city";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import { sounds } from "../games/sounds";
import { FIGHTER } from "../planes/hull.ts";
import { FIELD, type Guest, jet, jets } from "../planes/jet";
import { crafts } from "../planes/run.ts";
import { aside } from "../taking/chase.ts";
import type { Site } from "../taking";
import { world } from "../core/world";
import { arrive, type Body, escort, type Escort, escorts, flown, NONE, type Says, slot, type Wing } from "./escort.ts";
import { fighting } from "./fighting.ts";
import { tracers } from "./tracers.ts";

const ID = -7101,
  NEAR = 110,
  SAYS = 9000,
  HALF = 0.5,
  AWAY = 260,
  PAST = 60,
  DEAD = 1,
  WORDS: Record<Says, string> = {
    follow: "Follow us and land.",
    last: "Last warning. Follow us and land.",
    warned: "They are shooting. Follow them and land.",
    lost: "They have lost you.",
  };
const { play, rush, tone } = sounds(),
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const radio = (): void =>
  play((c) => {
    rush(c, 0.16, 0.12, 2600, 2200, undefined, 0, "bandpass");
    tone(c, 0.1, 0.1, 1150, 1150, "square", undefined, 0.1);
    rush(c, 0.12, 0.5, 2100, 1700, undefined, 0.2, "bandpass");
  });
const guns = (far: number): void =>
  play((c) => {
    for (let k = 0; k < 18; k += 1) {
      rush(c, 0.42, 0.09, 1500, 260, { left: 0, far, reach: 160 }, k * 0.055);
      tone(c, 0.3, 0.07, 120, 60, "sawtooth", { left: 0, far, reach: 160 }, k * 0.055);
    }
  });
export interface Air {
  seen: boolean;
  arrows: number[];
  spots: { x: number; y: number }[] /** He came down at the airport with them beside him: the police wait there. */;
  waits: boolean;
}
const QUIET: Air = { seen: false, arrows: [], spots: [], waits: false };
/** The two fighters that come after a stolen plane. The planes draw them and give them their sound. */
export const escorting = (site: Site, won: (leaves: number) => void) => {
  const { scene } = site.view ?? {},
    top = site.above?.top ?? site.ground,
    was = { x: me.x, y: me.y, z: 0 };
  let state: Escort = NONE,
    wings: Wing[] = [],
    shots: ReturnType<typeof tracers> | null = null,
    stolen: number | null = null,
    burst: { until: number; kind: "past" | "miss" | "hit" } | null = null,
    waits = false;
  const duel = fighting(site, () => (scene ? (shots ??= tracers(scene)) : null), won);
  return {
    /** He has just taken the plane that he sits in, and it is not his. */
    steals: (): void => {
      stolen = jet.now?.id ?? null;
    },
    /** `on`: whether anybody comes for him at all, in this city, at his age and in this game. */
    step: (
      dt: number,
      { on, z, leaves, vx, vy }: { on: boolean; z: number; leaves: number; vx: number; vy: number },
    ): Air => {
      const t = uni.uT.value,
        plane = jet.now,
        { run } = jet,
        kind = escort.kinds.find((k) => k.kind === plane?.kind),
        mine = on && cityOf(world.get().style).escort,
        up =
          mine && plane !== null && kind !== undefined && !run.down && (plane.id === stolen || leaves >= escort.leaves);
      const fights = up && kind.shoots,
        homing = Math.abs(wrap(Math.atan2(FIELD[1] - me.y, FIELD[0] - me.x) - run.face)) < escort.obeys,
        air = duel.step(dt, {
          up: fights,
          obeys: homing,
          him: {
            x: me.x,
            y: me.y,
            z,
            face: run.face,
            pitch: run.pitch,
            v: run.v,
            turns: Math.abs(run.bank) / crafts.fighter.air.bank,
            act: run.aero?.act ?? null,
          },
        });
      if (fights) {
        state = NONE;
        wings = [];
        shots?.step(t);
        jet.guests = jet.guests.filter((g) => g.id > ID || g.id < ID - 1);
        return air;
      }
      if (state.phase === "none" && !up && !wings.length) {
        waits &&= mine && leaves > 0;
        if (jet.guests.length) jet.guests = jet.guests.filter((g) => g.id > ID || g.id < ID - 1);
        shots?.step(t);
        return waits ? { ...QUIET, waits } : QUIET;
      }
      const climb = dt > 0 ? (z - was.z) / dt : 0,
        him: Body = { x: me.x, y: me.y, z, face: run.face, vx, vy, up: Math.abs(climb) < 400 ? climb : 0 },
        port = Math.hypot(FIELD[0] - me.x, FIELD[1] - me.y),
        home = Math.atan2(FIELD[1] - me.y, FIELD[0] - me.x);
      Object.assign(was, { x: me.x, y: me.y, z });
      const beside =
          wings.length > 0 &&
          wings.some(
            (w) => Math.hypot(w.x - me.x, w.y - me.y, w.z - z) < (state.phase === "comes" ? NEAR : NEAR + escort.tail),
          ),
        before = state.phase;
      const next = escorts(
        state,
        {
          x: me.x,
          y: me.y,
          up,
          shoots: kind?.shoots ?? false,
          lift: me.lift,
          turns: Math.abs(run.bank) / crafts.fighter.air.bank,
          obeys: Math.abs(wrap(home - run.face)) < escort.obeys || (port < escort.port && me.lift < escort.low * 5),
          dead: (plane?.harm ?? 0) >= DEAD,
          beside,
        },
        t,
        dt,
      );
      state = next.state;
      if (state.phase === "comes" && !wings.length) wings = arrive(him);
      if (
        state.phase === "home" &&
        before !== "home" &&
        before !== "waits" &&
        before !== "comes" &&
        port < escort.port &&
        me.lift < 3
      )
        waits = true;
      if (next.says) {
        note({ symbol: "airplane", says: WORDS[next.says] }, SAYS);
        if (next.says !== "lost") radio();
      }
      if (next.fires && wings.length) {
        burst = { until: t + (next.fires === "past" ? escort.burst : 1), kind: next.fires };
        guns(next.fires === "past" ? 40 : escort.tail);
      }
      const tails =
          state.phase === "burst" ||
          state.phase === "hits" ||
          (state.phase === "last" && t - state.since > escort.warns / 2),
        away = Math.atan2(me.y - escort.hill[1], me.x - escort.hill[0]),
        rocks =
          (state.phase === "first" || state.phase === "last") && t - state.spoke < escort.rocks
            ? Math.sin((t - state.spoke) * 3.2) * 0.55
            : 0;
      wings = wings.map((w, k) => {
        const leaves2 = state.phase === "home",
          floor = Math.max(top(w.x, w.y), top(w.x + w.vx * 2, w.y + w.vy * 2)) + escort.floor;
        return leaves2
          ? flown(
              w,
              {
                x: w.x + Math.cos(away + (k ? 0.5 : -0.5)) * 900,
                y: w.y + Math.sin(away + (k ? 0.5 : -0.5)) * 900,
                z: w.z + 160,
              },
              { vx: 0, vy: 0, up: 0 },
              floor,
              dt,
            )
          : flown(w, slot(him, k ? -1 : 1, tails && k === 1), him, floor, dt);
      });
      if (state.phase === "home" && wings.every((w) => Math.hypot(w.x - me.x, w.y - me.y) > escort.gone)) {
        wings = [];
        if (!up) state = NONE;
      }
      if (burst && t > burst.until) {
        if (burst.kind === "hit" && up) jets.worn(escort.wear);
        burst = null;
      }
      if (burst && scene && wings.length) {
        shots ??= tracers(scene);
        const gun = wings[1],
          c = Math.cos(him.face),
          s = Math.sin(him.face),
          wild = burst.kind === "miss" ? 14 : burst.kind === "hit" ? 1.5 : 3,
          off = (): number => (Math.random() - 0.5) * 2 * wild,
          ahead = burst.kind === "past" ? PAST : 0,
          wide = burst.kind === "hit" ? 0 : 9;
        shots.fires(
          { x: gun.x, y: gun.y, z: gun.z + 1 },
          {
            x: him.x + c * ahead + off() - s * wide,
            y: him.y + s * ahead + off() + c * wide,
            z: him.z + 1.5 + off() + (burst.kind === "hit" ? 0 : 4),
          },
          him,
          t,
        );
      }
      shots?.step(t);
      jet.guests = [
        ...jet.guests.filter((g) => g.id > ID || g.id < ID - 1),
        ...wings.map(
          (w, k): Guest => ({
            id: ID - k,
            kind: FIGHTER,
            x: w.x,
            y: w.y,
            z: w.z,
            way: w.face,
            pitch: w.pitch,
            bank: w.bank + rocks,
            speed: Math.hypot(w.vx, w.vy),
            flies: true,
          }),
        ),
      ];
      const near = state.phase === "home" ? [] : wings.filter((w) => Math.hypot(w.x - me.x, w.y - me.y) < escort.from);
      return {
        seen: up && near.some((w) => Math.hypot(w.x - me.x, w.y - me.y) < AWAY * 2),
        arrows: near.map((w) => aside(me, me.look, w, HALF)).filter((a) => a !== null),
        spots: near.map(({ x, y }) => ({ x, y })),
        waits,
      };
    },
    hint: duel.hint,
    /** For whoever checks it. */
    duel: duel.now,
    now: (): { state: Escort; wings: readonly Wing[]; stolen: number | null } => ({ state, wings, stolen }),
  };
};
