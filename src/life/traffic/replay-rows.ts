import { createHash } from "node:crypto";
import * as THREE from "three";
import type { Ride, Traffic } from "./traffic.ts";

export type Row = [who: string, fields: string[]];
export const FIELDS = ["x", "y", "z", "heading", "speed", "along", "state", "drawn"] as const;
const text = (v: unknown): string =>
  JSON.stringify(v, (_, n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 + 0 : n)) ?? "";

const matrix = new THREE.Matrix4(),
  colour = new THREE.Color();
const drawn = (r: Ride): unknown => {
  if (!r.yard || r.draw < 0) return null;
  r.yard.cars.getMatrixAt(r.draw, matrix);
  r.yard.cars.getColorAt(r.draw, colour);
  return [r.yard.cars.getVisibleAt(r.draw), matrix.elements, colour.r, colour.g, colour.b];
};
const rideRow = (r: Ride, k: number): Row => [
  `ride ${k} (${r.model}, ${r.fleet}, own ${r.own})`,
  [
    text(r.x),
    text(r.y),
    text(r.z),
    text(Math.atan2(r.dy, r.dx)),
    text(r.v),
    text([r.s, r.way, r.forth, r.lane, r.leg, r.off, r.over, r.slide, r.gap, r.lead, r.wait, r.dx, r.dy, r.rise]),
    text([
      [
        r.nerve,
        r.halt,
        r.call && [r.call.stops, r.call.rest, r.call.held, r.call.there],
        r.turn && [r.turn.k, r.turn.to],
      ],
      [
        r.free && [r.free.x, r.free.y, r.free.m],
        r.sunk,
        r.hit,
        r.collection,
        r.gear,
        r.rider,
        r.team?.sits,
        r.team?.fell,
      ],
      [r.left, r.lost, r.kept, r.him, r.stuck, r.braking, r.nods, r.meek, r.escape, r.open, r.blinks, r.blind],
      [r.rang, r.turned, r.peek, r.goal, r.calm, r.waited, r.wails, r.urged, r.calls, r.seen, r.front, r.rear],
      [r.gates.map((g) => [g.a, g.b, g.held, g.knot, g.exit]), r.legs, r.eyes, r.kind, r.draw, r.paint.getHex()],
    ]),
    text(drawn(r)),
  ],
];

export const rowsOf = (t: Traffic, out: unknown): Row[] => [
  ...t.rides.map(rideRow),
  only(
    "parked vehicles",
    t.parked.map((p) => [p.model, p.x, p.y, p.z, p.face, p.draw]),
  ),
  only("sounds and calls out", out),
];
const only = (who: string, what: unknown): Row => [who, FIELDS.map((_, k) => (k === 0 ? text(what) : ""))];
export const digest = (what: string, long: number): string =>
  createHash("sha256").update(what).digest("base64url").slice(0, long);
