import type * as THREE from "three";
import { me } from "../core";
import { apart, type Blueprint, planOf } from "./blueprint";
import { hall } from "./hall";
import { HALLS } from "./halls";
import type { Inside } from "./index";
import type { Point } from "./plan";
import { portal } from "./portal";
import type { World } from "./house";

/** Metres from its walls within which a hall is built, and beyond which it is taken away again. */
const NEAR = 120, FAR = 190, WITHIN = 3;
interface Site { h: Blueprint; outline: Point[][]; now: (Inside & { drop: () => void }) | null }
interface City { outdoors: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; mall: () => Inside | null; /** In the 1890s none of them has its doors yet. */ past: () => boolean; /** Puts his eye on a floor. */ stand: (floor: number) => void }
/** All houses that he can walk into. Where he stands says which one is meant: there is nothing else to remember, so it can never be wrong. */
export const buildings = ({ outdoors, renderer, camera, mall, past, stand }: City) => {
  const sites: Site[] = HALLS.map((h) => ({ h, outline: planOf(h).outline, now: null }));
  let view: ReturnType<typeof portal> | null = null;
  const nearest = (x: number, y: number): Site | null => {
    const centre = mall();
    let best: Site | null = null, least = centre ? apart(centre.outline, x, y) : Infinity;
    for (const s of sites) { const far = apart(s.outline, x, y); if (far < least && (centre || far < NEAR)) { best = s; least = far; } }
    return best;
  };
  /** The house at a place, or the nearest one to it; nothing while that one is not there. */
  const at = (x = me.x, y = me.y): Inside | null => { if (past()) return null; const s = nearest(x, y); return s ? s.now : mall(); };
  const build = (s: Site): void => { view ??= portal(renderer); const own: Inside & { drop: () => void } = hall(s.h, { outdoors, renderer, camera, view, holds: () => at() === own }); s.now = own; };
  const inn = (): boolean => me.indoors !== null && me.indoors !== undefined;
  const here = inn() ? sites.find((s) => apart(s.outline, me.x, me.y) < WITHIN) : undefined;
  if (here?.now === null && !past()) { build(here); const floor = here.h.levels.find((l) => l.level === me.indoors); if (floor) stand(here.h.street + floor.z); else me.indoors = null; }
  return {
    at,
    /** Whether he is in a hall of this list, and not in the Rideau Centre. */
    elsewhere: (): boolean => inn() && sites.some((s) => s.now !== null && s.now.holds()),
    draw: (city: World): void => { const h = at(); if (h) h.draw(city); else city(camera); },
    /** Says whether the city has to be drawn and kept moving. */
    look: (z: number): boolean => { const h = at(); for (const one of [mall(), ...sites.map((s) => s.now)]) if (one && one !== h) one.rest(); return h?.look(z) ?? true; },
    step: (dt: number, z: number, pace: number, outer: Iterable<{ x: number; y: number }>): void => {
      const gone = past(), h = at();
      if (gone && inn()) { const was = [mall(), ...sites.map((s) => s.now)].find((one) => one && apart(one.outline, me.x, me.y) < WITHIN) ?? mall(); if (was) { [me.x, me.y] = was.outside(was.nearest(me.x, me.y), 4); me.indoors = null; } }
      for (const s of sites) {
        const far = apart(s.outline, me.x, me.y);
        if (!s.now && far < NEAR && !gone) build(s);
        else if (s.now && far > FAR) { s.now.drop(); s.now = null; }
        s.now?.stands(!gone);
      }
      mall()?.stands(!gone);
      if (gone) return;
      for (const one of [mall(), ...sites.map((s) => s.now)]) if (one && (one === h || !inn())) one.step(dt, z, pace, outer);
    },
  };
};
export type Buildings = ReturnType<typeof buildings>;
