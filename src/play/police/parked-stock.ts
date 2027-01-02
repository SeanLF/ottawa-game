import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { busTake } from "../../life/public-transport/bus-takeover.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { loan } from "../../place/street/props/loaned-props.ts";
import { behindIt, mayGo, table as stays } from "./despawn-rules.ts";
import { changes, fits, KINDS, type Stand, waiting } from "./ride-stands.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Left, Site } from "./theft-types.ts";
import { rides, type Spot } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  clears: (s: Left) => void;
}

const STOCKS = 2,
  GONE = 120;
const cargo = (): Stand[] => loan.map(({ x, y, turn }, seed) => ({ kind: "cargo", x, y, face: turn, seed }));
const far = (p: Spot): boolean => Math.hypot(p.x - me.x, p.y - me.y) > GONE;

const blocks = (s: Left, all: readonly Ride[]): void => {
  if (s.told || !s.says || !behindIt(s.thing, all).length) return;
  s.held += STOCKS;
  if (s.held < stays.blocks.tow) return;
  s.told = true;
  note({ symbol: "", says: `Somebody has called a tow truck about the ${s.says} you left in the road` }, SHOW * 3);
};
const fillsStands = (state: TheftState, site: Site, street: Traffic): void => {
  const { room } = rides.stands,
    { put, away } = changes(
      state.locked,
      waiting(past() ? [] : [...site.stands(KINDS, me.x, me.y, room * 1.3), ...cargo()], me, {
        dream: me.dream > 0,
        snow: uni.uSeason.value.x,
      }),
      state.gone,
    );
  for (const key of away) {
    const one = state.locked.get(key);
    state.locked.delete(key);
    if (one) street.unpark(one);
  }
  for (const { key, ...w } of put) {
    const one = fits(w, site.free, site.posts) && street.park({ ...w, z: site.ground(w.x, w.y) });
    if (one) state.locked.set(key, one);
  }
};

const tidiesLeft = (state: TheftState, clears: Needs["clears"], street: Traffic, t: number): void => {
  for (const s of [...state.left]) if (!s.there()) state.left.splice(state.left.indexOf(s), 1);
  for (const s of mayGo(state.left, me, t)) clears(s);
  for (const s of state.left) blocks(s, street.rides);
};

export const parkedStock = (state: TheftState, { site, clears }: Needs) => {
  let stocked = -99,
    era = past();
  return (): void => {
    const street = site.street(),
      herd = site.crowd()?.herd ?? [],
      t = uni.uT.value;
    if (!street || t - stocked < STOCKS) return;
    stocked = t;
    fillsStands(state, site, street);
    if (era !== past()) {
      era = past();
      for (const s of [...state.left]) if (s.sort !== "own") clears(s);
    }
    tidiesLeft(state, clears, street, t);
    state.robbed.near(
      site.crowd(),
      new Set([
        busTake.coach.id,
        ...street.rides.filter((r) => !r.team).map((r) => r.model),
        ...site.machines().map((m) => m.fleet),
      ]),
    );
    const k = herd.findIndex((b) => !b.home && far(b));
    if (k >= 0) herd.splice(k, 1);
  };
};
