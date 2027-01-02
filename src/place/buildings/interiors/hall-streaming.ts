import type * as THREE from "three";
import { among, atPoint } from "../../../base/city-styles/city.ts";
import { oldWave } from "../../../base/core/old-city-check.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { sameAsBefore } from "../../../base/core/unchanged-check.ts";
import { world } from "../../../base/core/world-settings.ts";
import { raise } from "../../ground/bridges/raised-surfaces.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { porched } from "../passages/index.ts";
import { gait, left, slow } from "./approach-prediction.ts";
import { apart, type Blueprint, planOf, type Style, staged, useIn } from "./blueprint.ts";
import { canopyOf } from "./canopies.ts";
import type { World } from "./door-view.ts";
import { cheeksOf, floorsOf, standsOf } from "./entrance-ramps.ts";
import type { Street } from "./forecourt.ts";
import { hall } from "./hall.ts";
import { HALLS } from "./halls.ts";
import type { Inside } from "./index.ts";
import { calls } from "./justice.ts";
import { knock } from "./knock.ts";
import { LEVEL } from "./layout.ts";
import type { Point } from "./plan.ts";
import { porchOf } from "./porches.ts";
import { portal } from "./portal.ts";
import { claimed } from "./premises.ts";
import type { Stand } from "./rooms.ts";
import { street } from "./street-shops.ts";

const NEAR = 120,
  WITHIN = 3,
  ASKED = 4;
