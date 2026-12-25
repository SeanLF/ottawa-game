import * as THREE from "three";
import type { View } from "..";
import { input } from "../../controls";
import { me, uni } from "../../core";
import { rumble } from "../../player/feel";
import { hold } from "../../player/hold";
import { type Body, fire, helped, loaded, type Make, type Part, reload, settle, type Spring, sprung, struck, type Triple } from "./gun";
import type { noise } from "./noise";
import { puffs } from "./puffs";
import { weapon } from "./weapon";

export interface Piece extends Make { helps: number; reaches: number }
const EASE = 16, NARROW = 0.7, CALM = 0.5, KICK = 1.05, LATE = 0.14, STONE = [0.72, 0.7, 0.66] as const, DUST = [0.5, 0.54, 0.46] as const, EYES = 0.6;
export const shooter = async <T extends Body>(view: View, make: Piece, sounds: ReturnType<typeof noise>, hit: (body: T, part: Part) => void, others: () => readonly T[] = () => [], past: (from: Triple, way: Triple, reach: number) => void = () => {}) => {
  const own = await weapon(view.scene), dust = puffs(view.scene), way = new THREE.Vector3(), { camera } = view;
  await view.warm([...own.all, ...dust.all]);
  let gun = loaded(make), up = false, aims = false, aim = 0, pulls = -9, held = false, given = 0, kick = 0, step = 0, spring: Spring = { at: 0, speed: 0 }, shots = 0, was = { x: me.x, y: me.y };
  const calm = (): number => 1 - CALM * aim;
  const grab = { press: (button: number): void => { if (button === 0) pulls = uni.uT.value; if (button === 2) aims = true; }, release: (button: number): void => { if (button === 2) aims = false; }, calm };
  own.hold.calm = calm;
  input.on("reload", () => { if (!up || gun.filled !== null || gun.rounds === make.rounds) return; gun = reload(gun, make, uni.uT.value); sounds.load(); });
  const raise = (on: boolean): void => {
    if (on === up) return;
    up = on;
    aims = false;
    pulls = -9;
    hold.now = on ? own.hold : null;
    if (!on) { own.glow(camera, 1); own.hold.figure.whole.visible = false; own.hold.carry(0); own.first(camera, false, { aim, kick, load: 0, step, go: 0 }); aim = 0; }
    view.seize(on ? grab : null);
  };
  const bang = (targets: readonly T[]): void => {
    camera.getWorldDirection(way);
    const back = Math.hypot(camera.position.x - me.x, camera.position.z + me.y), from = [camera.position.x + way.x * back, -(camera.position.z + way.z * back), camera.position.y + way.y * back] as const, wall = view.hit(innerWidth / 2, innerHeight / 2), cover = wall ? wall.far - back : Infinity, reach = Math.min(make.reaches, cover + 0.3);
    const to = helped(from, [way.x, -way.z, way.y], targets, (make.helps * (input.device() === "mouse" ? 1 : 2.6) * Math.PI) / 180, reach), met = struck(from, to, [...targets, ...others()], reach);
    if (met) { dust.burst(from[0] + to[0] * met.far, from[1] + to[1] * met.far, from[2] + to[2] * met.far, DUST, 7, 0.16); shots += 1; hit(met.body, met.part); }
    else if (wall && wall.far < make.reaches * 2) dust.burst(wall.x, wall.y, wall.z + 0.02, STONE, 5, 0.12);
    past(from, to, met?.far ?? reach);
  };
  return {
    own, calm,
    state: () => ({ up, aim, rounds: gun.rounds, loads: gun.filled !== null, hits: shots }),
    step: (dt: number, on: boolean, targets: readonly T[]): { bang: boolean } => {
      const t = uni.uT.value, before = gun, pad = input.hold("fire") > 0.45;
      raise(on);
      let went = false;
      if (up) {
        if (pad && !held) pulls = t;
        aim += ((aims || input.hold("aim") > 0.3 ? 1 : 0) - aim) * (1 - Math.exp(-EASE * dt));
        gun = settle(gun, make, t);
        if (t - pulls < LATE) {
          const next = fire(gun, make, t);
          gun = next.gun;
          went = next.bang;
          if (went) { pulls = -9; kick = 1; spring = { at: spring.at, speed: spring.speed + KICK * (1 - 0.45 * aim) }; own.flash(); sounds.shot(); rumble("shot", 0.85, 0.5, 70); bang(targets); }
          else if (gun.filled !== null && before.rounds < 1) sounds.empty();
        }
        if (gun.filled !== null && before.filled === null) sounds.load();
      }
      held = pad;
      spring = sprung(spring, dt);
      me.tilt += spring.at - given;
      given = spring.at;
      kick *= Math.exp(-14 * dt);
      const far = Math.min(1, Math.hypot(me.x - was.x, me.y - was.y));
      step += far * 3.1;
      was = { x: me.x, y: me.y };
      if (up) {
        const eyes = Math.hypot(camera.position.x - me.x, camera.position.z + me.y) < EYES, load = gun.filled === null ? 0 : 1 - Math.max(0, gun.filled - t) / make.reloads;
        own.first(camera, eyes, { aim, kick, load: Math.min(1, load), step, go: dt ? Math.min(1, far / dt / 1.6) : 0 });
        if (aim > 0.002) { camera.fov *= 1 - (1 - NARROW) * aim * aim * (3 - 2 * aim); camera.updateProjectionMatrix(); }
        own.glow(camera, dt);
      }
      dust.step();
      return { bang: went };
    },
    stow: (): void => { raise(false); input.on("reload", () => {}); own.stow(); dust.stow(); },
  };
};
