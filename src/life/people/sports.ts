import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import leaf from "../../base/drawing/leaf.json" with { type: "json" };
import { toolOf } from "../../place/nature/water/tools.ts";
import courts from "../../place/sport/courts/courts.json" with { type: "json" };
import glyphs from "./glyphs.json" with { type: "json" };
import { KIND, p3 } from "./shapes.ts";
import table from "./sports.json" with { type: "json" };

type Triple = [number, number, number];
type Colour = string | number;
export interface Placed {
  at?: number[];
  turn?: number[];
  size?: number;
  colour?: string;
  text?: string;
  path?: number[][];
  box?: number[];
  r?: number;
  apart?: number;
  faces?: number;
}
interface Builder {
  fine: boolean;
  add: (g: BufferGeometry, colour: Colour, o?: { m?: Matrix4; kind?: number }) => void;
}
interface Spec {
  colours: string[];
}
type Held = ReturnType<typeof held>;
const triple = (v: number[]): Triple => [v[0], v[1], v[2]];
const Y = new Vector3(0, 1, 0),
  lamp = { kind: KIND.lamp };
const held = (b: Builder, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Placed) => {
  const own = new Matrix4().compose(
    p3(...triple(at)),
    new Quaternion().setFromEuler(new Euler(...triple(turn))),
    p3(size, size, size),
  );
  const add = (g: BufferGeometry, colour: Colour, m = new Matrix4(), o: { kind?: number } = {}) =>
    b.add(g, colour, { ...o, m: own.clone().multiply(m) });
  const bar = (a: number[], c: number[], r: number, colour: Colour, sides = 8) => {
    const from = p3(...triple(a)),
      way = p3(...triple(c)).sub(from),
      long = way.length(),
      mid = from.addScaledVector(way, 0.5);
    add(
      new CylinderGeometry(r, r, long, b.fine ? sides : 3, 1, true),
      colour,
      new Matrix4().compose(mid, new Quaternion().setFromUnitVectors(Y, way.normalize()), p3(1, 1, 1)),
    );
  };
  const bent = (points: number[][], r: number, colour: Colour) => {
    for (let k = 1; k < points.length; k += b.fine ? 1 : 2)
      bar(points[k - 1], points[Math.min(points.length - 1, k + (b.fine ? 0 : 1))], r, colour, 7);
  };
  const box = (sides: number[], colour: Colour, [x, y, z]: number[], turned = [0, 0, 0]) =>
    add(
      new BoxGeometry(...triple(sides)),
      colour,
      new Matrix4().makeRotationFromEuler(new Euler(...triple(turned))).setPosition(x, y, z),
    );
  return { add, bar, bent, box, fine: b.fine };
};
const toned = (row: Placed, spec: Spec, k = 0) => (k === 0 && row.colour) || spec.colours[k];
const orb = (h: Held, r: number) => (h.fine ? new SphereGeometry(r, 10, 7) : new OctahedronGeometry(r, 1));
const seam = (h: Held, r: number, colour: Colour, turn: number[], thick = 0.035) => {
  if (h.fine)
    h.add(
      new TorusGeometry(r, r * thick, 3, 16),
      colour,
      new Matrix4().makeRotationFromEuler(new Euler(...triple(turn))),
    );
};

