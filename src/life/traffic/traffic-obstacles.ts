import { me } from "../../base/core/runtime-globals.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { barred } from "../../place/street/street-life/vehicle-obstacles.ts";
import { rearOf } from "../public-transport/articulation.ts";
import { parkedRounds, rowOf } from "./parked-vehicles.ts";
import type { Discs, Ground, Parked, Ride } from "./ride.ts";
import type { routePlanning } from "./route-planning.ts";
import type { streetQueries } from "./street-queries.ts";
import { one } from "./traffic-demand.ts";
import { NEAR } from "./traffic-limits.ts";
import type { Demand } from "./vehicle-turn.ts";

type His = ReturnType<NonNullable<Ground["his"]>>;

interface Needs {
  rides: Ride[];
  parked: Parked[];
  discs: Discs;
  world: Ground;
  lay: ReturnType<typeof streetQueries>["lay"];
  count: ReturnType<typeof routePlanning>["count"];
  clearLoads: ReturnType<typeof routePlanning>["clearLoads"];
}

export const trafficObstacles = (needs: Needs) => {
  const { rides, parked, discs, world, lay, count, clearLoads } = needs;
  const loadsLanes = (): void => {
    for (const r of rides) {
      while (r.legs.length > 1 && r.legs[0].end < r.s + r.rear) r.legs.shift();
      if (r.fleet !== "bikes") for (const { key: k, lane: n } of r.legs) count(k, n, r.front - r.rear + 2);
    }
  };
  const laysRides = (have: Demand["have"]): void => {
    for (const r of rides) {
      if (!r.kept && !r.call && !r.free) have[r.fleet] += one(r);
      for (let d = r.rear + 1; d <= r.front - 0.6; d += 1.9) lay(r.x + r.dx * d, r.y + r.dy * d, r.z, r.wide / 2, r);
      if (r.fleet === "bikes") lay(r.x, r.y, r.z, 0.45, r);
    }
  };
  const laysOthers = (): void => {
    for (const b of world.buses?.() ?? [])
      for (let d = b.rear + 1.1; d < b.front - 0.6; d += 1.9) lay(b.x + b.dx * d, b.y + b.dy * d, b.z, b.wide / 2, b);
    for (const p of world.people()) lay(p.x, p.y, p.z, 0.35, null, p);
    for (const l of world.loose?.() ?? []) lay(l.x, l.y, l.z, l.r, null, null, false, l.stuck);
  };
  const laysCar = (his: NonNullable<His>): void => {
    const front = rowOf(me.x, me.y, his.face, his),
      back = his.joint === undefined ? null : rearOf({ x: me.x, y: me.y, face: his.face }, his.joint);
    for (const { x, y, r } of front) lay(x, y, NaN, r, null, null, true);
    if (back) for (const { x, y, r } of rowOf(back.x, back.y, back.face, back)) lay(x, y, NaN, r, null, null, true);
    if (his.halts)
      for (const { x, y, r } of barred(me, { ...his, halts: his.halts })) lay(x, y, NaN, r, null, null, true);
  };
  const laysHis = (his: His): void => {
    if (me.lift < 2.5 && !offered.carried) {
      if (his) laysCar(his);
      else lay(me.x, me.y, NaN, 0.8, null, null, true);
    }
  };
  const laysParked = (): void => {
    for (const p of parked) {
      const { x, y, z, kind, draw, yard } = p,
        far = Math.hypot(x - me.x, y - me.y);
      for (const c of parkedRounds(p)) lay(c.x, c.y, z, c.r + 0.1, null, null, false, true);
      yard.cars
        .setGeometryIdAt(draw, yard.shapeAt[kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1)])
        .setVisibleAt(draw, far < 220);
    }
  };
  const layObstacles = ({ have }: Demand): His => {
    discs.clear();
    clearLoads();
    loadsLanes();
    laysRides(have);
    laysOthers();
    const his = world.his?.() ?? null;
    laysHis(his);
    laysParked();
    return his;
  };
  return { layObstacles };
};
