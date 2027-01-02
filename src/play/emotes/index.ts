import { wrap } from "../../base/core/angle-wrap.ts";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note, see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Ride } from "../../life/traffic/traffic.ts";
import places from "../achievements/places.json" with { type: "json" };
import { hold } from "../player/held-item.ts";
import type { Player } from "../player/player.ts";
import { answers, solemn } from "./crowd-replies.ts";
import { begun, goneAt, LEAD, type Move, next, type Playing, pictureAt, rows } from "./emote-table.ts";

interface Site {
  pose: Player["pose"];
  turn: Player["turn"];
  push: (dx: number, dy: number) => void;
  crowd: () => Folk | null | undefined;
  rides: () => readonly Ride[];
}
const FPS = 30,
  SHOWS = 0.3,
  PATIENCE = 2,
  STICK = 0.3,
  BEHIND = 1.1,
  HILL = places.find((p) => p.name === "Parliament Hill");
const STICKS = ["walk", "look"] as const;
const free = { walk: false, look: false };
let site: Site | null = null,
  now: Playing | null = null,
  last: Move = "wave",
  waits = 0,
  way: readonly number[] = [],
  heard: () => void = () => {};
const danced: Partial<Record<Move, Move>> = {};
export const onHill = (): boolean => HILL !== undefined && Math.hypot(me.x - HILL.x, me.y - HILL.y) < HILL.far;
const pushed = (stick: "walk" | "look"): boolean => Math.hypot(...input.stick(stick)) > STICK;
const over = (): void => {
  now = null;
  heard();
};
export const emotes = {
  begin: (to: Site): void => {
    site = to;
  },
  now: (): Playing | null => now,
  outside: (): boolean => now !== null && rows[now.id].body === "whole",
  heard: (f: () => void): void => {
    heard = f;
  },
  able: (): boolean => {
    const p = site?.pose();
    return p !== undefined && !(p.ride || p.fly || p.sits || p.high || p.flat || hold.down);
  },
  stands: (): boolean => now !== null && rows[now.id].body === "whole" && now.t < now.ends,
  travels: (to: readonly number[]): void => {
    way = to;
  },
  start: (id: Move): void => {
    if (!site) return;
    if (!emotes.able()) {
      note({ symbol: "figure.walk", says: "Both feet on the ground first" });
      return;
    }
    const own = danced[id] ?? id,
      { body, next: then } = rows[own],
      whole = body === "whole",
      { face, speed } = site.pose();
    last = id;
    if (then) danced[id] = then as Move;
    if (see("hand") !== "empty") show("hand", "empty");
    if (whole || (speed < STICK && Math.abs(wrap(me.look - face)) > BEHIND)) site.turn(me.look);
    now = begun(own, whole && world.get().camera === "eyes" ? LEAD : 0);
    waits = 0;
    if (rows[own].says) answers.ready(site.crowd() ?? null);
    for (const s of STICKS) free[s] = !pushed(s);
    heard();
  },
  again: (): void => emotes.start(last),
  step: (dt: number): void => {
    if (!now || !site) return;
    if (hold.now && see("hand") === "empty" && now.t <= 0 && (waits += dt) < PATIENCE) return;
    for (const s of STICKS) free[s] ||= !pushed(s);
    const pose = site.pose(),
      row = rows[now.id],
      whole = row.body === "whole",
      was = now;
    now = next(was, dt, {
      stops: STICKS.some((s) => free[s] && pushed(s)) || pose.air !== null,
      off: !emotes.able() || see("hand") !== "empty" || hold.now !== null,
    });
    if (!now) {
      over();
      return;
    }
    if (row.says && was.t < SHOWS && now.t >= SHOWS) answers.shown(row.says, site.crowd() ?? null, site.rides());
    if (whole && !row.loops && way.length) {
      const [a, b] = [was, now].map((p) => goneAt(way, pictureAt(p, way.length, FPS))),
        d = b - a;
      if (d) site.push(Math.cos(pose.face) * d, Math.sin(pose.face) * d);
      if (was.t < was.ends && now.t >= now.ends && row.lasts && now.ends >= row.lasts && !solemn())
        happen("gestured", onHill() ? "cartwheel hill" : "cartwheel");
    }
  },
};