const hockeyStick = (b: Builder, row: Placed) => {
  const s = table.hockeyStick,
    h = held(b, row);
  h.box([0.034, s.long, 0.024], toned(row, s), [0, s.long / 2, 0]);
  h.box([s.blade, 0.075, 0.018], toned(row, s, 1), [s.blade / 2 - 0.02, 0, 0]);
  if (h.fine) h.box([0.042, 0.18, 0.032], toned(row, s, 1), [0, s.long - 0.09, 0]);
};
const lacrosseStick = (b: Builder, row: Placed) => {
  const s = table.lacrosseStick,
    h = held(b, row),
    top = s.long - s.head,
    w = s.wide / 2,
    rim = [
      [0, top, 0],
      [-w, top + 0.14, 0],
      [-w, s.long - 0.05, 0],
      [0, s.long, 0],
      [w, s.long - 0.05, 0],
      [w, top + 0.14, 0],
      [0, top, 0],
    ];
  h.bar([0, 0, 0], [0, top, 0], 0.017, toned(row, s));
  h.bent(rim, 0.016, toned(row, s, 1));
  if (!h.fine) return;
  for (const t of [-0.5, 0, 0.5]) h.bar([t * w, top + 0.07, 0], [t * w * 1.6, s.long - 0.03, 0], 0.004, s.colours[2]);
  for (let y = top + 0.11; y < s.long - 0.04; y += 0.06) h.bar([-w, y, 0], [w, y, 0], 0.004, s.colours[2]);
};
const curlingStone = (b: Builder, row: Placed) => {
  const s = table.curlingStone,
    h = held(b, row),
    r = s.r,
    line = [
      [0, 0],
      [r * 0.75, 0],
      [r, s.high * 0.35],
      [r, s.high * 0.65],
      [r * 0.75, s.high],
      [0, s.high],
    ].map((p) => new Vector2(p[0], p[1]));
  h.add(new LatheGeometry(line, h.fine ? 16 : 6), s.colours[0]);
  h.add(
    new CylinderGeometry(r * 0.66, r * 0.7, 0.03, h.fine ? 16 : 6),
    toned({}, s, 1),
    new Matrix4().setPosition(0, s.high + 0.012, 0),
  );
  h.bent(
    [
      [0, s.high, 0],
      [0, s.high + 0.07, 0],
      [r * 0.55, s.high + 0.075, 0],
    ],
    0.018,
    toned(row, s, 1),
  );
};
const basketball = (b: Builder, row: Placed) => {
  const s = table.basketball,
    h = held(b, row);
  h.add(orb(h, s.r), toned(row, s));
  for (const t of [
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [0, Math.PI / 2, 0],
  ])
    seam(h, s.r, s.colours[1], t);
};
const soccerBall = (b: Builder, row: Placed) => {
  const s = table.soccerBall,
    h = held(b, row);
  h.add(orb(h, s.r), toned(row, s));
  if (!h.fine) return;
  const dots = new IcosahedronGeometry(1, 0).attributes.position;
  for (let k = 0; k < dots.count; k += 5) {
    const way = new Vector3().fromBufferAttribute(dots, k).normalize(),
      turn = new Quaternion().setFromUnitVectors(Y, way);
    h.add(
      new CylinderGeometry(s.r * 0.3, s.r * 0.34, 0.008, 5),
      s.colours[1],
      new Matrix4().compose(way.multiplyScalar(s.r * 0.97), turn, p3(1, 1, 1)),
    );
  }
};
const football = (b: Builder, row: Placed) => {
  const s = table.football,
    h = held(b, row);
  h.add(orb(h, s.r), toned(row, s), new Matrix4().makeScale(s.long / 2 / s.r, 1, 1));
  if (!h.fine) return;
  h.box([0.09, 0.008, 0.012], s.colours[1], [0, s.r, 0]);
  for (const x of [-0.03, 0, 0.03]) h.box([0.008, 0.01, 0.04], s.colours[1], [x, s.r, 0]);
  for (const x of [-0.08, 0.08])
    h.add(
      new TorusGeometry(s.r * 0.78, 0.005, 3, 16),
      s.colours[1],
      new Matrix4().makeRotationY(Math.PI / 2).setPosition(x, 0, 0),
    );
};
const baseball = (b: Builder, row: Placed) => {
  const s = table.baseball,
    h = held(b, row);
  h.add(orb(h, s.r), toned(row, s));
  seam(h, s.r, s.colours[1], [0.5, 0.4, 0], 0.07);
  seam(h, s.r, s.colours[1], [-0.5, -0.4, 0], 0.07);
};
const tennisBall = (b: Builder, row: Placed) => {
  const h = held(b, row),
    [red, green, blue] = courts.play.tennis.tone.map((v) => v / 255),
    felt = new Color().setRGB(red, green, blue, SRGBColorSpace);
  h.add(orb(h, courts.play.tennis.ball), row.colour ?? felt.getHex());
};
const trumpet = (b: Builder, row: Placed) => {
  const s = table.trumpet,
    h = held(b, row),
    colour = toned(row, s),
    half = s.long / 2;
  h.bar([0, 0, -half], [0, 0, half * 0.5], 0.015, colour);
  const flare = [
    [0.015, 0],
    [0.022, 0.08],
    [0.045, 0.14],
    [s.bell, 0.17],
  ].map((p) => new Vector2(p[0], p[1]));
  h.add(
    new LatheGeometry(flare, h.fine ? 16 : 6),
    colour,
    new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, half * 0.5),
  );
  h.bent(
    [
      [0, 0, -half * 0.55],
      [0, -0.07, -half * 0.45],
      [0, -0.07, half * 0.3],
      [0, 0, half * 0.4],
    ],
    0.012,
    colour,
  );
  if (h.fine) for (const z of [-0.07, -0.01, 0.05]) h.bar([0, -0.08, z], [0, 0.07, z], 0.017, colour);
};
const trophy = (b: Builder, row: Placed) => {
  const s = table.trophy,
    h = held(b, row),
    line = [
      [0, 0],
      [s.r * 0.8, 0],
      [s.r * 0.25, s.high * 0.2],
      [s.r * 0.25, s.high * 0.45],
      [s.r, s.high * 0.65],
      [s.r, s.high],
      [0, s.high * 0.85],
    ].map((p) => new Vector2(p[0], p[1]));
  h.add(new LatheGeometry(line, h.fine ? 6 : 4), toned(row, s));
};
const handlebar = (b: Builder, row: Placed) => {
  const s = table.handlebar,
    h = held(b, row),
    w = s.wide / 2,
    side = (k: number) => [
      [0, 0, 0],
      [k * w * 0.3, 0.01, 0],
      [k * w * 0.55, 0.13, 0],
      [k * w, 0.15, 0],
      [k * w * 1.05, 0.09, -0.07],
    ];
  for (const k of [-1, 1]) {
    h.bent(side(k), s.r, toned(row, s));
    h.bar([k * w * 1.04, 0.1, -0.055], [k * w * 1.09, 0.04, -0.12], s.r * 1.5, s.colours[1]);
  }
};
const roundLamp = (b: Builder, row: Placed) => {
  const s = table.lamp,
    h = held(b, row),
    n = h.fine ? 16 : 6,
    face = (r: number, z: number, colour: string) =>
      h.add(
        new CylinderGeometry(r, r, 0.02, n),
        colour,
        new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, z),
        lamp,
      );
  h.add(
    new CylinderGeometry(s.r, s.r * 0.6, s.deep, n),
    s.colours[0],
    new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, -s.deep / 2),
  );
  face(s.r * 0.82, 0, toned(row, s, 1));
  if (h.fine) face(s.r * 0.45, 0.008, s.colours[2]);
};
const canoePaddle = (b: Builder, row: Placed) => {
  const s = table.canoePaddle,
    h = held(b, row),
    colour = toned(row, s);
  if (!h.fine) {
    h.box([0.035, s.long, 0.02], s.colours[1], [0, s.long / 2, 0]);
    h.box([0.18, 0.46, 0.022], colour, [0, s.long - 0.23, 0]);
    return;
  }
  const g = toolOf("single");
  h.add(g, s.colours[1]);
  h.box([0.172, 0.4, 0.028], colour, [0, s.long - 0.25, 0]);
  for (const y of [s.long - 0.05, s.long - 0.45])
    h.add(
      new CylinderGeometry(0.086, 0.086, 0.028, 8),
      colour,
      new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0),
    );
};
const horse = (b: Builder, row: Placed, from: { horse: BufferGeometry }) => {
  const s = table.horse,
    h = held(b, row),
    colour = toned(row, s);
  if (!h.fine) {
    h.box([0.08, 0.1, 0.24], colour, [0, 0.17, 0]);
    h.box([0.05, 0.14, 0.07], colour, [0, 0.25, 0.13], [0.5, 0, 0]);
    h.box([0.07, 0.12, 0.2], colour, [0, 0.06, 0]);
    return;
  }
  h.add(from.horse, colour, new Matrix4().makeRotationY(-Math.PI / 2));
};
const maple = (b: Builder, row: Placed) => {
  const s = table.maple,
    h = held(b, row),
    unit = s.high / 19,
    half = leaf.map(([x, y]) => new Vector2(x * unit, (11.5 - y) * unit)),
    round = [...half, ...[...half].reverse().map((p) => new Vector2(-p.x, p.y))],
    g = new ExtrudeGeometry(new Shape(round.filter((p, k) => !k || !p.equals(round[k - 1]))), {
      depth: s.thick,
      bevelEnabled: false,
    });
  h.add(g, toned(row, s));
};
const letters = (b: Builder, row: Placed) => {
  const s = table.letters,
    h = held(b, row),
    text = [...(row.text ?? "")],
    start = -(text.length * (s.wide + s.gap) - s.gap) / 2;
  text.forEach((c, k) => {
    for (const [x0, y0, x1, y1] of glyphs[c as keyof typeof glyphs]) {
      const dx = (x1 - x0) * s.wide,
        dy = (y1 - y0) * s.high,
        mid = [start + k * (s.wide + s.gap) + ((x0 + x1) / 2) * s.wide, ((y0 + y1) / 2 - 0.5) * s.high],
        long = Math.hypot(dx, dy) + s.stroke * 0.8,
        turn = Math.atan2(dy, dx);
      if (h.fine) h.box([long, s.stroke, s.thick], toned(row, s), [...mid, 0], [0, 0, turn]);
      else
        h.add(
          new PlaneGeometry(long, s.stroke),
          toned(row, s),
          new Matrix4().makeRotationZ(turn).setPosition(mid[0], mid[1], s.thick / 2),
        );
    }
  });
};
const rod = (b: Builder, row: Placed) => {
  const s = table.rod;
  held(b, row).bent(row.path ?? [], row.r ?? s.r, toned(row, s));
};
const along = (path: number[][], apart: number, each: (at: Vector3, way: Vector3, long: number) => void) => {
  for (let k = 1; k < path.length; k += 1) {
    const a = p3(...triple(path[k - 1])),
      way = p3(...triple(path[k])).sub(a),
      long = way.length(),
      n = Math.max(1, Math.round(long / apart));
    for (let i = 0; i < n; i += 1) each(a.clone().addScaledVector(way, (i + 0.5) / n), way, long / n);
  }
};
const studs = (b: Builder, row: Placed) => {
  const s = table.studs,
    h = held(b, row);
  if (!h.fine) return;
  along(row.path ?? [], row.apart ?? s.apart, (at) =>
    h.add(new OctahedronGeometry(s.r, 0), toned(row, s), new Matrix4().setPosition(at)),
  );
};
const tape = (b: Builder, row: Placed) => {
  const s = table.tape,
    h = held(b, row);
  let k = 0;
  along(row.path ?? [], s.apart * (h.fine ? 1 : 3), (at, way, long) => {
    const turn = new Quaternion().setFromUnitVectors(p3(0, 0, 1), way.clone().normalize()),
      face = new Matrix4()
        .compose(at, turn, p3(1, 1, 1))
        .multiply(new Matrix4().makeRotationY((Math.PI / 2) * (row.faces ?? 1)));
    h.add(new PlaneGeometry(long, s.wide), s.colours[k % 2], face);
    k += 1;
  });
};
const block = (b: Builder, row: Placed) => {
  held(b, row).box(row.box ?? [], toned(row, table.block), [0, 0, 0]);
};
export const things = {
  hockeyStick,
  lacrosseStick,
  curlingStone,
  basketball,
  soccerBall,
  football,
  baseball,
  tennisBall,
  trumpet,
  trophy,
  handlebar,
  lamp: roundLamp,
  canoePaddle,
  horse,
  maple,
  letters,
  rod,
  studs,
  tape,
  block,
};
