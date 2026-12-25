import { climate } from "../calendar";
import { me } from "../core";
import { type Event, onHappen } from "../happens.ts";
import { restoredAs } from "../state";
import { world } from "../world";
import table from "./feats.json";
import places from "./places.json";
import { both, type Feat, type Going, raise, row, shape } from "./rules.ts";
import { type Heckle, heckled, QUIET } from "./heckle.ts";
import remarks from "./heckles.json";
import { said as log } from "../chrome/said.ts";
import { begun, type Memory, watch } from "./watch.ts";

const KEY = "feats", EVERY = 0.1;
export const feats: readonly Feat[] = table.map((r) => row.parse(r));
const saved = (): object => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
let going: Going = { kept: restoredAs(shape, saved()), times: {} }, memory: Memory | null = null, line: Feat[] = [], tongue = QUIET, view = { won: going.kept.won, now: null as Feat | null, remark: "" };
const heckles: Heckle[] = remarks.map(({ id, when, says }) => ({ id, says, when: row.shape.when.parse(when) }));
const ears = new Set<() => void>(), told = (): void => { view = { ...view, won: going.kept.won, now: line[0] ?? null }; ears.forEach((f) => { f(); }); };
const keep = (): void => { localStorage.setItem(KEY, JSON.stringify(both(going.kept, restoredAs(shape, saved())))); };
const heard = (e: Event): void => {
  const { month, hour, style } = world.get(), now = { t: performance.now() / 1000, month, hour, city: style }, next = raise(feats, going, e, now, Date.now());
  going = next.going;
  if (!next.won.length) {
    if (line.length) return;
    const said = heckled(heckles, tongue, e, now);
    tongue = said.tongue;
    if (said.says) { log.add(said.says); view = { ...view, remark: said.says }; ears.forEach((f) => { f(); }); }
    return;
  }
  line = [...line, ...next.won];
  for (const f of next.won) log.add(f.title, f.line);
  keep();
  told();
};
onHappen(heard);
addEventListener("pagehide", keep);
export const honours = {
  get: () => view,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  more: (): boolean => line.length > 1,
  next: (): void => { line = line.slice(1); told(); },
  hushed: (): void => { view = { ...view, remark: "" }; ears.forEach((f) => { f(); }); },
  step: (t: number, { out, snowing }: { out: boolean; snowing: number }): void => {
    if (memory && t - memory.t < EVERY) return;
    const { ride, month } = world.get(), sight = { t, x: me.x, y: me.y, lift: me.lift, tilt: me.tilt, ride, season: climate(month).season, snowing, out }, next = watch(memory ?? begun(sight), sight, places);
    memory = next.memory;
    next.events.forEach(heard);
  },
};
