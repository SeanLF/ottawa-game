import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { chillOf, coated, WORN } from "../../life/people/clothes.ts";
import type { Folk } from "../../life/people/crowd.ts";
import type { Order, Person } from "../../life/people/person.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { alongOf, driverOf, lineOf, mateOf, moans, type Phase, table, temperOf, type Who, whoOf } from "./drivers.ts";
import { upset } from "./vehicle-theft.ts";

interface Robbed {
  since: number;
  who: Who;
  phases: readonly Phase[];
  grips: number;
  tried: boolean;
}
const FACES = 0.02,
  AWAY = 1.4,
  LATELY = 9,
  FILMS = "alarmed-1",
  hex = (c: string): number => Number.parseInt(c.slice(1), 16);
export const owners = () => {
  const robbed = new Map<Person, Robbed>(),
    ids = new Map<string, Map<string, string>>(),
    asked = new Set<string>(),
    police = new Map<Person, boolean>();
  let crowd: Folk | null = null,
    films = false;
  const cold = (): boolean => coated({ cut: "parka" }, chillOf(world.get().month, skies().snow));
  const dress = (of: Folk, name: string): void => {
    if (asked.has(name)) return;
    asked.add(name);
    const { bodies, suit, as, cut, coat, second, leather, hat, gloves } = table.clothes[name],
      wear: [number, number, number, number] = [
        hex(coat),
        hex(second),
        hex(leather),
        WORN.boots + (hat ? WORN.hat : 0) + (gloves ? WORN.gloves : 0),
      ];
    Promise.all(bodies.map(async (b) => [b, await of.hire(b, suit, { cut, wear }, as)] as const)).then(
      (all) => {
        ids.set(name, new Map(all));
      },
      (e: unknown) => {
        asked.delete(name);
        console.warn("no clothes for", name, String(e));
      },
    );
  };
  const driver = (model: string, own: number): string | null => {
    const { body, clothes } = driverOf(model, own, cold());
    return clothes === null ? body : (ids.get(clothes)?.get(body) ?? null);
  };
  return {
    police,
    near: (of: Folk | null, models: Iterable<string>): void => {
      if (of !== crowd) {
        crowd = of;
        robbed.clear();
        police.clear();
        ids.clear();
        asked.clear();
        films = false;
      }
      if (!crowd) return;
      if (!films) {
        films = true;
        crowd.learn(FILMS).catch((e: unknown) => {
          console.warn("nobody films", String(e));
        });
      }
      if (past()) return;
      for (const model of models) {
        const { clothes } = whoOf(model);
        if (clothes) dress(crowd, cold() ? (table.clothes[clothes].winter ?? clothes) : clothes);
      }
    },
    driver,
    crew: (model: string, own: number): string[] => {
      const mate = mateOf(model, own, cold()),
        along = mate ? ids.get(mate.clothes)?.get(mate.body) : alongOf(model, own);
      return [driver(model, own) ?? driverOf("sedan", own, false).body, ...(along ? [along] : [])];
    },
    lost: (p: Person, model: string, own: number, ride: string, drives = true): string | null => {
      const row = whoOf(model),
        dressed = !row.clothes || (crowd?.nameOf(p).includes("-") ?? false),
        who = drives && dressed ? row : table.who.anyone;
      robbed.set(p, {
        since: uni.uT.value,
        who,
        phases: table.tempers[temperOf(who, own + (drives ? 0 : 0.5))],
        grips: 0,
        tried: !drives,
      });
      if (drives && who.officer) police.set(p, false);
      return drives ? lineOf(who, own, ride) : null;
    },
    officer: (model: string): boolean => whoOf(model).officer === true,
    hit: (p: Person, model: string, own: number, ride: string): string => {
      const who = whoOf(model);
      robbed.set(p, { since: uni.uT.value, who, phases: table.tempers[temperOf(who, own)], grips: 0, tried: true });
      if (who.officer) police.set(p, false);
      return moans(who, own, ride);
    },
    enlist: (p: Person, model: string): boolean => {
      if (!whoOf(model).officer) return false;
      police.set(p, true);
      return true;
    },
    angry: (): Person[] => [...robbed].filter(([, r]) => uni.uT.value - r.since < LATELY).map(([p]) => p),
    step: (
      dt: number,
      body: { x: number; y: number; wide: number; speed: number } | null,
    ): { pulls: boolean; calls: boolean } => {
      const t = uni.uT.value,
        there = crowd ? new Set(crowd.people) : null,
        out = { pulls: false, calls: false };
      for (const p of police.keys()) if (!there?.has(p)) police.delete(p);
      for (const [p, r] of robbed) {
        const now = there?.has(p) ? upset(r.phases, r.since, t) : null;
        if (!now) {
          robbed.delete(p);
          if (r.who.officer && there?.has(p)) {
            police.set(p, true);
            out.calls = true;
          }
          continue;
        }
        if (now.act !== "pulls" || r.tried || !body) continue;
        const holds =
          body.speed < table.pull.slow && Math.hypot(p.x - body.x, p.y - body.y) < body.wide / 2 + table.pull.reach;
        r.grips = holds ? r.grips + dt : 0;
        if (r.grips > table.pull.holds) {
          r.tried = true;
          out.pulls = true;
          r.phases = r.phases.slice(r.phases.findIndex((p2) => p2.act === "pulls") + 1);
          r.since = t;
        }
      }
      return out;
    },
    order: (p: Person): Order | null => {
      const r = robbed.get(p),
        now = r ? upset(r.phases, r.since, uni.uT.value) : null;
      if (!r || !now) return null;
      const to: [number, number] = [me.x - p.x, me.y - p.y],
        { act, since, pace } = now,
        near = Math.hypot(...to) < (act === "pulls" ? AWAY + 0.4 : AWAY);
      switch (act) {
        case "jog":
        case "pulls":
          return near ? { act: "fist", since } : { act: "jog", pace, to };
        case "flees":
          return { act: "jog", pace, from: { x: me.x, y: me.y } };
        case "stand":
        case "phone":
        case "films":
          return { act, pace: FACES, to };
        default:
          return { act, since };
      }
    },
  };
};
