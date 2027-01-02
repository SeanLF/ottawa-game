import * as THREE from "three";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wrap } from "../../base/core/angle-wrap.ts";
import { wallsNear } from "../../base/core/body-collision.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { hallowed } from "../../life/aircraft/abandoned-aircraft.ts";
import { stunts as aerial, aerobatic, over as follows } from "../../life/aircraft/aerobatics.ts";
import { open as airy, back as home, turned as kept } from "../../life/aircraft/airspace-limits.ts";
import { row as blast, bursts, type Into, sizeOf, sooted } from "../../life/aircraft/crash-explosions.ts";
import { breaks, crafts, type Helm, type Run, next as rolled } from "../../life/aircraft/flying-physics.ts";
import { HELI, KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { taxied } from "../../life/aircraft/taxi-collision.ts";
import { CRASH, flyers, hurts } from "../flying/flight-physics.ts";
import type { gaze } from "./gaze.ts";
import { rumble } from "./haptics.ts";
import type { Wish } from "./move.ts";
import type { nearbyScene } from "./nearby.ts";
import { AGAIN, HUSH, KNOCKS, RECOIL, ROOM, SAYS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";

const OFF = 2,
  SAGS = -0.2,
  LAME = 0.3;

interface Needs {
  m: Motion;
  ways: Ways;
  rest: () => number;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
  dry: (x: number, y: number) => boolean;
  pains: (kind: "landing" | "crash", much: number) => void;
  settle: (dt: number, room: null, ride: null) => void;
  nearby: ReturnType<typeof nearbyScene>["current"];
  sight: ReturnType<typeof gaze>;
}

export const playerJetFlight = (state: PlayerState, needs: Needs) => {
  const { m, ways, rest, barred, drowned, dry, pains, settle, nearby, sight } = needs;
  const { land } = ways;
  const { coming, height, roof } = land;
  let warned = -Infinity;
  const blows = (into: Into, v: number, craft?: { kind: number; coat: number }): void => {
    const own = craft?.kind ?? jet.now?.kind ?? 0,
      { long } = JETS[own],
      ahead = into === "wall" ? long * 0.8 : 0,
      floor = (state.eye ?? 0) + (into === "ground" ? rest() : 0);
    const z = (state.eye ?? 0) + me.lift,
      size = sizeOf(long),
      t = uni.uT.value,
      c = Math.cos(m.face),
      s = Math.sin(m.face),
      span = JETS[own].wing[1][1],
      hit =
        into === "wall"
          ? sooted(
              [0, 8, 16, 24, 32].flatMap((d) =>
                [-2, -1, 0, 1, 2].flatMap((w) =>
                  [1, -4, -9].flatMap((up) =>
                    wallsNear(nearby.walls, me.x + c * d - s * w * 8, me.y + s * d + c * w * 8, z + up),
                  ),
                ),
              ),
              [0, 0.5, -0.5, 1, -1].map((w) => ({ x: me.x - s * w * span, y: me.y + c * w * span, z, face: m.face })),
              size,
              state.eye ?? 0,
              (x, y) => (height(x, y) ?? floor) + roof(x, y),
              t,
            )
          : into === "ground"
            ? {
                x: me.x,
                y: me.y,
                z: floor,
                out: null,
                wide: blast.soot.wide * 1.6 * size,
                high: blast.soot.wide * 1.2 * size,
                t,
              }
            : null;
    const at = hit?.out
      ? { x: hit.x + hit.out[0] * OFF, y: hit.y + hit.out[1] * OFF }
      : { x: me.x + c * ahead, y: me.y + s * ahead };
    jets.bursts(
      {
        ...at,
        z: (state.eye ?? 0) + me.lift + (into === "wall" ? 2 : 1),
        floor,
        t: uni.uT.value,
        face: m.face,
        v,
        into,
      },
      craft,
    );
    if (hit) jet.soots = [...jet.soots, hit].slice(-8);
    rumble("wall", 1, 1, 1400);
    jets.sinks();
    world.set({ fly: "arms" });
    state.aloft = state.flying = false;
    state.blown = uni.uT.value;
    state.fall = m.vx = m.vy = m.lean = 0;
  };
  const wrecked = (hit: number, v: number, into: Into): void => {
    if (bursts(v, true) && !hallowed(me, HUSH)) {
      blows(into, Math.abs(v));
      return;
    }
    const wet = barred() && drowned(me.x, me.y),
      high = me.lift > ROOM + rest(),
      thing = jets.says();
    rumble("wall", 1, 1, 420);
    pains("crash", hurts(Math.max(CRASH, hit)));
    if (wet) jets.sinks();
    else jets.leaves(high ? () => false : dry, true);
    world.set({ fly: "arms" });
    state.aloft = state.flying = high;
    state.fall = 0;
    m.vx *= RECOIL;
    m.vy *= RECOIL;
    note({ symbol: "", says: wet ? `The ${thing} is in the river` : `The ${thing} is a wreck` }, SAYS);
  };
  const turns = (was: Run, helm: Helm, dt: number, base: number, may: boolean): ReturnType<typeof aerobatic> => {
    const floor = (state.eye ?? 0) + base,
      c = Math.cos(was.face),
      s = Math.sin(was.face),
      { clear, tops } = aerial.loop,
      most = crafts.fighter.air.ceiling + tops;
    const next = aerobatic(
      was,
      helm,
      state.ace,
      dt,
      (ahead, lift) => {
        const x = me.x + c * ahead,
          y = me.y + s * ahead,
          ground = height(x, y) ?? floor,
          over = floor + lift - ground;
        return over - Math.max(0, roof(x, y)) > clear && over < most && airy({ x, y }, over);
      },
      may,
    );
    state.ace = { ...state.ace, roll: 0, brake: false };
    if (next.began === "rights") {
      me.look = wrap(me.look + Math.PI);
      sight.flips();
    }
    if (next.began && next.began !== "rights")
      rumble("wind", next.began === "brake" ? 0.7 : 0.3, 0.6, next.began === "brake" ? 700 : 300);
    return next;
  };
  const jetted = (dt: number, wish: Wish, up: number): void => {
    const base = rest(),
      was = { ...jet.run, lift: me.lift - base },
      dead = (jet.now?.harm ?? 0) >= 1,
      asks: Helm = {
        ahead: dead ? (was.down ? Math.min(0, wish.ahead) : -1) : (state.ace.ahead ?? wish.ahead),
        side: wish.side,
        hurry: wish.hurry && (jet.now?.harm ?? 0) < LAME,
        up: dead ? Math.min(0, up) : up,
        tilt: dead ? Math.min(me.tilt, SAGS) : me.tilt,
        look: me.look,
      },
      shut = kept(me, { ...was, lift: me.lift }, asks),
      takes = shut ?? home(me, was, asks),
      { run, turned, touched } =
        was.craft === "fighter" ? turns(was, takes ?? asks, dt, base, !takes && !dead) : rolled(was, takes ?? asks, dt),
      spins = run.craft === "rotor",
      fast = Math.hypot(run.v, run.slip),
      ground = state.eye ?? 0;
    const nose = Math.sign(run.v) * (spins ? JETS[HELI].long + 1 : flyers.jet.nose),
      fore = [me.x + Math.cos(run.face) * nose, me.y + Math.sin(run.face) * nose] as const,
      wet = me.lift < 1 && barred() && drowned(...fore) && !drowned(me.x, me.y);
    const {
        x,
        y,
        run: now,
        met,
      } = taxied(
        jet.now?.kind ?? 0,
        me.x,
        me.y,
        was,
        run,
        dt,
        jets.blocks((a, b, high) => {
          const z = roof(a, b);
          return z > 0 && z + (height(a, b) ?? ground) > ground + base + high;
        }),
      ),
      waits = !met && coming(...fore),
      stops = met !== null || waits || wet;
    jet.run = wet ? { ...run, v: 0, slip: 0 } : now;
    jet.works = dead
      ? 0
      : Math.min(1, run.down ? 0.12 + Math.max(0, wish.ahead) * 0.88 : 0.45 + Math.max(0, wish.ahead) * 0.55);
    if (run.aero?.act === "brake" && run.aero.flaps > 0.5) jet.works = 0.1;
    if (!stops) {
      me.look = wrap(me.look + turned);
      me.x = x;
      me.y = y;
    }
    if (follows(run) || follows(was)) {
      me.look = wrap(me.look + wrap(run.face - me.look) * (1 - Math.exp(-5 * dt)));
      me.tilt = THREE.MathUtils.clamp(Math.asin(Math.sin(run.pitch)), -1.45, 1.45);
    } else if (takes) {
      me.look = wrap(me.look + wrap(run.face - me.look) * (1 - Math.exp(-3 * dt)));
      if (uni.uT.value - warned > AGAIN * 3)
        note({ symbol: "airplane", says: shut ? "Closed airspace" : "The map ends here" }, SAYS);
      warned = uni.uT.value;
    }
    me.lift = run.lift + base;
    state.aloft = state.flying = state.flew = true;
    state.soars = false;
    state.stage = null;
    state.hop = state.fall = state.shoots = 0;
    m.face = jet.run.face;
    m.lean = run.bank;
    const flat = stops ? 0 : run.v * Math.cos(run.pitch),
      aside = stops ? 0 : run.slip;
    m.vx = Math.cos(m.face) * flat - Math.sin(m.face) * aside;
    m.vy = Math.sin(m.face) * flat + Math.cos(m.face) * aside;
    if (met || wet) {
      const ends = met ? jets.touched(met, fast) : fast >= CRASH;
      if (ends) {
        settle(dt, null, null);
        wrecked(fast, fast, met ? "wall" : "water");
        return;
      }
      if (fast > KNOCKS) {
        rumble("wall", 0.8, 1, 220);
        pains("crash", fast * 0.4);
      }
    }
    settle(dt, null, null);
    if (touched === null) return;
    const river = barred() && drowned(me.x, me.y);
    if (breaks(touched, jet.run.craft) || (base > 0 && !spins) || river)
      wrecked(touched * 2, fast, river ? "water" : "ground");
    else rumble("landing", 0.5, 0.7, 260);
  };

  return { blows, wrecked, turns, jetted };
};
