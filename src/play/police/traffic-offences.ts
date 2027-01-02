import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { world } from "../../base/core/world-settings.ts";
import { crossed, manners, speeding } from "../../place/street/street-life/manners.ts";
import {
  pulled as asked,
  holding,
  type Offence,
  offences,
  type Rolls,
  rolled,
  type Stop,
  stopping,
  wrong,
} from "../../place/street/street-life/tickets.ts";
import { engined, glass } from "../drinking/drink-state.ts";
import { filled, table } from "../drinking/rules.ts";
import { purse } from "../money/index.ts";
import { money } from "../money/rules.ts";
import { taken } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { signal } from "../rides/horn-signals.ts";
import type { guards } from "./guards.ts";
import type { wanted } from "./law-enforcement.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  leave: (roll?: { vx: number; vy: number }) => void;
  posts: ReturnType<typeof guards>;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
}

export const trafficOffences = (state: TheftState, needs: Needs) => {
  let lit: readonly number[] = [],
    flashed = -99,
    radar = -99,
    landed = -99,
    judged = 0,
    held = 0,
    hooted = -99,
    doing: Offence | null = null,
    halted: Stop | null = null,
    rolls: Rolls = { near: false, slowest: Infinity },
    checks = -99;
  const minds = (pose: ReturnType<typeof needs.site.pose>): void => {
    const row = pose.ride ? rows[pose.ride as Vehicle] : null,
      street = needs.site.street(),
      t = uni.uT.value;
    if (pose.trips) landed = t;
    if (t - landed < 1.5) {
      lit = street?.lights.at(me.x, me.y) ?? [];
      return;
    }
    if (!street || !row || !(row.engine || row.motor) || me.lift > 1 || me.dream > 0) {
      lit = [];
      return;
    }
    const dx = Math.cos(pose.face),
      dy = Math.sin(pose.face),
      now = street.lights.at(me.x, me.y),
      k = crossed(now, lit, pose.speed, (one) => street.lights.red(one, dx, dy));
    lit = now;
    if (k !== null && t - flashed > manners.camera.again) {
      flashed = t;
      happen("flashed", undefined, manners.camera.fine);
    }
    if (past()) return;
    const dt = Math.min(0.2, t - judged),
      on = holding(street.streets(me.x, me.y, dx, dy)),
      allowed = street.limit(me.x, me.y);
    judged = t;
    const [next, ran] = rolled(rolls, on?.sign ?? null, pose.speed),
      does = ran
        ? ("stop" as const)
        : wrong({
            on,
            crossing: street.crossing(me.x, me.y),
            slab: needs.site.under?.(me.x, me.y) === "slab",
            speed: pose.speed,
            speeds: allowed !== null && speeding(pose.speed, allowed),
          });
    rolls = next;
    held = does !== null && does === doing ? held + dt : 0;
    doing = does;
    const done = does && held >= offences[does].for && !signal.wails && !needs.law.leaves() ? does : null,
      seen = done && !halted && t - radar > stopping.again ? street.patrol(me, stopping.sees) : null;
    if (done && !seen && !halted && (done === "wrong" || done === "walk") && t - hooted > 6) {
      hooted = t;
      street.hoots(me.x, me.y);
    }
    const about = halted,
      [after, turn] = asked(halted, { t, seen: seen ? done : null, speed: pose.speed });
    halted = after;
    if (turn) radar = t;
    if (turn === "asked" && halted) {
      post({
        title: "Police: pull over",
        line: offences[halted.what].says,
        symbol: "exclamationmark.triangle.fill",
        least: stopping.waits * 1000,
      });
    }
    if (turn === "ticket" && about) {
      const { says, fine } = offences[about.what];
      happen("ticketed", about.what, fine);
      post({ title: says, line: `Ticket: ${money(fine, false)}. Drive safely, eh.`, ...purse.news });
    }
    if (turn === "fled") needs.did("fled", true);
  };
  const tested = (pose: ReturnType<typeof needs.site.pose>): void => {
    const t = uni.uT.value,
      { looks, pace, bars } = table.drives,
      street = needs.site.street();
    if (t < checks || pose.speed < pace || !engined(pose.ride) || !glass.drives()) return;
    checks = t + looks;
    if (!needs.posts.watched().seen && !street?.patrol(me, manners.radar.sees)) return;
    const sum = needs.law.stops("impaired"),
      { title, line } = table.says.stopped;
    checks = t + bars;
    if (sum === null) return;
    glass.bars();
    state.sound.call({ left: 0, far: 6 });
    needs.site.turn(pose.face);
    if (taken.now) needs.leave();
    world.set({ ride: "walk" });
    post({ title, line: filled(line, { money: money(sum, past()) }), symbol: "steeringwheel", least: SHOW * 4 });
  };
  return { minds, tested };
};
