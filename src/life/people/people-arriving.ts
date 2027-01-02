import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { flow } from "../../base/core/world-settings.ts";
import limits from "../../base/idle-work/limits.json" with { type: "json" };
import { crew, throng, tick } from "../../place/street/daily-schedule/index.ts";
import { thronged } from "../events/crowd-days/crowd-areas.ts";
import { table as attire, attired, passes } from "./attire.ts";
import { REACH } from "./carried-goods-and-dogs.ts";
import type { CrowdState } from "./crowd-state.ts";
import { staysOf } from "./crowd-types.ts";
import { gait } from "./gait.ts";
import { type Air, DOORED, doing, freeOf, kindFor, LEARNT, type Member, ONCE, type Party, party } from "./habits.ts";
import type { Company } from "./instanced-people.ts";
import { edgeOf, type Nook, type Sort } from "./nooks.ts";
import { planted as plantedAt } from "./obstacles.ts";
import type { Near, Order, Part, Person, World } from "./person.ts";
import { backwards } from "./reporter-animations.ts";
import { suits } from "./suits.ts";
import { upright } from "./unhoused.ts";
import { standingShare } from "./visibility.ts";
import { may } from "./walkability.ts";
import { dry, feet } from "./walking-ground.ts";
import { beside } from "./walking-together.ts";
import { GRID, middle, spot, type Way, wayBy } from "./ways.ts";

const KERB = 2.2,
  APART = 1.6;
export const NONE: readonly Near[] = [];

interface Needs {
  act: (kind: number, name: string, pace?: number) => number[];
  air: () => Air;
  chance: () => number;
  draw: Company;
  high: ReturnType<typeof import("./walkability.ts").grades>;
  near: Map<string, Set<number>>;
  parts: WeakMap<Person, Part>;
  people: Person[];
  road: ((x: number, y: number, room: number) => boolean) | null;
  roofed: boolean;
  ways: Way[];
  world: World;
}

