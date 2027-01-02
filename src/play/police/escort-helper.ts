import type { Board } from "../../base/contracts/board.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Order, Person } from "../../life/people/person.ts";
import { small } from "../player/shrink-state.ts";
import { callOf, homes, type Walk, type Why, walked } from "./escort-rules.ts";
import type { Site } from "./theft-types.ts";

const NONE: Pick<Board, "arrows" | "counts" | "sight" | "hits" | "hurts" | "title" | "again"> = {
  arrows: [],
  counts: [],
  sight: "off",
  hits: 0,
  hurts: 0,
  title: "",
  again: false,
};
export const fetches = (site: Site, able: (p: Person) => boolean) => {
  let now: Walk = null,
    asks: Why | null = null,
    who: Person | null = null,
    words = "",
    way = 0;
  const off = (p: Person): number => Math.hypot(p.x - me.x, p.y - me.y),
    here = (p: Person): boolean => site.crowd()?.people.includes(p) === true && able(p);
  const nearest = (): Person | null => {
    let best: Person | null = null;
    for (const p of site.crowd()?.people ?? [])
      if (able(p) && off(p) < homes.sees && (!best || off(p) < off(best))) best = p;
    return best;
  };
  const drops = (): void => {
    now = who = asks = null;
    small.led = null;
  };
  return {
    tries: (why: Why): void => {
      if (!now) asks = why;
    },
    drops,
    holds: (): boolean => now?.does === "leads" || now?.does === "calls",
    step: (dt: number): Board | null => {
      if (!now && !asks) return null;
      const t = uni.uT.value,
        was = now?.does;
      if (!now) who = nearest();
      else if (who && now.does !== "calls" && now.does !== "rests" && !here(who)) {
        drops();
        return null;
      }
      now = walked(now, { t, far: who ? off(who) : null, asks });
      asks = null;
      if (!now || now.does === "rests") {
        if (was === "calls") {
          small.led = null;
          me.lift = 0;
          site.brings(homes.place.x, homes.place.y);
          site.turn(homes.place.face);
        }
        who = null;
        return null;
      }
      if (now.does === "leads" && who) {
        if (was !== "leads") {
          way = who.face;
          words = callOf(now.why, world.get().style, Math.random());
          if (now.why !== "solemn") note({ symbol: "", says: homes.says }, 2600);
        }
        const x = who.x - Math.sin(way) * homes.beside,
          y = who.y + Math.cos(way) * homes.beside,
          goes = Math.min(1, dt * 6),
          nx = me.x + (x - me.x) * goes,
          ny = me.y + (y - me.y) * goes;
        small.led = { face: way, pace: homes.pace2 };
        if (site.free(nx, ny)) {
          me.x = nx;
          me.y = ny;
        }
      }
      return now.does === "calls" ? { ...NONE, line: words, dims: true } : null;
    },
    order: (p: Person): Order | null => {
      if (p !== who || !now) return null;
      if (now.does === "comes") {
        const dx = me.x - p.x,
          dy = me.y - p.y,
          far = Math.hypot(dx, dy) || 1;
        return { act: "walk", pace: homes.pace, to: [dx / far, dy / far], keep: true };
      }
      return now.does === "leads"
        ? { act: "lead", pace: homes.pace2, to: [Math.cos(way), Math.sin(way)], keep: true }
        : null;
    },
  };
};
