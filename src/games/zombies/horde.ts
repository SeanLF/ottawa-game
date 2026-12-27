import { Frustum, Matrix4, Sphere, Vector3 } from "three";
import { me } from "../../core/core";
import type { Folk, Person } from "../../people/folk";
import type { Stage } from "..";
import type { Wave } from "../register";
import type { Front } from "../shelter";
import { type Field, field, kept } from "./field.ts";
import type { Spot } from "./hunt.ts";
import { type Eye, lair, sees } from "./lair.ts";
import { choosePlace, distance, solemn, type Place } from "../places.ts";
import { placeRules } from "../register.ts";
import { begins, countOf, due, flows, owes, sent, type Tide, waveAt, waveCenter, whichOf } from "./tide.ts";

const STALE = 2.5,
  MOVED = 1,
  SOON = 0.25,
  LATELY = 3,
  FIRST = 3,
  AGAIN = 0.4,
  BLOCK = 30;
/** A plain grown body; nobody in a uniform. */
const PLAIN = /^(Fem|M)ale_Adult_\d+$/i;
interface Rules {
  rest: number;
  near: number;
  far: number;
  lost: number;
  cap: number;
  placeNear: number;
  placeFar: number;
  arrival: number;
  stranded: number;
}
interface Site {
  stage: Stage;
  crowd: Folk;
  rules: Rules;
  waves: readonly Wave[];
  first: number /** Begins with the pause, for a look at it. */;
  quiet?: boolean /** Grown people who can still turn. */;
  well: () => Person[] /** One more of them is there, of this sort. */;
  enters: (p: Person, sort: string) => void;
}
/** Brings them on: which wave it is, who comes next, from where, and the way each of them takes to him. */
export const horde = ({ stage, crowd, rules, waves, first, quiet, well, enters }: Site) => {
  const lately: number[] = [],
    ground = kept((x, y) => stage.built(x, y) && stage.free(x, y) && !stage.highway(x, y) && !solemn({ x, y })),
    ids = new Set<string>(),
    used: string[] = [];
  const frustum = new Frustum(),
    matrix = new Matrix4(),
    body = new Sphere(new Vector3(), 2);
  const seen = (x: number, y: number): boolean => {
    const camera = stage.view?.camera;
    if (!camera) return false;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    body.center.set(x, stage.ground(x, y) + 1, -y);
    return frustum.intersectsSphere(body);
  };
  let destination: Place | null = null,
    anchor: Spot | null = null,
    route: Field | null = null,
    routed = -Infinity,
    searched = -Infinity;
  let fixed: Field | null = null,
    map: Field | null = null,
    drawn = -9,
    now: Tide | null = null,
    tried = -9,
    called = 0,
    ever = 0;
  const redraw = (t: number, you: Spot): Field => {
    if (
      !map ||
      t - drawn > STALE ||
      t < drawn ||
      (Math.hypot(map.x - you.x, map.y - you.y) > MOVED && t - drawn > SOON)
    ) {
      ground.next();
      map = field(ground.free, you.x, you.y, rules.far);
      drawn = t;
    }
    return map;
  };
  const eyeOf = (you: Spot): Eye => ({ x: you.x, y: you.y, look: me.look });
  const doors = (you: Spot): Set<Front> =>
    new Set(
      [
        [0, 0],
        [BLOCK, 0],
        [-BLOCK, 0],
        [0, BLOCK],
        [0, -BLOCK],
      ].flatMap(([i, j]) => [...stage.shops(you.x + i, you.y + j)]),
    );
  const comes = (you: Spot, sort: string, behind: boolean): boolean => {
    const eye = eyeOf(you),
      here = redraw(drawn, you),
      all = well();
    for (const p of all) if (PLAIN.test(crowd.nameOf(p))) ids.add(crowd.nameOf(p));
    const names = [...ids].filter(
      (id) => !used.slice(used.length - Math.min(used.length, Math.floor(ids.size / 2))).includes(id),
    );
    const id = names[Math.floor(Math.random() * names.length)];
    const allowed = (x: number, y: number): boolean =>
      stage.free(x, y) &&
      stage.built(x, y) &&
      !stage.highway(x, y) &&
      !solemn({ x, y }) &&
      distance(you, { x, y }) >= rules.near &&
      !seen(x, y);
    const center = !behind && anchor && distance(anchor, you) <= rules.arrival ? anchor : you;
    const origin = center === you ? here : (fixed ??= field(ground.free, center.x, center.y, rules.far));
    const at =
      id === undefined
        ? null
        : (lair(
            origin,
            eye,
            doors(center),
            [rules.near, behind ? rules.near + FIRST : rules.far],
            lately,
            Math.random,
            allowed,
          ) ?? lair(here, eye, doors(you), [rules.near, rules.far], lately, Math.random, allowed));
    const one =
      at && id !== undefined
        ? crowd.alight(
            id,
            { x: at.x, y: at.y, z: stage.ground(at.x, at.y), face: Math.atan2(you.y - at.y, you.x - at.x) },
            "undead",
          )
        : null;
    const p =
      one ??
      all.find(
        (o) =>
          PLAIN.test(crowd.nameOf(o)) &&
          distance(o, you) <= rules.far &&
          allowed(o.x, o.y) &&
          !sees(here, eye, o.x, o.y),
      );
    if (!p) return false;
    if (one && id !== undefined) {
      used.push(id);
      if (used.length > ids.size) used.shift();
    }
    lately.push(Math.atan2(p.y - you.y, p.x - you.x));
    if (lately.length > LATELY) lately.shift();
    enters(p, sort);
    return true;
  };
  return {
    /** `left`: how many of them are about or about to turn. */
    step: (t: number, you: Spot | null, left: number): void => {
      if (!you) return;
      now ??= quiet ? { ...begins(t, 1), phase: "rests" } : begins(t, first);
      const before = now.phase;
      now = flows(now, waves, { t, left: left + called, rest: rules.rest });
      if (now.phase === "rests") {
        if (!destination && t - searched >= STALE) {
          searched = t;
          destination = choosePlace(
            { ...stage, walks: stage.walks(), names: stage.roads() },
            you,
            [rules.placeNear, rules.placeFar],
            anchor ? [anchor] : [],
          );
        }
        return;
      }
      if (before === "rests" || !anchor) {
        anchor = waveCenter(you, destination, rules.arrival);
        fixed = null;
        destination = null;
        searched = -Infinity;
      }
      if (solemn(you)) return;
      redraw(t, you);
      if (left && (t - routed > STALE || !route)) {
        route = field(ground.free, you.x, you.y, rules.lost, placeRules.routeCell, rules.lost * 2);
        routed = t;
      }
      if (t - tried < AGAIN) return;
      const more = called > 0 && left < waveAt(waves, now.wave).together;
      if (!more && !due(now, waves, { t, left, rest: rules.rest })) return;
      tried = t;
      if (!comes(you, more ? "shuffler" : whichOf(waveAt(waves, now.wave), now.sent), ever % LATELY === 0)) return;
      ever += 1;
      if (more) called -= 1;
      else now = sent(now, t);
    },
    way: (x: number, y: number): number | null => map?.way(x, y) ?? route?.way(x, y) ?? null,
    lost: ({ x, y }: Spot, stuck: number, you: Spot): boolean =>
      (distance({ x, y }, you) > rules.lost ||
        (stuck > rules.stranded && route !== null && !Number.isFinite(route.far(x, y)))) &&
      !seen(x, y),
    back: (): void => {
      if (now?.phase === "comes") now = owes(now);
    },
    calls: (many: number): void => {
      called = Math.min(rules.cap, called + many);
    },
    goal: () => destination,
    state: () => {
      if (!now) return null;
      const wave = waveAt(waves, now.wave);
      return {
        ...now,
        says: wave.says,
        count: countOf(wave),
        left: Math.max(0, countOf(wave) - now.sent) + called,
        ever,
        seventh: now.wave === waves.length - 1,
        beyond: now.wave >= waves.length,
      };
    },
  };
};