export const peopleArriving = (state: CrowdState, needs: Needs) => {
  const { act, air, chance, draw, high, near, parts, people, road, roofed, ways, world } = needs;
  const { all } = draw;
  const meets = new Map<number, number[]>();
  for (let k = 0; k < ways.length; k += 1) {
    const w = ways[k];
    for (const e of w.ends) meets.set(e, [...(meets.get(e) ?? []), k]);
  }
  const clear = (w: Way) => {
    if (w.kind === 3 && !me.dream) return false;
    if (w.open !== undefined) return w.open;
    let bad = 0,
      n = 0;
    for (let s = 0; s <= w.long; s += 2) {
      const [x, y] = spot(w, s);
      if (world.height(x, y) === null || (world.at && !world.at(x, y))) return false;
      if (!dry(world, x, y)) return (w.open = false);
      n += 1;
      if (world.solid(x, y)) bad += 1;
    }
    const z = high.all(ways.indexOf(w));
    if (!z) return false;
    if (world.shut)
      for (let s = 0; s < z.length; s += 1) {
        const [x, y] = spot(w, Math.min(s, w.long));
        if (world.shut(x, y, z[s])) return (w.open = false);
      }
    return (w.open = bad / n < 0.15);
  };
  const enter = (
    does: Member,
    habit: string,
    pace: number,
    rain: number,
    kind: number,
    rest: Omit<Person, "kind" | "act" | "own" | "size" | "pace">,
    lead?: Person,
  ): Person => {
    const shown = doing(does, does.carry, rain).act,
      one: Person = {
        ...rest,
        kind,
        size: does.size,
        pace,
        act: act(kind, shown, pace / does.size),
        own: Math.floor(chance() * 4096),
      };
    people.push(one);
    parts.set(one, {
      habit,
      does,
      shown,
      lead,
      rolled: 0,
      look: 0,
      kid: false,
      nerves: { scare: null, calm: {} },
      plays: shown,
      gait: gait(),
      lag: 0,
      here: state.frame,
    });
    return one;
  };
  const everyday = (m: Member, taken: ReadonlySet<number>): number | null => {
    if (roofed || past() || !passes(m) || world.variety?.() === false || chance() >= attire.share) return null;
    const ids = dress.of(air().chill);
    if (!ids) return null;
    const free = ids.map((id) => all.findIndex((k) => k.id === id)).filter((k) => k >= 0 && !taken.has(k));
    return free[Math.floor(chance() * free.length)] ?? null;
  };
  let varietyAt = 0;
  const cast = (members: Member[], x: number, y: number): number[] | null => {
    const taken = new Set<number>(),
      ids = all.slice(0, draw.born).map((k) => k.id);
    for (const p of people) if (Math.hypot(p.x - x, p.y - y) < 22) taken.add(p.kind);
    const mine = new Set<number>(),
      kinds: number[] = [];
    for (const m of members) {
      const at = chance();
      let kind: number;
      if (m.as === "suit") {
        const smart = (wardrobe.of(air().chill) ?? [])
          .map((id) => all.findIndex((k) => k.id === id))
          .filter(draw.there);
        if (!smart.length) return null;
        kind = freeOf(smart, taken, at, mine);
      } else {
        const wanted = everyday(m, taken) ?? kindFor(m.as, ids, draw.grown, taken, at, mine);
        const ready = kindFor(m.as, ids, draw.grown, taken, at, mine, draw.there);
        if ((ready < 0 || ((world.variety?.() ?? true) && performance.now() >= varietyAt)) && draw.ask(wanted))
          varietyAt = performance.now() + limits.newBodyMs;
        kind = draw.there(wanted) ? wanted : ready;
        if (kind < 0) return null;
      }
      taken.add(kind);
      mine.add(kind);
      kinds.push(kind);
    }
    return kinds;
  };
  const busy = (w: Way): number => {
    if (roofed) return flow("people");
    const [x, y] = middle(w);
    return thronged(x, y) ? 0 : throng(x, y);
  };
  const count = () => {
    if (Math.hypot(state.looked[0] - me.x, state.looked[1] - me.y) < 25 && state.when === tick()) return;
    state.looked = [me.x, me.y];
    state.when = tick();
    const here = new Set<number>(),
      g = Math.ceil(REACH / GRID),
      i = Math.floor(me.x / GRID),
      j = Math.floor(me.y / GRID);
    for (let a = i - g; a <= i + g; a += 1)
      for (let b = j - g; b <= j + g; b += 1) for (const k of near.get(`${a},${b}`) ?? []) here.add(k);
    state.most = 1e-3;
    state.total = 0;
    let now = 0;
    for (const k of here) {
      const w = ways[k];
      if (w.kind === 2 || (w.kind === 3 && !me.dream)) continue;
      w.now = busy(w);
      const all = (Math.min(w.long, REACH) * w.crowd) / 100;
      state.most = Math.max(state.most, w.crowd * w.now);
      state.total += all;
      now += all * w.now;
    }
    state.share = state.total
      ? Math.max(now / state.total, roofed || thronged(me.x, me.y) ? 0 : throng(me.x, me.y))
      : 0;
  };
  const find = (close: boolean): Way | null => {
    for (let k = 0; k < 24; k += 1) {
      const a = chance() * Math.PI * 2,
        r = close ? 6 + chance() * REACH * 0.9 : REACH * (0.6 + chance() * 0.38),
        here = near.get(
          `${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`,
        );
      if (!here?.size) continue;
      const w = ways[[...here][Math.floor(chance() * here.size)]];
      if (w.long > 1 && w.kind !== 2 && chance() < ((w.crowd * (w.now ?? 0)) / state.most) ** 2 && clear(w)) return w;
    }
    return null;
  };
  const margin = (w: Way): number => {
    const [x, y] = spot(w, w.long / 2);
    return w.kind === 3 ? 3.2 : w.kind === 1 ? 2 : (world.on?.(x, y, Infinity) ?? null) !== null ? 0.2 : 0.55;
  };
  const aside = (w: Way, s: number, forth: boolean, wide: number): number => {
    const way = ways.indexOf(w);
    let side = 0;
    for (let tries = 0; tries < 6; tries += 1) {
      side = (tries < 3 ? 0.15 + chance() * 0.85 : -0.15 - chance() * 0.85) * wide;
      const sign = forth ? 1 : -1,
        ok = [0, 6, 14].every((d) => {
          const [x, y, dx, dy] = spot(w, forth ? s + d : w.long - s - d);
          const ex = x + dy * sign * side,
            ey = y - dx * sign * side;
          return (
            !world.track?.(ex, ey, 0.25) && may(world, ex, ey, high.at(way, forth ? s + d : w.long - s - d) ?? NaN)
          );
        });
      if (ok) return side;
    }
    return 0;
  };
  const planted = (x: number, y: number): boolean => plantedAt(world.posts?.(x, y) ?? NONE, x, y);
  const lessons = new Map<string, boolean>();
  const wardrobe = suits(draw.hire);
  const dress = suits(draw.hire, attired);
  const wears = new Set([0, 1].flatMap(attired).map((d) => `${d.body}-${d.model}`));
  const lacks = (members: readonly Member[]): boolean => {
    let any = false;
    for (const { act } of members) {
      const lesson = LEARNT[act];
      if (!lesson || lessons.get(lesson)) continue;
      any = true;
      if (!lessons.has(lesson)) {
        lessons.set(lesson, false);
        state.learning += 1;
        draw
          .learn(lesson)
          .finally(() => {
            state.learning -= 1;
          })
          .then(
            () => lessons.set(lesson, true),
            (e: unknown) => {
              lessons.delete(lesson);
              console.warn(`no ${lesson}`, String(e));
            },
          );
      }
    }
    const bare = members.some((m) => m.as === "suit") && !wardrobe.of(air().chill);
    state.dressing ||= bare;
    return any || bare;
  };
  const outworn = (p: Person, chill: number): boolean => {
    const part = parts.get(p),
      late = (o: Person): boolean => {
        const { id } = all[o.kind];
        return (
          (parts.get(o)?.does.as === "suit" && !wardrobe.fits(id, chill)) ||
          (wears.has(id) && (past() || !dress.fits(id, chill)))
        );
      };
    return part !== undefined && (late(p) || (part.mate !== undefined && late(part.mate)));
  };
  const twice = (id: string): boolean => ONCE.has(id) && people.some((p) => parts.get(p)?.habit === id);
  const had = new Set<string>();
  const single = (): ReadonlySet<string> => {
    had.clear();
    for (const p of people) {
      const id = parts.get(p)?.habit;
      if (id && ONCE.has(id)) had.add(id);
    }
    return had;
  };
  const linger = (
    cx: number,
    cy: number,
    z: number,
    way: number,
    s: number,
    side: number,
    { id, members, apart }: Party,
    door = false,
    nook: Nook | null = null,
  ): void => {
    if (twice(id) || lacks(members)) return;
    const now = air(),
      many = members.length,
      kinds = cast(members, cx, cy),
      turn = nook ? nook.face + (members[0].act === "sleeps" ? Math.PI / 2 : 0) : chance() * 6.28,
      posed = nook !== null || members.some((m) => m.side || m.back);
    if (!kinds) return;
    let first: Person | null = null;
    if (!nook && (world.track?.(cx, cy, 1.1) || (!me.dream && road?.(cx, cy, door ? 1 : KERB)))) return;
    for (let k = 0; k < many; k += 1) {
      const a = turn + (k * 6.28) / many,
        r = apart ?? (many === 1 ? 0 : 0.42 + many * 0.09),
        [px, py] = posed
          ? beside({ x: cx, y: cy, face: turn }, members[k].side, members[k].back)
          : [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      const pz = feet(world, px, py, z) ?? z;
      if (!(nook && !k) && (world.solid(px, py) || planted(px, py) || !may(world, px, py, pz))) {
        if (posed && !first) return;
        continue;
      }
      const one = enter(members[k], id, 0, now.rain, kinds[k], {
        x: px,
        y: py,
        z: pz,
        face:
          (posed ? (members[k].back < 0 ? Math.atan2(cy - py, cx - px) : turn) : a + Math.PI) +
          (nook ? 0 : (chance() - 0.5) * 0.3),
        way,
        forth: true,
        s,
        side,
      });
      if (posed) {
        const part = parts.get(one),
          host = first && parts.get(first);
        if (part && first) part.mate = first;
        if (host) host.mate ??= one;
        first ??= one;
      }
      if (door) state.guests.add(one);
    }
  };
  const standing = (far: number): number => standingShare(people, (p) => state.guests.has(p), me, far);
  const nookBy = (x: number, y: number, sort: Sort, close: boolean): Nook | undefined =>
    (world.nooks?.(x, y, sort === "wall" || sort === "shut" ? 45 : 90, sort) ?? [])
      .flatMap((n) => (sort === "kerb" ? (edgeOf(n, (a, b) => road?.(a, b, 0.05) ?? false) ?? []) : n))
      .find((n) => {
        const dx = n.x - me.x,
          dy = n.y - me.y,
          far = Math.hypot(dx, dy),
          front = sort === "window" || sort === "hatch" || sort === "kerb" ? -1.3 : 1.3,
          fx = n.x + Math.cos(n.face) * front,
          fy = n.y + Math.sin(n.face) * front;
        return (
          far > (close ? 5 : dx * Math.cos(me.look) + dy * Math.sin(me.look) < 0 ? 25 : 60) &&
          !world.solid(fx, fy) &&
          !planted(fx, fy) &&
          may(world, fx, fy, world.height(fx, fy) ?? 0) &&
          !people.some((p) => Math.hypot(p.x - n.x, p.y - n.y) < 2.4)
        );
      });
  const arrive = (close: boolean) => {
    const door = state.rule
      ? null
      : world.lure?.(chance, me.x, me.y, standing, (x, y) => {
          const dx = x - me.x,
            dy = y - me.y,
            far = Math.hypot(dx, dy);
          return far > (close ? 5 : dx * Math.cos(me.look) + dy * Math.sin(me.look) < 0 ? 25 : 60);
        });
    if (door) {
      const by = wayBy(ways, near, door.x, door.y),
        z = world.height(door.x, door.y);
      if (
        by &&
        z !== null &&
        !world.solid(door.x, door.y) &&
        !planted(door.x, door.y) &&
        !people.some((p) => Math.hypot(p.x - door.x, p.y - door.y) < 1.7)
      ) {
        const kind = crew(door.x, door.y, chance),
          of = kind && DOORED.has(kind) ? kind : undefined;
        linger(door.x, door.y, z, by[0], by[1], 0, party(true, { ...air(), of, door: true }, chance), true);
        return;
      }
    }
    const w = find(close);
    if (!w) return;
    const s = chance() * w.long,
      [x, y, dx, dy] = spot(w, s),
      z = high.at(ways.indexOf(w), s),
      far = Math.hypot(x - me.x, y - me.y);
    if (
      z === null ||
      far > REACH ||
      far < 5 ||
      world.solid(x, y) ||
      planted(x, y) ||
      people.some((o) => Math.abs(o.x - x) < APART && Math.abs(o.y - y) < APART)
    )
      return;
    const now: Air = { ...air(), of: roofed ? undefined : crew(x, y, chance), had: single() },
      way = ways.indexOf(w),
      wide = margin(w);
    if (chance() < (staysOf(now.of) ?? (me.dream ? 0.34 : 0.16)) && w.long > 5) {
      const group = party(true, now, chance);
      if (group.by) {
        const nook = state.rule ? undefined : nookBy(x, y, group.by, close),
          deck = nook && world.height(nook.x, nook.y);
        if (nook && deck !== null && deck !== undefined) linger(nook.x, nook.y, deck, way, s, 0, group, false, nook);
        return;
      }
      const off = (chance() < 0.5 ? -1 : 1) * (wide + group.off);
      linger(x - dy * off, y + dx * off, z, way, s, -Math.sign(off) * wide, group);
      return;
    }
    const { id, pace, members } = party(false, now, chance);
    if (twice(id) || lacks(members) || (state.rule && members.some((m) => m.act === "shoulders" || upright(m.act))))
      return;
    const kinds = cast(members, x, y);
    if (!kinds) return;
    const forth = chance() < 0.5,
      along = forth ? s : w.long - s,
      face = Math.atan2(dy, dx) + (forth ? 0 : Math.PI),
      lead = enter(members[0], id, pace, now.rain, kinds[0], {
        x,
        y,
        z,
        face,
        way,
        forth,
        s: along,
        side: aside(w, along, forth, wide),
      });
    members.slice(1).forEach((m, k) => {
      const [px, py] = beside(lead, m.side, m.back);
      const one = enter(
          m,
          id,
          pace,
          now.rain,
          kinds[k + 1],
          { x: px, y: py, z, face: backwards(m.act) ? face + Math.PI : face, way, forth, s: along, side: 0 },
          lead,
        ),
        [of, to] = [parts.get(one), parts.get(lead)];
      if (of) of.mate = lead;
      if (to) {
        if (m.act !== "high") to.mate ??= one;
        to.kid ||= m.as === "child";
      }
    });
  };
  const next = (p: Person, from?: Order["from"]) => {
    const w = ways[p.way],
      end = w.ends[p.forth ? 1 : 0],
      [, , dx, dy] = spot(w, p.forth ? w.long : 0),
      sign = p.forth ? 1 : -1;
    let best = -9,
      to = p.way,
      forth = !p.forth;
    for (const k of meets.get(end) ?? []) {
      const o = ways[k];
      if (k === p.way || o.kind === 2 || !clear(o)) continue;
      const out = o.ends[0] === end,
        [, , ex, ey] = spot(o, out ? 0 : o.long),
        way = out ? 1 : -1,
        straight = (ex * dx + ey * dy) * sign * way,
        away = from
          ? (((p.x - from.x) * ex + (p.y - from.y) * ey) * way * 2) / (Math.hypot(p.x - from.x, p.y - from.y) || 1)
          : 0,
        worth = straight + away + chance() * 1.7 - (thronged(...middle(o)) ? 4 : 0);
      if (worth > best) {
        best = worth;
        to = k;
        forth = out;
      }
    }
    p.s = Math.max(0, p.s - w.long);
    p.way = to;
    p.forth = forth;
    p.side = aside(ways[to], p.s, forth, margin(ways[to]));
  };
  return { arrive, clear, count, enter, next, outworn, planted, wardrobe: () => wardrobe };
};
