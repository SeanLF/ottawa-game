import * as THREE from "three";
import type { Company } from "../../people/bodies";
import { lots, me } from "../../core/core";
import { lay } from "../../bridge/decks";
import { icy } from "../../player/glide.ts";
import { raise } from "../../bridge/raised";
import type { Person } from "../party";
import { type Ground, type Hill, hillAt, type Site, wallsOf } from "./hill.ts";
import { SHEETS, sheet, snow, snowy, timber, wooden } from "./look";
import { goes, laneAt, riders } from "./riders.ts";
import { SLEDGE } from "./sledge.ts";

const COUNT = 12,
  YOUNG = 0.55,
  SEEN = 600,
  PEOPLE = 95,
  DRAGS = 0.8;
type Guests = { person: (place: [number, number, number, string], red: boolean) => Person; put: (p: Person) => void };
/** A hill of snow with four slides: he and the visitors climb its steps and come down on the ice. It is there while `stands` says so. */
export const slides = async (
  scene: THREE.Object3D,
  site: Site,
  ground: Ground,
  folk: Company,
  guests: Guests,
  stands: () => boolean,
) => {
  const made = hillAt(site, ground);
  if (!made) return null;
  const hill: Hill = made,
    chance = lots(411),
    all = riders(COUNT, chance),
    group = new THREE.Group(),
    white = new THREE.Mesh(snow(hill), snowy()),
    wood = new THREE.Mesh(timber(hill), wooden()),
    sheets = new THREE.InstancedMesh(
      sheet(),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.35 }),
      COUNT + 1,
    );
  for (const [mesh, name] of [
    [white, "snow slides"],
    [wood, "slides timber"],
    [sheets, "slides sheets"],
  ] as const)
    Object.assign(mesh, { name, castShadow: true, receiveShadow: true });
  Object.assign(sheets, { frustumCulled: false, count: 0 });
  for (let k = 0; k <= COUNT; k += 1) sheets.setColorAt(k, new THREE.Color(SHEETS[k % SHEETS.length]));
  scene.add(group.add(white, wood, sheets));
  const corners = [
    [-3.65, -8.95],
    [34.65, -8.95],
    [34.65, 6],
    [-3.65, 6],
  ].map(([u, v]): [number, number, number, number] => {
    const [x, y] = hill.out(u, v);
    return [x, y, hill.peak, hill.peak - 5];
  });
  lay(
    {
      name: "",
      dry: 1,
      rings: [corners],
      grid: { x: 0, y: 0, n: 0, z: [] },
      top: hill.top,
      v: [],
      t: [],
      roads: [],
      truss: [],
      when: stands,
    },
    true,
  );
  raise([], wallsOf(hill, ground), { stands });
  icy.at = (x, y) => (stands() ? hill.ice(x, y) : null);
  let learned = false;
  folk.learn(SLEDGE.lesson).then(
    () => {
      learned = true;
    },
    (e: unknown) => {
      console.warn("nobody slides", String(e));
    },
  );
  const people = all.map((r) => {
    const [x, y] = hill.out(r.u, r.v),
      p = guests.person([x, y, site.turn, "stand"], false),
      small = folk.all.length - folk.grown;
    if (small > 0 && chance() < YOUNG) {
      p.kind = folk.grown + Math.floor(chance() * Math.min(small, 4));
      const [first, count, fps] = folk.all[p.kind].acts.stand;
      p.act.splice(0, 6, first, count, fps, chance() * count, first, count);
    }
    return p;
  });
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    yaw = new THREE.Quaternion(),
    tip = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(1, 0, 0),
    one = new THREE.Vector3(1, 1, 1);
  const falls = (x: number, y: number, face: number): number => {
    const c = Math.cos(face) * 0.4,
      s = Math.sin(face) * 0.4,
      a = hill.top(x + c, y + s),
      b = hill.top(x - c, y - s);
    return a === null || b === null ? 0 : Math.atan2(b - a, 0.8);
  };
  const spread = (x: number, y: number, face: number): void => {
    const z = hill.top(x, y) ?? ground(x, y);
    if (z === null) return;
    sheets.setMatrixAt(
      sheets.count,
      place.compose(
        at.set(x, z + 0.02, -y),
        yaw.setFromAxisAngle(up, face + Math.PI / 2).multiply(tip.setFromAxisAngle(side, falls(x, y, face))),
        one,
      ),
    );
    sheets.count += 1;
  };
  return {
    /** `out`: the visitors are there. `rides`: he slides himself, and this way. */
    step: (dt: number, out: boolean, rides: number | null): void => {
      const on = stands(),
        away = Math.hypot(site.x - me.x, site.y - me.y);
      group.visible = on && away < SEEN;
      sheets.count = 0;
      if (!group.visible) return;
      const [u, v] = hill.into(me.x, me.y);
      if (rides !== null) spread(me.x, me.y, rides);
      if (out && away < PEOPLE + 30) {
        goes(all, hill, laneAt(u, v), Math.min(dt, 0.1), chance);
        all.forEach((r, k) => {
          const p = people[k],
            [x, y] = hill.out(r.u, r.v),
            face = site.turn + r.face,
            sits = r.phase === "slides" || (r.phase === "rests" && r.left > 0.8);
          Object.assign(p, {
            x,
            y,
            z: hill.top(x, y) ?? ground(x, y),
            face,
            turn: face,
            does:
              sits && learned
                ? r.loud && r.speed > 2.5
                  ? "whoops"
                  : "slides"
                : r.phase === "walks"
                  ? "walk"
                  : "stand",
            tip: sits ? falls(x, y, face) : 0,
          });
          guests.put(p);
          if (sits) spread(x, y, face);
          else spread(x - Math.cos(face) * DRAGS, y - Math.sin(face) * DRAGS, face);
        });
      }
      sheets.visible = sheets.count > 0;
      sheets.instanceMatrix.needsUpdate = true;
    },
  };
};
