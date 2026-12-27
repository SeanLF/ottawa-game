import { uni } from "../core/core";
import { type Berth, placed } from "../seats/aboard.ts";
import { type Aboard, offered, type Seat, type Spot } from "../seats/places.ts";
import type { Ride } from "../traffic/traffic";

/** Where a passenger sits on a carriage: metres to the left of its middle and ahead of its hind axle, and how high the floor under his feet is. */
export interface Place {
  x: number;
  z: number;
  floor: number;
}
const BESIDE = 0.5;
/** A seat on a carriage that somebody else drives. It moves in the street's own step, after him, so he is put where it will be in this frame. */
export const fare = (r: Ride, at: Place, by: Spot, runs: () => boolean): Seat => {
  const side = (by.y - r.y) * r.dx - (by.x - r.x) * r.dy < 0 ? -1 : 1,
    seat: Seat = { x: 0, y: 0, z: 0, face: 0 },
    berth: Berth = {
      x: at.x,
      z: at.z,
      stepX: side * (r.wide / 2 + BESIDE),
      stepZ: at.z,
      floor: at.floor,
      road: 0,
      turn: 0,
    };
  const puts = (dt: number): void => {
    const on = r.v * (Number.isFinite(dt) ? dt : 0);
    placed(
      seat,
      aboard,
      { x: r.x + r.dx * on, y: r.y + r.dy * on, z: r.z, dx: r.dx, dy: r.dy, rise: r.rise ?? 0, v: r.v },
      berth,
      dt,
    );
  };
  const aboard: Aboard = {
    goes: (dt) => {
      if (aboard.gone || !runs()) {
        aboard.gone = true;
        return;
      }
      if (offered.boards) r.calls = uni.uT.value;
      puts(dt);
    },
    gone: false,
    says: "Ride along",
    stands: false,
    step: { x: 0, y: 0 },
    mid: { x: 0, y: 0 },
    side,
    floor: 0,
    road: 0,
    dx: 1,
    dy: 0,
    v: 0,
  };
  puts(Infinity);
  return seat;
};
