import type * as THREE from "three";
import { among, atPoint } from "../cities/city";
import { me } from "../core/core";
import { world } from "../core/world";
import { raise } from "../bridge/raised";
import { porched } from "../through";
import { cheeksOf, floorsOf, standsOf } from "./approach";
import { apart, type Blueprint, planOf, type Style, staged, useIn } from "./blueprint";
import { canopyOf } from "./canopies";
import { gait, slow } from "./coming";
import type { Street } from "./forecourt";
import { hall } from "./hall";
import { HALLS } from "./halls";
import type { World } from "./house";
import type { Inside } from "./index";
import { knock } from "./knock";
import { calls } from "./justice";
import { LEVEL } from "./layout";
import type { Point } from "./plan";
import type { Stand } from "./rooms";
import { claimed } from "./premises";
import { porchOf } from "./porches";
import { portal } from "./portal";
import { street } from "./street";
import type { Block } from "../city/block";

/** Metres from its walls within which a hall has its doors, and beyond which it is taken away again. Its rooms come only when he comes to a door. */
const NEAR = 120,
  FAR = 190,
  WITHIN = 3,
  /** Milliseconds of a frame for a hall that somebody waits for: a court that calls him, or the one he is in as it is in another city. */ ASKED = 4;
type Hall = ReturnType<typeof hall> & { style: Style; use: string | undefined };
interface Site {
  h: Blueprint;
  outline: Point[][];
  now: Hall | null /** The same house in the city he turned to, until it can be shown. */;
  next: Hall | null;
}
interface City {
  outdoors: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  mall: () => Inside | null /** The outline of the Rideau Centre, known long before it is built. */;
  centred: () => Point[][] | null /** In the 1890s the Rideau Centre has no doors yet. */;
  past: (x?: number, y?: number) => boolean /** Puts his eye on a floor. */;
  stand: (floor: number) => void /** The blocks with the houses of the city he is in. */;
  blocks: () => ReadonlyMap<string, Block>;
  height: (x: number, y: number) => number | null;
  frees: (at: Point, out: Point) => () => void /** The cars of the street, and where to put his own. */;
  cars: Street["cars"];
  puts: Street["puts"];
}
/** All houses that he can walk into. Where he stands says which one is meant: there is nothing else to remember, so it can never be wrong. */
export const buildings = ({
  outdoors,
  renderer,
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
  const sites: Site[] = HALLS.map((h) => ({ h, outline: planOf(h).outline, now: null, next: null })),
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
  const nearest = (x: number, y: number): { site: Site | null; far: number } => {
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
  /** The hall or the Rideau Centre at a place, or the nearest one to it. */
  const great = (x = me.x, y = me.y): Inside | null => {
    const { site } = nearest(x, y);
    return site ? site.now : centre();
  };
  /** The house at a place, or the nearest one to it; nothing while that one is not there. A shop on the street counts only right before its door. */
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
  /** Builds, changes or takes away one house. */
  const tend = (s: Site, near: boolean, far: boolean): void => {
    if (!stood(s) || (far && !near)) {
      for (const one of [s.now, s.next]) one?.drop();
      s.now = s.next = null;
      return;
    }
    if (s.next && !same(s, s.next)) {
      s.next.drop();
      s.next = null;
    }
    if (s.next?.ready()) {
      s.now?.drop();
      s.now = s.next;
      s.next = null;
    }
    if (!s.now) {
      if (near) s.now = build(s);
    } else if (!same(s, s.now) && !s.next) {
      s.next = build(s);
      s.next.begin();
    }
  };
  const coming = gait();
  calls.ready = (id) => {
    const s = sites.find((one) => one.h.id === id);
    return s?.now?.ready() === true && same(s, s.now);
  };
  return {
    at,
    /** Puts him into a room of a hall, however far away he was. Its walls hold him from the first moment, and `ready` tells when it can be seen. */
    admit: ({ hall: id, level, x, y, z, look, tilt }: Stand): void => {
      const s = sites.find((one) => one.h.id === id);
      if (!s || !stood(s)) return;
      s.now ??= build(s);
      s.now.begin();
      Object.assign(me, { x, y, lift: 0, indoors: level, look: look ?? me.look, tilt });
      stand(z);
    },
    /** Whether he is in a hall of this list, and not in the Rideau Centre. */
    elsewhere: (): boolean => inn() && (row.holds() || sites.some((s) => s.now !== null && s.now.holds())),
    draw: (city: World): void => {
      row.fronts();
      const h = inn() ? at() : great(),
        more = inn() ? [] : row.peek();
      if (h) {
        h.draw(city, more);
        return;
      }
      city(camera);
      if (more.length) lens().draw(camera, more, false);
    },
    /** Whether he looks down on the city from a floor high over it. */
    aloft: (): boolean => inn() && (at()?.aloft() ?? false),
    /** Whether a place is open ground before a door, whatever the map of the roofs says. */
    before: row.before,
    /** Says whether the city has to be drawn and kept moving. */
    look: (z: number): boolean => {
      const h = inn() ? at() : great();
      row.look(z);
      for (const one of all()) if (one && one !== h) one.rest();
      return h?.look(z) ?? true;
    },
    /** The shops along the street that exist now. */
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
        tend(s, (far < NEAR && (calm || s.now !== null)) || called, far > FAR);
        if (called) s.now?.begin(ASKED);
        if (s.now?.holds()) s.next?.begin(ASKED);
        s.now?.stands(true);
        s.next?.stands(false);
        s.next?.step(dt, z, pace, []);
      }
      mall()?.stands(!past());
      row.step(dt, z, pace);
      for (const one of knocks) one();
      const h = at();
      for (const [k, one] of all().entries())
        if (one && !(k === 0 && past()) && (one === h || !inn() || one === sites.find((s) => s.h.id === calls.id)?.now))
          one.step(dt, z, pace, outer);
    },
  };
};
export type Buildings = ReturnType<typeof buildings>;
