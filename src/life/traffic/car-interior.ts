import { BufferGeometry, Float32BufferAttribute } from "three";
import { type BODY_SPECS, CAR_PARTS, type CabinRim, carCabin, carSeats } from "../../../vendor/slop-newyork/cars.js";
import { box, join } from "../../base/drawing/shape.ts";
import fit from "./car-interior.json" with { type: "json" };

type Spec = (typeof BODY_SPECS)[keyof typeof BODY_SPECS];
type Point = [x: number, y: number, z: number];

export const floorOf = (spec: Spec): number => spec.sill[1][1] + fit.floor.aboveSill;

const tagged = (geometry: BufferGeometry, part: number) =>
  geometry.setAttribute(
    "partId",
    new Float32BufferAttribute(new Float32Array(geometry.getAttribute("position").count).fill(part), 1),
  );

const strip = (first: Point[], next: Point[], part: number = CAR_PARTS.TRIM): BufferGeometry => {
  const corners: number[] = [],
    index: number[] = [];
  for (let i = 1; i < first.length; i += 1) {
    const at = corners.length / 3;
    corners.push(...first[i - 1], ...first[i], ...next[i], ...next[i - 1]);
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(corners, 3));
  made.setAttribute("uv", new Float32BufferAttribute(new Float32Array((corners.length / 3) * 2), 2));
  made.setIndex(index);
  made.computeVertexNormals();
  return tagged(made, part);
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const across = (half: number, y: number, z: number, points: number): Point[] =>
  Array.from({ length: points }, (_, i) => [mix(-half, half, i / (points - 1)), y, z]);

interface Lip {
  at: number;
  edge: number;
  x: number;
  y: number;
  z: number;
}

const lipAt = (lips: Lip[], at: number): Lip => {
  const next = lips.findIndex((lip) => lip.at <= at),
    b = lips[next < 0 ? lips.length - 1 : next],
    a = lips[Math.max(0, next - 1)] ?? b,
    t = a.at === b.at ? 0 : (a.at - at) / (a.at - b.at);
  return {
    at,
    edge: mix(a.edge, b.edge, t),
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    z: mix(a.z, b.z, t),
  };
};

const shell = (spec: Spec, rim: CabinRim): BufferGeometry[] => {
  const lips: Lip[] = rim.map(([at, points]) => {
      const [edge, y, z] = points[points.length - 1];
      return { at, edge, x: edge - spec.cabin.inset, y: y - 0.004, z };
    }),
    floor = floorOf(spec),
    { bulkhead, seats } = spec.interior,
    wall = bulkhead ?? carSeats(spec)[seats.length - 1].z - fit.shelf.behindRearHip,
    back = lipAt(lips, wall),
    front = [...lips.filter(({ at }) => at > wall), back],
    behind = [back, ...lips.filter(({ at }) => at < wall)],
    crown = rim[0][1],
    deck = rim[rim.length - 1][1],
    points = crown.length,
    low = (lip: Lip) => lip.x - fit.floor.inFromLip,
    wide = (lip: Lip, y: number) => mix(low(lip), lip.x, (y - floor) / (lip.y - floor)),
    section = (lip: Lip): Point[] => [
      [-lip.x, lip.y, lip.z],
      [-low(lip), floor, lip.z],
      [low(lip), floor, lip.z],
      [lip.x, lip.y, lip.z],
    ],
    parts: BufferGeometry[] = [];
  for (let i = 1; i < lips.length; i += 1) {
    const a = lips[i - 1],
      b = lips[i];
    for (const side of [-1, 1]) {
      const rows = [a, b].map((lip): Point[] => {
        const ends: Point[] = [
          [side * lip.edge, lip.y + 0.004, lip.z],
          [side * lip.x, lip.y, lip.z],
        ];
        return side < 0 ? ends : ends.reverse();
      });
      parts.push(strip(rows[0], rows[1], CAR_PARTS.BODY));
    }
  }
  for (let i = 1; i < front.length; i += 1) parts.push(strip(section(front[i - 1]), section(front[i])));

  const dash = lipAt(lips, seats[0] + fit.dash.aheadOfFrontSeat),
    top = dash.y - fit.dash.drop,
    under = top - fit.dash.face,
    face = dash.z + fit.dash.rake,
    lipRow = across(wide(dash, top), top, dash.z, points),
    underRow = across(wide(dash, under), under, face, points);
  parts.push(
    strip(crown, lipRow),
    strip([lipRow[0], lipRow[points - 1]], [underRow[0], underRow[points - 1]]),
    strip([underRow[0], underRow[points - 1]], across(low(lips[0]), floor, lips[0].z, 2)),
  );

  const shelf = behind.slice(0, -1).map((lip) => across(lip.x, lip.y, lip.z, points));
  shelf.push(deck);
  for (let i = 1; i < shelf.length; i += 1) parts.push(strip(shelf[i - 1], shelf[i]));
  const sill = across(back.x, back.y, back.z, 2);
  parts.push(strip(across(low(back), floor, back.z, 2), sill));
  if (bulkhead !== undefined) {
    const roof = carCabin(spec, wall).roofY - fit.wall.underRoof;
    parts.push(strip(sill, across(spec.cabin.rail[1] - fit.wall.inFromRail, roof, wall, 2)));
  }
  return parts;
};

export const cushionOf = (spec: Spec, x: number, y: number, z: number) => {
  const { wide, cushion } = fit.seat,
    floor = floorOf(spec);
  return box([wide, y - floor, cushion.front + cushion.back], {
    at: [x, (y + floor) / 2, z + (cushion.front - cushion.back) / 2],
  });
};

const seatsOf = (spec: Spec, beltY: number): BufferGeometry[] => {
  const { wide, cushion, back, headrest } = fit.seat;
  return carSeats(spec).flatMap(({ y, z, left, right }) =>
    [left, right].flatMap((x) => {
      const spine = z - cushion.back - back.deep / 2,
        tall = beltY + back.aboveBelt - y;
      return [
        cushionOf(spec, x, y, z),
        box([wide, tall, back.deep], { at: [x, y + tall / 2, spine] }),
        box([headrest.wide, headrest.to - headrest.from, headrest.deep], {
          at: [x, beltY + (headrest.from + headrest.to) / 2, spine],
        }),
      ].map((made) => tagged(made, CAR_PARTS.TRIM));
    }),
  );
};

export const cabin =
  (spec: Spec) =>
  (rim: CabinRim): BufferGeometry => {
    const belt = rim.reduce((sum, [, points]) => sum + points[0][1], 0) / rim.length;
    return join([...shell(spec, rim), ...seatsOf(spec, belt)]);
  };
