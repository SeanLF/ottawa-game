import * as THREE from "three";
import { note } from "../chrome/view";
import { me, uni } from "../core/core";
import { rows } from "../player/move.ts";
import { taken } from "../player/taken.ts";
import { shelf } from "../taking/shelf.ts";
import type { Parked, traffic } from "../traffic/traffic";
import { world } from "../core/world";
import { pavedAt, slopeAt } from "./approach";
import { asking } from "./asks";
import { placed, type Stage } from "./blueprint";
import type { Point, Segment } from "./plan";
import { drawn } from "./relief";
import { Shell, type Spot, type Tint } from "./shell";
import { plates } from "./signs";
import { asked, type Before, type Car, IDLE, offerOf, onward, type Valet } from "./valet";

/** What a house needs from the street before it. */
export interface Street {
  height: (x: number, y: number) => number | null;
  cars: () => Pick<
    Awaited<ReturnType<typeof traffic>>,
    "park" | "unpark" | "ready"
  > | null /** Puts his own car somewhere, wherever it stood. */;
  puts: (car: Car & { x: number; y: number; face: number }) => boolean;
}
const RED: Tint = [0.3, 0.012, 0.018],
  HEM: Tint = [0.46, 0.27, 0.06],
  WOOD: Tint = [0.17, 0.075, 0.03],
  BRASS: Tint = [0.75, 0.52, 0.2],
  OVER = 0.02,
  LAID = 0.01,
  STEP = 0.5,
  EDGE = 0.09,
  /** Metres to the valet for somebody on foot. */ WALKS = 2.8,
  SLOW = 1.2,
  SEES = 60,
  SAYS = 3500;