type Hall = ReturnType<typeof hall> & { style: Style; use: string | undefined };
interface Site {
  h: Blueprint;
  outline: Point[][];
  now: Hall | null;
  next: Hall | null;
  bare: boolean;
}
interface City {
  outdoors: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  dropScene: (scene: THREE.Scene) => void;
  camera: THREE.PerspectiveCamera;
  mall: () => Inside | null;
  centred: () => Point[][] | null;
  past: (x?: number, y?: number) => boolean;
  stand: (floor: number) => void;
  blocks: () => ReadonlyMap<string, Block>;
  height: (x: number, y: number) => number | null;
  frees: (at: Point, out: Point) => () => void;
  cars: Street["cars"];
  puts: Street["puts"];
}
export const buildings = ({
  outdoors,
  renderer,
  dropScene,
  camera,
  mall,
  centred,
  past,
  stand,
  blocks,
  height,
  frees,
  cars,
  puts,
}: City) => {
  const sites: Site[] = HALLS.map((h) => ({ h, outline: planOf(h).outline, now: null, next: null, bare: false })),
    style = (): Style => world.get().style,
    atStyle = (h: Blueprint): Style => atPoint(style(), past(...h.at)),
    stood = ({ h }: Site): boolean => among(h.cities, atStyle(h)),
    use = ({ h }: Site): string | undefined => useIn(h, world.get().month),
    same = (s: Site, one: Hall): boolean => one.style === atStyle(s.h) && one.use === use(s),
    centre = (): Inside | null => (past() ? null : mall());
  for (const { h } of sites)
    if (h.approach || h.forecourt)
      raise(floorsOf(h), [...cheeksOf(h), ...standsOf(h)], { alone: true, stands: () => among(h.cities, atStyle(h)) });
  for (const porch of [...HALLS.map(porchOf), ...HALLS.map(canopyOf)]) if (porch) porched(porch);
  const knocks = HALLS.filter((h) => h.visits).map(knock);
  let view: ReturnType<typeof portal> | null = null;
  const lens = (): ReturnType<typeof portal> => (view ??= portal(renderer));
  const search = (x: number, y: number): { site: Site | null; far: number } => {
    const shops = centre();
    let best: Site | null = null,
      least = shops ? apart(shops.outline, x, y) : Infinity;
    for (const s of sites) {
      if (!stood(s)) continue;
      const far = apart(s.outline, x, y);
      if (far < least && (shops || far < NEAR)) {
        best = s;
        least = far;
      }
    }
    return { site: best, far: least };
  };
  const standing = sameAsBefore();
  let kept: ReturnType<typeof search> = { site: null, far: Infinity };
  const nearest = (x: number, y: number): typeof kept => {
    const wave = oldWave();
    if (!standing([x, y, centre(), style(), past(), wave]) || wave) kept = search(x, y);
    return kept;
  };
  const great = (x = me.x, y = me.y): Inside | null => {
    const { site } = nearest(x, y);
    return site ? site.now : centre();
  };
  const at = (x = me.x, y = me.y): Inside | null => {
    const shop = row.at(x, y);
    return shop && shop.far < nearest(x, y).far ? shop.house : great(x, y);
  };
  const row = street({
    outdoors,
    renderer,
    camera,
    view: lens,
    blocks,
    height,
    frees,
    now: () => at(),
    taken: () =>
      claimed(
        style(),
        past() ? null : centred(),
        sites.filter(stood).map((s) => s.outline),
      ),
  });
  const build = (s: Site): Hall => {
    const view = lens();
    const own: Hall = Object.assign(
      hall(staged(s.h, atStyle(s.h), world.get().month), {
        outdoors,
        renderer,
        dropScene,
        camera,
        view,
        holds: () => at() === own,
        stand,
        street: { height, cars, puts },
      }),
      { style: atStyle(s.h), use: use(s) },
    );
    return own;
  };
  const inn = (): boolean => me.indoors !== null && me.indoors !== undefined,
    all = (): (Inside | null)[] => [mall(), ...sites.map((s) => s.now)];
  if (me.indoors === LEVEL) me.indoors = null;
  const here = inn() ? sites.find((s) => stood(s) && apart(s.outline, me.x, me.y) < WITHIN) : undefined;
  if (here) {
    here.now = build(here);
    here.now.begin();
    const floor = here.h.levels.find((l) => l.level === me.indoors);
    if (floor) stand(here.h.street + floor.z);
    else me.indoors = null;
  }
  const tend = (s: Site, near: boolean, gone: boolean, called: boolean): void => {
    const left = !called && s.now?.left() === true;
    if (!stood(s) || gone) {
      for (const one of [s.now, s.next]) one?.drop();
      s.now = s.next = null;
      return;
    }
    if (s.next && (!same(s, s.next) || (s.bare && !left))) {
      s.next.drop();
      s.next = null;
    }
    if (s.next && (s.bare ? s.next.idle() : s.next.ready())) {
      s.now?.drop();
      s.now = s.next;
      s.next = null;
    }
    if (!s.now) {
      if (near) s.now = build(s);
    } else if (!same(s, s.now) && !s.next) {
      s.next = build(s);
      s.next.begin();
      s.bare = false;
    } else if (left && !s.next) {
      s.next = build(s);
      s.bare = true;
    }
  };
  const coming = gait();
  calls.ready = (id) => {
    const s = sites.find((one) => one.h.id === id);
    return s?.now?.ready() === true && same(s, s.now);
  };
  return {
    at,
    admit: ({ hall: id, level, x, y, z, look, tilt }: Stand): void => {
      const s = sites.find((one) => one.h.id === id);
      if (!s || !stood(s)) return;
      s.now ??= build(s);
      s.now.begin();
      Object.assign(me, { x, y, lift: 0, indoors: level, look: look ?? me.look, tilt });
      stand(z);
    },
    elsewhere: (): boolean => inn() && (row.holds() || sites.some((s) => s.now !== null && s.now.holds())),
    draw: (city: World): void => {
      row.fronts();
      const h = inn() ? at() : great(),
        more = inn() ? [] : row.peek();
      if (h) {
        h.draw(city, more);
        return;
      }
      city.draw([{ ...city.city, doorways: more }]);
    },
    aloft: (): boolean => inn() && (at()?.aloft() ?? false),
    before: row.before,
    look: (z: number): boolean => {
      const h = inn() ? at() : great();
      row.look(z);
      for (const one of all()) if (one && one !== h) one.rest();
      return h?.look(z) ?? true;
    },
    shops: row.live,
    glass: row.glass,
    step: (dt: number, z: number, pace: number, outer: Iterable<{ x: number; y: number }>): void => {
      if (inn() && !row.holds()) {
        const closed = [...(past() ? [mall()] : []), ...sites.filter((s) => !stood(s)).map((s) => s.now)].find(
          (one) => one && apart(one.outline, me.x, me.y) < WITHIN,
        );
        if (closed) {
          [me.x, me.y] = closed.outside(closed.nearest(me.x, me.y), 4);
          me.indoors = null;
        }
      }
      const calm = slow(coming(dt, me.x, me.y, me.lift, 0));
      for (const s of sites) {
        const far = apart(s.outline, me.x, me.y),
          called = calls.id === s.h.id;
        tend(s, (far < NEAR && (calm || s.now !== null)) || called, left(far, called), called);
        if (called) s.now?.begin(ASKED);
        if (s.now?.holds() && !s.bare) s.next?.begin(ASKED);
        s.now?.stands(true);
        s.next?.stands(false);
        s.next?.step(dt, z, pace, []);
      }
      const shops = mall();
      shops?.stands(!past());
      if (shops && left(apart(shops.outline, me.x, me.y), shops.holds())) shops.leave?.();
      row.step(dt, z, pace);
      for (const one of knocks) one();
      const h = at();
      for (const [k, one] of all().entries())
        if (!(k === 0 && past()) && (one === h || !inn() || one === sites.find((s) => s.h.id === calls.id)?.now))
          one?.step(dt, z, pace, outer);
        else one?.ages?.(dt);
    },
  };
};
export type Buildings = ReturnType<typeof buildings>;
