import { climate } from "../../base/core/calendar.ts";
import { type Event, happen, onHappen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { world } from "../../base/core/world-settings.ts";
import { restoredAs } from "../../base/core/world-state-schema.ts";
import { lasts } from "../../base/sound/spoken-lines.ts";
import { metBefore } from "../character/meeting-rules.ts";
import { glass } from "../drinking/drink-state.ts";
import { left } from "../saves/game-left.ts";
import { begun, type Memory, watch } from "./event-detection.ts";
import table from "./feats.json" with { type: "json" };
import remarks from "./heckles.json" with { type: "json" };
import places from "./places.json" with { type: "json" };
import { both, type Feat, far, type Going, raise, row, shape } from "./rules.ts";
import { type Heckle, heckled, QUIET } from "./taunts.ts";

const KEY = "feats",
  EVERY = 0.1,
  RINGS = 8,
  REMARK = 5000,
  HONOUR = 7000;
export const feats: readonly Feat[] = table.map((r) => row.parse(r));
const saved = (): object => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
const initial = restoredAs(shape, saved());
initial.met = metBefore(initial.met, localStorage.getItem(KEY) !== null || localStorage.getItem("world") !== null);
let going: Going = { kept: initial, times: {} },
  memory: Memory | null = null,
  rang = -RINGS,
  tongue = QUIET,
  view = { won: going.kept.won, met: going.kept.met ?? [] };
const heckles: Heckle[] = remarks.map(({ id, when, says }) => ({ id, says, when: row.shape.when.parse(when) }));
const ears = new Set<() => void>(),
  told = (): void => {
    view = { won: going.kept.won, met: going.kept.met ?? [] };
    ears.forEach((f) => {
      f();
    });
  };
const keep = (): void => {
  if (!left.now) localStorage.setItem(KEY, JSON.stringify(both(going.kept, restoredAs(shape, saved()))));
};
keep();
const heard = (e: Event): void => {
  if (glass.drove()) return;
  const { month, hour, style } = world.get(),
    now = { t: performance.now() / 1000, month, hour, city: style },
    next = raise(feats, going, e, now, Date.now());
  going = next.going;
  if (!next.won.length) {
    if (now.t - rang < RINGS) return;
    const said = heckled(heckles, tongue, e, now);
    tongue = said.tongue;
    if (said.says) post({ title: said.says, symbol: "bubble.left.fill", least: REMARK });
    return;
  }
  rang = now.t;
  for (const f of next.won)
    post({
      title: f.title,
      did: f.did,
      line: f.line,
      reward: f.reward,
      symbol: "trophy.fill",
      least: Math.max(HONOUR, (lasts(f.id) + 1.5) * 1000),
      feat: f.id,
      to: { tab: "feats", id: f.id },
    });
  keep();
  told();
};
onHappen(heard);
addEventListener("pagehide", keep);
export const honours = {
  keep,
  meet: (ids: string[]): void => {
    going.kept.met = [...view.met, ...ids];
    keep();
    told();
  },
  far: (f: Feat) => far(f, going.kept),
  get: () => view,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  step: (t: number, { out, snowing }: { out: boolean; snowing: number }): void => {
    if (memory && t - memory.t < EVERY) return;
    const { ride, month } = world.get(),
      sight = { t, x: me.x, y: me.y, lift: me.lift, tilt: me.tilt, ride, season: climate(month).season, snowing, out },
      next = watch(memory ?? begun(sight), sight, places);
    memory = next.memory;
    next.events.forEach(({ what, kind, much }) => {
      happen(what, kind, much);
    });
  },
};