/** What stands before a hotel: the carpet, the stand with the keys, a car that waits, and the valet's work. */
export const forecourt = (h: Stage, outdoors: THREE.Scene, street: Street) => {
  const court = h.forecourt;
  if (!court) return null;
  const { carpet, stand, arrives, lot, back } = court,
    waiting = court.cars.filter((c) => c.in?.includes(h.style) ?? true),
    { page, own: spotOf, turn } = placed(h),
    own = new THREE.Group(),
    [sx, sy] = page(stand.at),
    offer = asking(() => {
      valet = asked(valet, now);
      if (valet.does === "takes") world.set({ ride: "walk" });
    });
  let laid = false,
    waits: (Parked | null)[] | null = null,
    valet: Valet = IDLE,
    now: Before = { t: 0, stops: null, drives: null, beside: false, sees: false };
  /** A car that he left with the valet, also on another day: the Garage remembers it. It stands in its place again. */
  let kept = shelf.kept(h.id);
  const finds = (cars: NonNullable<ReturnType<Street["cars"]>>): void => {
    if (!kept || !cars.ready(kept.model)) return;
    const { model, paint } = kept,
      [x, y, face] = lot;
    if (street.puts({ model, paint, x, y, face })) {
      valet = { does: "keeps", car: { model, paint } };
      kept = null;
    }
  };
  /** Laid over the ground, piece by piece: it is there as soon as the street is. */
  const lay = (): boolean => {
    const s = new Shell(),
      { half, from, to } = carpet,
      many = Math.ceil((from - to) / STEP),
      xs = [-half, -half + EDGE, half - EDGE, half],
      at = Array.from({ length: many + 1 }, (_, k) => from + ((to - from) * k) / many).map((y) =>
        xs.map((x): Spot | null => {
          const [a, b] = page([x, y]),
            z = street.height(a, b),
            up = pavedAt(court, x, y);
          return z === null ? null : [a, b, (up === null ? z : Math.max(z, h.street + up)) + OVER];
        }),
      );
    if (at.some((row) => row.some((p) => p === null))) return false;
    const spots = at as Spot[][];
    for (let k = 0; k < many; k += 1)
      for (let j = 0; j < 3; j += 1) {
        const u = (n: number): number => ((from - to) * n) / many;
        s.quad(
          [spots[k + 1][j], spots[k + 1][j + 1], spots[k][j + 1], spots[k][j]],
          [
            [xs[j], u(k + 1)],
            [xs[j + 1], u(k + 1)],
            [xs[j + 1], u(k)],
            [xs[j], u(k)],
          ],
          j === 1 ? RED : HEM,
        );
      }
    const m = s.mesh(
      new THREE.MeshStandardMaterial({
        map: drawn("pile"),
        vertexColors: true,
        roughness: 1,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
    );
    m.receiveShadow = true;
    own.add(m);
    return true;
  };
  /** The slopes of stone from the porch down to the ground. */
  const slopes = (): void => {
    const s = new Shell(),
      c = new THREE.Color(court.tone),
      tint: Tint = [c.r, c.g, c.b];
    for (const one of court.slopes) {
      const [x0, y0, x1, y1] = one.box,
        spot = (x: number, y: number): Spot => [...page([x, y]), h.street + slopeAt(one, x, y) + LAID],
        foot = (x: number, y: number): Spot => [...page([x, y]), h.street - 1];
      const [a, b, p, q]: Point[] =
        one.down === "front"
          ? [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
            ]
          : [
              [x1, y0],
              [x1, y1],
              [x0, y1],
              [x0, y0],
            ];
      const mix = (m: Point, n: Point, u: number): Point => [m[0] + (n[0] - m[0]) * u, m[1] + (n[1] - m[1]) * u],
        many = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP);
      for (let k = 0; k < many; k += 1) {
        const four: [Point, Point, Point, Point] = [
          mix(a, b, k / many),
          mix(a, b, (k + 1) / many),
          mix(q, p, (k + 1) / many),
          mix(q, p, k / many),
        ];
        s.quad(four.map((o) => spot(...o)) as [Spot, Spot, Spot, Spot], four, tint);
      }
      for (const [low, top] of [
        [q, a],
        [b, p],
      ])
        s.quad(
          [foot(...low), foot(...top), spot(...top), spot(...low)],
          [
            [0, 0],
            [2, 0],
            [2, 1],
            [0, 1],
          ],
          tint,
        );
    }
    const m = s.mesh(
      new THREE.MeshStandardMaterial({
        map: drawn("slabs"),
        vertexColors: true,
        roughness: 0.95,
        side: THREE.DoubleSide,
      }),
    );
    m.receiveShadow = true;
    own.add(m);
  };
  const desk = (): void => {
    const s = new Shell(),
      a = turn(stand.turn),
      c = Math.cos(a),
      n = Math.sin(a),
      at = (ahead: number, left: number): Point => [sx + c * ahead - n * left, sy + n * ahead + c * left],
      line = (ahead: number, l0: number, l1: number): Segment => [...at(ahead, l0), ...at(ahead, l1)],
      z = h.street;
    s.box(line(0, -0.29, 0.29), z, z + 0.06, 0.42, BRASS);
    s.box(line(0, -0.27, 0.27), z + 0.06, z + 1.02, 0.36, WOOD);
    s.box(line(0, -0.33, 0.33), z + 1.02, z + 1.07, 0.48, WOOD);
    s.box(line(-0.15, -0.3, 0.3), z + 1.07, z + 1.56, 0.03, WOOD);
    s.box(line(-0.13, -0.33, 0.33), z + 1.56, z + 1.6, 0.1, BRASS);
    for (let row = 0; row < 2; row += 1)
      for (let k = 0; k < 6; k += 1) {
        const left = -0.25 + k * 0.1,
          up = z + 1.48 - row * 0.2;
        s.box(line(-0.12, left - 0.006, left + 0.006), up - 0.02, up, 0.05, BRASS);
        if ((k * 3 + row * 5) % 4)
          s.box(
            line(-0.105, left - 0.016, left + 0.016),
            up - 0.11,
            up - 0.03,
            0.012,
            (k + row) % 2 ? BRASS : [0.05, 0.05, 0.055],
          );
      }
    const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })),
      sign = plates([
        { en: "Valet", fr: "Voiturier", at: [...at(0.19, 0), z + 0.72], turn: (a * 180) / Math.PI, tip: 0, wide: 0.5 },
      ]);
    m.castShadow = m.receiveShadow = true;
    own.add(m);
    if (sign) own.add(sign);
  };
  slopes();
  desk();
  outdoors.add(own);
  const drives = (): Car | null => {
    const { car: usual } = rows;
    return world.get().ride !== "car"
      ? null
      : taken.now
        ? { model: taken.now.model, paint: taken.now.paint }
        : { model: usual.model ?? "", paint: usual.paint ?? "" };
  };
  const look = (inn: boolean, pace: number): Before => {
    const [ox, oy] = spotOf(me.x, me.y),
      holds = ([x0, y0, x1, y1]: (typeof arrives)[number]): boolean => ox > x0 && ox < x1 && oy > y0 && oy < y1;
    const his = drives(),
      far = inn ? Infinity : Math.hypot(me.x - sx, me.y - sy),
      [gx, gy] = valet.does === "brings" ? back : [sx, sy],
      dx = gx - me.x,
      dy = gy - me.y;
    return {
      t: uni.uT.value,
      drives: his,
      stops: !inn && arrives.some(holds) && Math.abs(pace) < SLOW ? his : null,
      beside: world.get().ride === "walk" && far < WALKS,
      sees:
        !inn && Math.hypot(dx, dy) < SEES && dx * Math.cos(me.look) + dy * Math.sin(me.look) > 0.4 * Math.hypot(dx, dy),
    };
  };
  return {
    step: (dt: number, inn: boolean, pace: number): void => {
      laid ||= lay();
      const cars = street.cars();
      if (!waits && cars && laid && waiting.every((c) => cars.ready(c.model)))
        waits = waiting.map((c) => {
          const [x, y] = page(c.at);
          return cars.park({
            model: c.model,
            paint: c.paint,
            x,
            y,
            z: Math.max(h.street, street.height(x, y) ?? h.street),
            face: turn(c.turn),
          });
        });
      if (cars && laid) finds(cars);
      if (valet.does === "keeps" && !shelf.kept(h.id)) valet = IDLE;
      now = look(inn, pace);
      const next = onward(valet, now),
        his = valet.does === "waits" ? null : valet.car,
        says = (line: string): void => {
          note({ symbol: "", says: line }, SAYS);
        };
      valet = next.now;
      if (his && next.puts) {
        const [x, y, face] = next.puts === "lot" ? lot : back,
          done = street.puts({ ...his, x, y, face });
        if (next.puts === "lot") {
          if (done) {
            shelf.gains({ ...his, kept: h.id });
            says("The valet has parked your car");
          } else valet = IDLE;
        } else if (done) {
          shelf.gains(his);
          says("Your car is at the door");
        } else {
          valet = { does: "keeps", car: his };
          says("There is no room at the door right now");
        }
      }
      offer.step(dt, world.get().game === "none" ? offerOf(valet, now) : null);
    },
    drop: (): void => {
      offer.drop();
      for (const one of waits ?? []) if (one) street.cars()?.unpark(one);
      outdoors.remove(own);
      own.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    },
  };
};
