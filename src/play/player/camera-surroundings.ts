import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { wallsNear } from "../../base/core/body-collision.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { row as blast, quakes } from "../../life/aircraft/crash-explosions.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { sky } from "../flying/balloon-controls.ts";
import type { rig } from "./camera-rig.ts";
import type { Subject } from "./camera-subject.ts";
import { flightRow, flightSeat, flightView } from "./flight-view.ts";
import type { nearbyScene } from "./nearby.ts";
import { steady } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import type { seating } from "./seating.ts";

interface Needs {
  m: Motion;
  view: ReturnType<typeof rig>;
  camera: Ways["camera"];
  sitting: ReturnType<typeof seating>;
  nearby: ReturnType<typeof nearbyScene>["current"];
}

export const cameraSurroundings = (state: PlayerState, needs: Needs) => {
  const { m, view, camera, sitting, nearby } = needs;
  const near: number[] = [];
  let flightCamera = flightView();
  const seatsFlight = ({ dt, up3 }: Subject): number => {
    const inAir = flightRow(world.get().fly, state.blown !== null, state.drop, jet.now?.kind ?? null),
      quick = jet.now && jet.run.craft === "fighter" ? Math.abs(jet.run.v) : Math.hypot(m.vx, m.vy);
    flightCamera = flightSeat(flightCamera, inAir, quick, state.rise, dt);
    sky.other = state.drop !== null || jet.now !== null || state.blown !== null;
    sky.up =
      state.flying ||
      up3 ||
      state.soars ||
      state.stage?.act === "lands" ||
      (state.stage !== null && state.rises !== null);
    return quick;
  };
  const wallsAround = ({ top, shot, fallen, body }: Subject): number[] => {
    const round =
      sitting.now || fallen || body || view.swung() ? [0, 1, 2, 3].map((k) => me.look + (k * Math.PI) / 2) : [me.look];
    return shot === "eyes" || shot === "photo"
      ? near
      : [
          wallsNear(nearby.walls, me.x, me.y, top),
          ...round.map((a) => wallsNear(nearby.walls, me.x - Math.cos(a) * 4, me.y - Math.sin(a) * 4, top)),
        ].flat();
  };
  const shakes = (beats: number): number =>
    steady()
      ? 0
      : jet.blasts.reduce(
          (most, b) =>
            Math.max(
              most,
              quakes(
                Math.hypot(b.x - camera.position.x, b.y + camera.position.z, b.z - camera.position.y),
                beats - b.t,
              ),
            ),
          0,
        ) * blast.quake.much;
  return { seatsFlight, wallsAround, shakes, seat: () => flightCamera.seat };
};
