import { among } from "../cities/city";
import * as THREE from "three";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import type { Body } from "../games/zombies/gun.ts";
import { HELI, helis } from "../planes/hull.ts";
import { type Guest, jet } from "../planes/jet";
import { aside } from "../taking/chase.ts";
import { glow, type Over } from "../taking/drones.ts";
import type { Site } from "../taking";
import { world } from "../core/world";
import { type Him, hit, type Hunt, hunts, NONE } from "./hunter.ts";

const ID = -7001,
  HALF = 0.5,
  BEAM = 0.075,
  DARK = 0.05,
  SAYS = 5200,
  NODS = 0.006,
  LEANS = 0.3,
  /** The middle of its body over its skids, and so much of it a shot can meet. */ MIDDLE = 1.3,
  BROAD = 5,
  SWEEPS = 0.5,
  WANDERS = 26,
  LOW = 6,
  /** How wide the glare is for whoever looks into the lamp. */ GLARE = 5;
const QUIET: Pick<Over, "seen" | "arrows" | "spots"> = { seen: false, arrows: [], spots: [] };
/** The police helicopter over him. The planes draw it and give it its sound, here are its eyes and its searchlight. */
export const hunting = (site: Site) => {
  const scene = site.view?.scene,
    city = {
      top: site.above?.top ?? site.ground,
      open: (x: number, y: number) => site.free(x, y) && !site.water(x, y),
    },
    down = new THREE.Vector3(0, -1, 0),
    way = new THREE.Vector3();
  let hunt: Hunt = NONE,
    light: { beam: THREE.Mesh; pool: THREE.Mesh; lamp: THREE.Mesh } | null = null,
    guest: Guest | null = null,
    bank = 0,
    pitch = 0;
  const lit = (): NonNullable<typeof light> => {
    const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 1, 1, 40, 1, true).translate(0, -0.5, 0),
        glow("pow(1.0 + p.y, 1.2) * pow(faces, 1.4) * 0.3"),
      ),
      pool = new THREE.Mesh(
        new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
        glow("smoothstep(1.0, 0.7, length(p.xz)) * 0.34"),
      ),
      lamp = new THREE.Mesh(
        new THREE.CircleGeometry(GLARE, 40).rotateX(-Math.PI / 2),
        glow(
          `(pow(max(0.0, 1.0 - length(p.xz) / ${GLARE.toFixed(1)}), 3.0) * 1.1 + smoothstep(0.5, 0.25, length(p.xz))) * pow(faces, 3.0)`,
        ),
      );
    for (const m of [beam, pool, lamp]) {
      Object.assign(m, { frustumCulled: false, renderOrder: 12, visible: false, name: "searchlight" });
      scene?.add(m);
    }
    return { beam, pool, lamp };
  };
  const shines = (him: Pick<Him, "z">, seen: boolean, t: number): void => {
    const h = hunt.heli,
      on =
        h !== null &&
        (h.does === "circles" || h.does === "comes") &&
        uni.uNight.value > DARK &&
        Math.hypot(h.x - me.x, h.y - me.y) < 700;
    if (on) light ??= lit();
    if (!light) return;
    light.beam.visible = light.lamp.visible = on;
    light.pool.visible = false;
    if (!h || !on) return;
    const at = seen
        ? { x: me.x, y: me.y }
        : { x: h.last.x + Math.cos(t * SWEEPS) * WANDERS, y: h.last.y + Math.sin(t * SWEEPS * 1.7) * WANDERS },
      low = city.top(at.x, at.y),
      foot = seen ? him.z : low,
      from = h.z + 0.4,
      long = Math.hypot(at.x - h.x, at.y - h.y, foot - from) || 1;
    light.beam.position.set(h.x, from, -h.y);
    light.beam.quaternion.setFromUnitVectors(down, way.set(at.x - h.x, foot - from, h.y - at.y).normalize());
    light.lamp.quaternion.copy(light.beam.quaternion);
    light.lamp.position.copy(light.beam.position).addScaledVector(way, 1.6);
    light.beam.scale.set(long * BEAM, long, long * BEAM);
    light.pool.visible = foot - low < LOW;
    light.pool.position.set(at.x, low + 0.08, -at.y);
    light.pool.scale.setScalar(long * BEAM * 1.1);
  };
  const shows = (dt: number): void => {
    const h = hunt.heli;
    if (guest) jet.guests = jet.guests.filter((g) => g !== guest);
    guest = null;
    if (!h) return;
    const c = Math.cos(h.face),
      s = Math.sin(h.face),
      ahead = h.vx * c + h.vy * s,
      left = h.vy * c - h.vx * s,
      share = 1 - Math.exp(-2.5 * dt);
    pitch += (-ahead * NODS - pitch) * share;
    bank += (Math.max(-LEANS, Math.min(LEANS, -left * NODS * 3)) - bank) * share;
    guest = {
      id: ID,
      kind: HELI,
      x: h.x,
      y: h.y,
      z: h.z,
      way: h.face,
      pitch: h.does === "landed" ? 0 : pitch,
      bank: h.does === "landed" ? 0 : bank,
      speed: h.does === "landed" ? 0 : Math.max(1, Math.hypot(h.vx, h.vy)),
      flies: h.does !== "landed",
      smokes: h.does === "hurt" || h.does === "landed",
    };
    jet.guests = [...jet.guests, guest];
  };
  return {
    id: ID,
    /** `leaves` is 0 where the police do not follow him. */
    step: (dt: number, him: Omit<Him, "x" | "y">): typeof QUIET => {
      const t = uni.uT.value,
        leaves = among(helis[0].cities, world.get().style) ? him.leaves : 0;
      if (!hunt.heli && leaves === 0) {
        if (hunt.since !== null) hunt = { ...hunt, since: null };
        return QUIET;
      }
      if (!among(helis[0].cities, world.get().style)) {
        hunt = NONE;
        shows(dt);
        shines(him, false, t);
        return QUIET;
      }
      const next = hunts(hunt, { ...him, leaves, x: me.x, y: me.y }, city, t, dt, Math.random);
      hunt = next.hunt;
      if (next.came) note({ symbol: "airplane", says: "A police helicopter. A roof hides you" }, SAYS);
      shows(dt);
      shines(him, next.sees, t);
      const h = hunt.heli,
        after = h !== null && (h.does === "circles" || h.does === "comes");
      return {
        seen: next.sees,
        arrows: h && next.sees ? [aside(me, me.look, h, HALF)].filter((a) => a !== null) : [],
        spots: h && after ? [{ x: h.x, y: h.y }] : [],
      };
    },
    /** What a shot can meet. */
    bodies: (): (Body & { flyer: number })[] => {
      const h = hunt.heli;
      return h && (h.does === "circles" || h.does === "comes")
        ? [{ flyer: ID, x: h.x, y: h.y, z: h.z + MIDDLE - 0.78, face: h.face, size: 2, wide: BROAD }]
        : [];
    },
    /** It is hit. Says whether that sent it away: once it does, it goes on the bill. */
    down: (): boolean => {
      const was = hunt.heli?.does;
      hunt = hit(hunt, me, city, uni.uT.value);
      return hunt.heli?.does === "hurt" && was !== "hurt";
    },
    /** For whoever checks it. */
    now: (): Hunt => hunt,
  };
};
