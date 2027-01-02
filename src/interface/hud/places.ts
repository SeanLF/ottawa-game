import { CELL, name, sunWay } from "../../base/core/runtime-globals.ts";
import { world as city } from "../../base/core/world-settings.ts";
import { named as feasts } from "../../life/events/event-schedule.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { HALLS } from "../../place/buildings/interiors/halls.ts";
import { stepsOf } from "../../place/buildings/interiors/justice.ts";
import { refusal } from "../../place/buildings/interiors/knock.ts";
import { type Named, pointed, ROOMS, STALLS, type Stand } from "../../place/buildings/interiors/rooms.ts";
import type { Deck, NamedDeck } from "../../place/ground/bridges/bridge-decks.ts";
import { contains, holds } from "../../place/ground/bridges/deck-floor.ts";
import { front, roomy, shut } from "../../place/ground/bridges/ramp-landings.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import { type Found, plain } from "./finder.ts";
import { known } from "./known-places.ts";
import { away, beside, type Room, roomAt } from "./proximity.ts";

export interface Spot {
  x: number;
  y: number;
}
const BUILT = { x: 3000, y: 3100 },
  STROLL = 300;
const nearestOn = (ax: number, ay: number, bx: number, by: number, x: number, y: number): Spot => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { x: ax + dx * t, y: ay + dy * t };
};

export type Road = [string, number[]];
export interface Landmark {
  name: string;
  mx: number;
  my: number;
  r: number;
  own: number[];
  file: string;
}
export interface Plan {
  spot(): Spot;
  towards?(from: Spot): Spot;
  tilt?: number;
  needs: Spot[];
  room?(): Room | null;
  inside?: boolean;
  stand?: Stand;
  says?: string;
}

export const landmarks: Promise<Landmark[]> = fetch("/models/index.json")
  .then((r) => r.json())
  .then((l: Landmark[]) => {
    const largest = new Map<string, Landmark>();
    for (const m of l) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
    return [...largest.values()];
  });
export const english = (name: string) => name.replace(/^Pont (?:de la |du |d'|)(.+?)(?: Bridge)?$/, "$1 Bridge");
export const deckName = (decks: readonly (Deck | NamedDeck)[], { x, y }: Spot) => {
  const d = decks.find((k) => k.name && ("shape" in k ? contains(k.shape, x, y) : holds(k.rings, x, y)));
  return d ? english(d.name) : "";
};
export { away };

const loaded = (world: World, p: Spot) => world.there(p.x, p.y);
const clear = (world: World, p: Spot): Spot => {
  const inn = world.mall(),
    from = beside(inn, p);
  if (!loaded(world, from)) return from;
  const [x, y] = world.clearSpot(from.x, from.y);
  return beside(inn, { x, y });
};
const along = (world: World, p: Way) => {
  const long = Math.hypot(p.dx, p.dy) || 1,
    dx = p.dx / long,
    dy = p.dy / long,
    way = dx * Math.cos(world.me.look) + dy * Math.sin(world.me.look) < 0 ? -1 : 1;
  const view = ({ x, y }: Spot, w: number) => {
    let d = 0;
    while (
      d < 90 &&
      !(loaded(world, { x: x + dx * w * d, y: y + dy * w * d }) && world.solid(x + dx * w * d, y + dy * w * d))
    )
      d += 3;
    return d;
  };
  return (from: Spot): Spot => {
    const w = view(from, way) < 60 && view(from, -way) > view(from, way) ? -way : way;
    return { x: from.x + dx * w, y: from.y + dy * w };
  };
};
export const spotOn = (world: World, p: Spot, level = 0): Plan => {
  const road = nearest(
      world.roads().map(([, line]) => line),
      p,
    ),
    onRoad = road.far < 8,
    plan: Plan = { spot: () => clear(world, p), needs: [p], room: () => roomAt(world.mall()?.plan, p, level) };
  if (onRoad) return { ...plan, spot: () => clear(world, road), towards: along(world, road) };
  return {
    ...plan,
    spot: () => (world.solid(p.x, p.y) && loaded(world, p) && road.far < 90 ? clear(world, road) : clear(world, p)),
    towards: (from) =>
      away(from, road) < 8
        ? along(world, road)(from)
        : { x: from.x + Math.cos(world.me.look), y: from.y + Math.sin(world.me.look) },
  };
};

export const lookingAt = (world: World, at: Spot, far = 9): Plan => ({
  spot: () => clear(world, { x: at.x + far * Math.SQRT1_2, y: at.y + far * Math.SQRT1_2 }),
  towards: () => at,
  needs: [at],
});
const sunny = Math.atan2(-sunWay.z, sunWay.x);
const SHOP = 60,
  STAND = 9;
const signOf = (world: World, { name: called, x, y }: Spot & { name: string }): Sign | undefined => {
  const i = Math.floor(x / CELL),
    j = Math.floor(y / CELL),
    far = ([ax, ay, bx, by]: Sign) => Math.hypot((ax + bx) / 2 - x, (ay + by) / 2 - y);
  return [-1, 0, 1]
    .flatMap((a) =>
      [-1, 0, 1].flatMap((b) =>
        [world.tiles.get(name(i + a, j + b))]
          .flatMap((t) => (t ? [...t.signs, ...t.silent] : []))
          .filter((s) => plain(s[6]) === plain(called) && far(s) < SHOP),
      ),
    )
    .sort((a, b) => far(a) - far(b))[0];
};
const facing = (world: World, { name: called, x, y, ways = [] }: Found): Plan => {
  const p = { x, y },
    look = () => {
      const sign = signOf(world, { name: called, x, y });
      if (!sign)
        return { at: p, from: front(world.solid, [...world.roads().map(([, line]) => line), ...ways], p) ?? p };
      const [ax, ay, bx, by] = sign,
        at = { x: (ax + bx) / 2, y: (ay + by) / 2 },
        long = Math.hypot(bx - ax, by - ay) || 1,
        out = (by - ay) / long,
        side = (ax - bx) / long,
        way = world.solid(at.x + out * 3, at.y + side * 3) ? -STAND : STAND;
      return { at, from: { x: at.x + out * way, y: at.y + side * way } };
    };
  return { spot: () => clear(world, look().from), towards: () => look().at, tilt: 0.12, needs: [p] };
};
export const viewOf = (world: World, { mx, my, r }: Landmark): Plan => {
  const hard = (x: number, y: number) => loaded(world, { x, y }) && world.solid(x, y);
  const spot = () => {
    const roads = world
      .roads()
      .map(([, line]) => line)
      .filter((c) => c.some((v, k) => k % 2 === 0 && Math.hypot(v - mx, c[k + 1] - my) < r + 200));
    let best: Spot = { x: mx + Math.cos(sunny) * (r + 60), y: my + Math.sin(sunny) * (r + 60) },
      most = -Infinity;
    for (const back of [60, 35, 95])
      for (let k = 0; k < 16; k += 1) {
        const a = sunny + (k * Math.PI) / 8,
          c = Math.cos(a),
          s = Math.sin(a),
          at = (d: number): [number, number] => [mx + c * (r + d), my + s * (r + d)];
        if (!roomy(hard, ...at(back)) || shut(hard, ...at(back))) continue;
        let open = 1;
        for (let d = back - 4; d > 6 && open; d -= 4) if (hard(...at(d))) open = 0;
        const road = nearest(roads, { x: at(back)[0], y: at(back)[1] }).far < 14 ? 0.8 : 0,
          score = open * 3 + Math.cos(a - sunny) + road - Math.abs(back - 60) / 120;
        if (score > most) [best, most] = [{ x: at(back)[0], y: at(back)[1] }, score];
      }
    return best;
  };
  return { spot, towards: () => ({ x: mx, y: my }), tilt: 0.16, needs: [{ x: mx, y: my }] };
};
interface Way extends Spot {
  dx: number;
  dy: number;
}
const nearest = (lines: number[][], { x, y }: Spot) => {
  let best = { x, y, dx: 1, dy: 0 },
    least = Infinity;
  for (const c of lines)
    for (let k = 2; k < c.length; k += 2) {
      const p = nearestOn(c[k - 2], c[k - 1], c[k], c[k + 1], x, y),
        q = away(p, { x, y });
      if (q < least) [best, least] = [{ ...p, dx: c[k] - c[k - 2], dy: c[k + 1] - c[k - 1] }, q];
    }
  return { ...best, far: least };
};
const onStreet = (world: World, lines: number[][]): Plan => {
  const { me } = world;
  let p = nearest(lines, me);
  if (p.far < 40) {
    const off = (q: Spot) => Math.abs(away(q, me) - STROLL),
      steps = lines.flatMap((c) =>
        c.flatMap((x, k): Spot[] => {
          if (k % 2 || k + 2 >= c.length) return [];
          const y = c[k + 1],
            dx = c[k + 2] - x,
            dy = c[k + 3] - y,
            n = Math.ceil(Math.hypot(dx, dy) / 40) || 1;
          return Array.from({ length: n + 1 }, (_, i) => ({ x: x + (dx * i) / n, y: y + (dy * i) / n }));
        }),
      );
    p = nearest(
      lines,
      steps.reduce((a, b) => (off(b) < off(a) ? b : a)),
    );
  }
  return { spot: () => clear(world, p), towards: along(world, p), needs: [p] };
};
export const inRoom = (world: World, room: Named): Plan => {
  const h = HALLS.find((one) => one.id === room.hall),
    steps = stepsOf(room.hall),
    shut = h && world.house()?.plan.name !== h.name ? refusal(h) : null;
  if (steps && shut !== null)
    return {
      says: shut,
      spot: () => steps,
      towards: () => ({ x: steps.x - Math.cos(steps.face), y: steps.y - Math.sin(steps.face) }),
      needs: [steps],
    };
  return { spot: () => room, needs: [], stand: room };
};
export const onPlan = (world: World, plan: { name?: string }, p: Spot, level: number): Plan | null => {
  const from = world.house()?.plan.name === plan.name ? world.me.indoors : null,
    to = plan.name ? pointed(plan.name, city.get().style, p, level, from) : null,
    room = ROOMS.find((r) => r === to);
  return room ? inRoom(world, room) : to && { spot: () => to, needs: [], stand: to };
};
export const rough = ({ x, y }: Spot): boolean => Math.abs(x) > BUILT.x || Math.abs(y) > BUILT.y;
export const planOf = (world: World, marks: Landmark[], found: Found): Plan => {
  const { level, kind, lines } = found,
    room = [...ROOMS, ...STALLS].find((r) => r.id === found.room);
  if (room) return inRoom(world, room);
  const plan = outside(world, marks, found);
  return lines || kind === "area" || kind === "station"
    ? plan
    : { ...plan, room: () => roomAt(world.mall()?.plan, found, level), inside: level !== undefined };
};
const outside = (world: World, marks: Landmark[], found: Found): Plan => {
  const { name, kind, x, y, lines } = found,
    feast = kind === "feast" ? feasts.find((e) => e.name === name) : undefined;
  if (feast) {
    const look = feast.see[2];
    return {
      spot: () => clear(world, { x, y }),
      towards: (from) => ({ x: from.x + Math.cos(look), y: from.y + Math.sin(look) }),
      needs: [{ x, y }],
    };
  }
  const view = known.find((k) => k.name === name),
    mark = marks.find((m) => m.name === name);
  if (kind === "landmark" && view)
    return {
      spot: () => clear(world, { x, y }),
      towards: () => ({ x: view.see[0], y: view.see[1] }),
      tilt: 0.1,
      needs: [{ x, y }],
    };
  if (kind === "landmark" && mark) return viewOf(world, mark);
  return lines ? onStreet(world, lines) : facing(world, found);
};
