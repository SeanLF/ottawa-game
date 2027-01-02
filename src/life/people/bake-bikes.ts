import { statSync, writeFileSync } from "node:fs";
import type { ColorRepresentation } from "three";
import { BoxGeometry, ExtrudeGeometry, Matrix4, Shape, TorusGeometry, type Vector3 } from "three";
import { writer } from "../../../tools/models/glb.ts";
import frame from "./bake-bikes.json" with { type: "json" };
import { io } from "./gltf-source.ts";
import { type Builder, builder, DARK, KIND, LEATHER, PART, p3, RUBBER, STEEL, WICKER, WOOD } from "./shapes.ts";

interface Fit {
  bottom: number[];
  grip: number[];
  fingers: number[];
  across: number[];
  lean: number[];
  arm: number;
  stand: number;
  gaze: number;
}
interface BikeSpec {
  fit: string;
  wheels: number[][];
  gear: number;
  file?: string;
}
const FITS: Record<string, Fit> = frame.fits,
  BIKES: Record<string, BikeSpec> = frame.bikes;
const [to] = process.argv.slice(2),
  write = writer(io, true),
  RAD = Math.PI / 180;
interface WheelOptions {
  spokes?: number;
  tyre?: number;
  rim?: ColorRepresentation;
  hub?: number;
  tread?: ColorRepresentation;
}
const wheel = (
  b: Builder,
  r: number,
  z: number,
  part: number,
  { spokes = 24, tyre = 0.019, rim = STEEL, hub = 0.022, tread = RUBBER }: WheelOptions = {},
) => {
  const o = { part },
    side = b.at(0, r, z, 0, Math.PI / 2);
  b.add(new TorusGeometry(r - tyre, tyre, b.fine ? 8 : 4, b.fine ? 40 : 16), tread, { ...o, m: side });
  b.add(new TorusGeometry(r - tyre * 2.3, tyre * 0.62, b.fine ? 5 : 3, b.fine ? 40 : 14), rim, { ...o, m: side });
  b.tube([p3(-0.05, r, z), p3(0.05, r, z)], hub, STEEL, { ...o, sides: 8 });
  for (let k = 0; k < (b.fine ? spokes : 8); k += 1) {
    const a = (k / (b.fine ? spokes : 8)) * Math.PI * 2,
      lean = a + (k % 4 < 2 ? 0.12 : -0.12),
      s = k % 2 ? 0.032 : -0.032;
    b.tube(
      [
        p3(s, r + Math.cos(lean) * hub, z + Math.sin(lean) * hub),
        p3(0, r + Math.cos(a) * (r - tyre * 2.6), z + Math.sin(a) * (r - tyre * 2.6)),
      ],
      b.fine ? 0.0016 : 0.003,
      "#c4c9cc",
      { ...o, sides: 3 },
    );
  }
};
interface DriveOptions {
  motor?: boolean;
  guard?: ColorRepresentation | null;
}
const drive = (
  b: Builder,
  [y, z]: number[],
  rear: number,
  r: number,
  { motor = false, guard = null }: DriveOptions = {},
) => {
  const { crank, pedal } = frame,
    o = { part: PART.crank };
  b.tube([p3(-0.05, y, z), p3(0.05, y, z)], 0.026, DARK, {});
  b.add(new TorusGeometry(0.088, 0.005, 4, b.fine ? 32 : 10), DARK, { ...o, m: b.at(-0.052, y, z, 0, Math.PI / 2) });
  if (b.fine)
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2;
      b.tube([p3(-0.052, y, z), p3(-0.052, y + Math.cos(a) * 0.086, z + Math.sin(a) * 0.086)], 0.007, STEEL, {
        ...o,
        sides: 5,
      });
    }
  for (const s of [1, -1]) {
    b.tube([p3(s * 0.07, y, z), p3(s * 0.085, y + s * crank, z)], 0.012, STEEL, { ...o, sides: 6 });
    b.tube([p3(s * 0.05, y, z), p3(s * 0.078, y, z)], 0.017, STEEL, { ...o, sides: 8 });
    b.box(0.088, 0.018, 0.09, RUBBER, s * pedal, y + s * crank - 0.012, z, {
      part: s > 0 ? PART.pedalLeft : PART.pedalRight,
    });
  }
  for (const [a, e] of [
    [0.086, 0.034],
    [-0.086, -0.034],
  ])
    b.tube([p3(-0.052, y + a, z), p3(-0.052, r + e, rear)], 0.0055, "#2d2a27", { sides: 4 });
  b.add(new TorusGeometry(0.034, 0.006, 4, 12), DARK, { m: b.at(-0.052, r, rear, 0, Math.PI / 2) });
  if (motor) b.tube([p3(-0.075, y, z), p3(0.06, y, z)], 0.062, DARK, { sides: 14 });
  if (guard)
    b.box(0.012, 0.1, z - rear, guard, -0.064, (y + r) / 2, (z + rear) / 2, { rx: Math.atan2(r - y, z - rear) });
};
interface SaddleOptions {
  leather?: ColorRepresentation;
  wide?: number;
}
const saddle = (b: Builder, fit: Fit, { leather = DARK, wide = 1 }: SaddleOptions = {}) => {
  const [y, z] = fit.bottom,
    a = frame.seatAngle * RAD,
    base = 0.6,
    up = (d: number) => p3(0, y + Math.sin(a) * d, z - Math.cos(a) * d),
    top = up(base),
    o = { part: PART.seat };
  const shape = new Shape();
  shape.moveTo(0, 0.155);
  shape.bezierCurveTo(0.022, 0.155, 0.026, 0.09, 0.034, 0.02);
  shape.bezierCurveTo(0.05, -0.03, 0.085 * wide, -0.05, 0.085 * wide, -0.1);
  shape.bezierCurveTo(0.08 * wide, -0.135, 0.03, -0.13, 0, -0.12);
  shape.bezierCurveTo(-0.03, -0.13, -0.08 * wide, -0.135, -0.085 * wide, -0.1);
  shape.bezierCurveTo(-0.085 * wide, -0.05, -0.05, -0.03, -0.034, 0.02);
  shape.bezierCurveTo(-0.026, 0.09, -0.022, 0.155, 0, 0.155);
  b.add(
    new ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: b.fine ? 3 : 1,
      curveSegments: b.fine ? 6 : 2,
    }),
    leather,
    { ...o, m: b.at(0, top.y - 0.022, top.z, -Math.PI / 2, 0, 0).multiply(new Matrix4().makeScale(1, -1, 1)) },
  );
  b.tube([up(0.18), top.clone().add(p3(0, -0.03, 0))], 0.0135, STEEL, { ...o, sides: 8 });
  return up;
};
const steering = (at: Vector3, dist: number) => {
  const a = frame.headAngle * RAD;
  return at.clone().add(p3(0, Math.sin(a) * dist, -Math.cos(a) * dist));
};
const headOf = (r: number, z: number) => {
  const a = frame.headAngle * RAD;
  return p3(0, r - Math.cos(a) * frame.rake, z - Math.sin(a) * frame.rake);
};
const fork = (b: Builder, r: number, z: number, part: number, colour: ColorRepresentation, kind: number) => {
  const head = headOf(r, z),
    crown = steering(head, r + 0.05);
  for (const s of [1, -1])
    b.tube([p3(s * 0.05, r, z), p3(s * 0.045, r + 0.12, z - 0.075), p3(s * 0.04, crown.y, crown.z)], 0.011, colour, {
      part,
      kind,
    });
  b.tube([crown.clone().add(p3(-0.045, 0, 0)), crown.clone().add(p3(0.045, 0, 0))], 0.014, colour, {
    part,
    kind,
    sides: 6,
  });
  return { head, crown };
};
const fender = (
  b: Builder,
  r: number,
  z: number,
  part: number,
  from: number,
  end: number,
  colour: ColorRepresentation,
  kind = KIND.paint,
) => {
  const R = r + 0.022,
    g = new TorusGeometry(R, 0.026, b.fine ? 6 : 3, b.fine ? 22 : 8, (end - from) * RAD);
  b.add(g, colour, {
    part,
    kind,
    m: b
      .at(0, r, z, 0, 0, 0)
      .multiply(new Matrix4().makeBasis(p3(0, 0, 1), p3(0, 1, 0), p3(-1, 0, 0)))
      .multiply(new Matrix4().makeRotationZ(from * RAD))
      .multiply(new Matrix4().makeScale(1, 1, 1.15)),
  });
};
const lights = (b: Builder, front: Vector3, rear: Vector3, part = PART.bars) => {
  b.tube([front, front.clone().add(p3(0, 0, 0.05))], 0.03, DARK, { part, sides: 10 });
  b.tube([front.clone().add(p3(0, 0, 0.05)), front.clone().add(p3(0, 0, 0.055))], 0.027, "#fff6dd", {
    part,
    kind: KIND.lamp,
    sides: 10,
  });
  b.box(0.05, 0.03, 0.02, "#b30d12", rear.x, rear.y, rear.z, { kind: KIND.brake });
};
const uprightBars = (b: Builder, top: Vector3) => {
  const [gx, gy, gz] = frame.fits.upright.grip,
    o = { part: PART.bars };
  for (const s of [1, -1]) {
    b.tube(
      [
        p3(0, top.y, top.z),
        p3(s * 0.1, top.y + 0.005, top.z + 0.015),
        p3(s * 0.23, gy - 0.03, gz + 0.13),
        p3(s * (gx - 0.015), gy - 0.03, gz + 0.06),
        p3(s * gx, gy - 0.032, gz - 0.02),
      ],
      0.011,
      STEEL,
      o,
    );
    b.tube(
      [p3(s * (gx - 0.012), gy - 0.031, gz + 0.045), p3(s * (gx + 0.004), gy - 0.033, gz - 0.075)],
      0.017,
      LEATHER,
      { ...o, sides: 8 },
    );
    if (b.fine)
      b.tube([p3(s * 0.2, gy - 0.04, gz + 0.13), p3(s * (gx + 0.012), gy - 0.05, gz + 0.04)], 0.005, DARK, {
        ...o,
        sides: 5,
      });
  }
  b.tube([p3(0.13, gy - 0.02, gz + 0.13), p3(0.13, gy + 0.012, gz + 0.13)], 0.022, STEEL, { ...o, sides: 10 });
};
const stays = (
  b: Builder,
  up: (d: number) => Vector3,
  r: number,
  rear: number,
  y: number,
  z: number,
  join: number,
  kind = KIND.paint,
) => {
  for (const s of [1, -1]) {
    b.tube([p3(s * 0.035, y, z), p3(s * 0.062, r, rear)], 0.0095, "#ffffff", { kind });
    b.tube([up(join).add(p3(s * 0.02, 0, 0)), p3(s * 0.062, r, rear)], 0.0085, "#ffffff", { kind });
  }
};
const rack = (b: Builder, r: number, rear: number, y: number) => {
  for (const s of [1, -1]) {
    b.tube([p3(s * 0.055, y, rear + 0.22), p3(s * 0.055, y, rear - 0.2)], 0.006, DARK, { sides: 5 });
    b.tube([p3(s * 0.066, r, rear), p3(s * 0.055, y, rear - 0.05)], 0.005, DARK, { sides: 5 });
  }
  for (let k = 0; k < 4; k += 1)
    b.tube([p3(-0.055, y, rear + 0.2 - k * 0.12), p3(0.055, y, rear + 0.2 - k * 0.12)], 0.005, DARK, { sides: 5 });
};
interface LowFrameOptions {
  thick?: number;
  battery?: boolean;
  colour?: ColorRepresentation;
}
const lowFrame = (
  b: Builder,
  spec: BikeSpec,
  { thick = 0.019, battery = false, colour = "#ffffff" }: LowFrameOptions = {},
) => {
  const [[fr, fz], [rr, rz]] = spec.wheels,
    fit = frame.fits.upright,
    [y, z] = fit.bottom,
    kind = KIND.paint,
    up = saddle(b, fit, { leather: LEATHER, wide: 1.18 });
  wheel(b, fr, fz, PART.front, { tyre: 0.021 });
  wheel(b, rr, rz, PART.roll, { tyre: 0.021 });
  const { crown } = fork(b, fr, fz, PART.bars, colour, kind),
    head = headOf(fr, fz),
    low = steering(head, fr + 0.09),
    high = steering(head, fr + 0.26),
    top = steering(head, fr + 0.42);
  b.tube([low, high], 0.021, colour, { kind });
  b.tube([crown, top], 0.012, STEEL, { part: PART.bars, sides: 8 });
  uprightBars(b, top);
  b.tube([p3(0, y, z), up(0.46)], thick * 0.85, colour, { kind });
  b.tube([low.clone().add(p3(0, 0.02, 0)), p3(0, y + 0.13, z + 0.21), p3(0, y + 0.01, z + 0.04)], thick, colour, {
    kind,
  });
  b.tube([high.clone().add(p3(0, -0.02, 0)), p3(0, y + 0.29, z + 0.2), up(0.21)], thick * 0.8, colour, { kind });
  stays(b, up, rr, rz, y, z, 0.42);
  drive(b, fit.bottom, rz, rr, { motor: battery, guard: battery ? null : DARK });
  fender(b, fr, fz, PART.bars, 20, 172, "#ffffff");
  fender(b, rr, rz, 0, 8, 190, "#ffffff");
  rack(b, rr, rz, rr * 2 + 0.07);
  lights(b, high.clone().add(p3(0, -0.05, 0.02)), p3(0, rr * 2 + 0.055, rz - 0.205));
  if (battery) {
    b.box(0.11, 0.07, 0.36, DARK, 0, rr * 2 + 0.114, rz);
    b.box(0.074, 0.022, 0.32, STEEL, 0, rr * 2 + 0.076, rz);
    b.box(0.06, 0.05, 0.02, "#0c1a20", 0, top.y + 0.02, top.z - 0.03, { part: PART.bars, kind: KIND.glass });
  }
  return { up, rr, rz, fr, fz, top, high };
};
const early = (b: Builder, spec: BikeSpec) => {
  const [[fr, fz], [rr, rz]] = spec.wheels,
    fit = frame.fits.upright,
    kind = KIND.paint,
    W = "#ffffff",
    up = saddle(b, fit, { leather: LEATHER, wide: 1.2 }),
    o = { part: PART.bars },
    tread = "#8d877a",
    seat = { part: PART.seat };
  wheel(b, fr, fz, PART.front, { tyre: 0.018, spokes: 32, tread });
  wheel(b, rr, rz, PART.roll, { tyre: 0.018, spokes: 36, tread });
  const { crown } = fork(b, fr, fz, PART.bars, W, kind),
    head = headOf(fr, fz),
    low = steering(head, fr + 0.085),
    high = steering(head, fr + 0.25),
    top = steering(head, fr + 0.42),
    rod = p3(0, 0.012, 0.034);
  b.tube([low, high], 0.02, W, { kind });
  b.tube([crown, top], 0.012, STEEL, { ...o, sides: 8 });
  uprightBars(b, top);
  stays(b, up, rr, rz, fit.bottom[0], fit.bottom[1], 0.46);
  for (const s of [1, -1])
    b.tube([up(0.6).add(p3(s * 0.055, -0.075, -0.05)), up(0.6).add(p3(s * 0.055, -0.03, -0.06))], 0.017, STEEL, {
      ...seat,
      sides: 8,
    });
  b.tube([top.clone().add(rod), crown.clone().add(rod), p3(0, fr * 2 + 0.012, fz - 0.02)], 0.0045, STEEL, {
    ...o,
    sides: 5,
  });
  b.box(0.036, 0.008, 0.07, STEEL, 0, fr * 2 + 0.008, fz - 0.02, o);
  const lamp = high.clone().add(p3(0, 0, 0.085));
  b.box(0.062, 0.085, 0.06, "#2b2b2d", lamp.x, lamp.y, lamp.z, o);
  b.tube([lamp.clone().add(p3(0, 0.04, 0)), lamp.clone().add(p3(0, 0.068, 0))], 0.018, "#a9823a", { ...o, sides: 8 });
  b.tube([lamp.clone().add(p3(0, 0, 0.03)), lamp.clone().add(p3(0, 0, 0.042))], 0.028, "#ffe2a8", {
    ...o,
    kind: KIND.lamp,
    sides: 12,
  });
  b.tube([lamp, high], 0.008, STEEL, { ...o, sides: 5 });
  return { up, low, high, fr, fz, rr, rz, y: fit.bottom[0], z: fit.bottom[1], kind, W };
};
const BUILD: Record<string, (b: Builder, spec: BikeSpec) => void> = {
  safety: (b: Builder, spec: BikeSpec) => {
    const { up, low, high, rr, rz, y, z, kind, W } = early(b, spec);
    b.tube([p3(0, y, z), up(0.5)], 0.015, W, { kind });
    b.tube([high.clone().add(p3(0, -0.02, 0)), up(0.47)], 0.015, W, { kind });
    b.tube([low.clone().add(p3(0, 0.02, 0)), p3(0, y, z)], 0.016, W, { kind });
    drive(b, [y, z], rz, rr);
  },
  loop: (b: Builder, spec: BikeSpec) => {
    const { up, low, high, fr, fz, rr, rz, y, z, kind, W } = early(b, spec);
    b.tube([p3(0, y, z), up(0.48)], 0.016, W, { kind });
    b.tube([low.clone().add(p3(0, 0.02, 0)), p3(0, y + 0.13, z + 0.21), p3(0, y + 0.01, z + 0.04)], 0.016, W, { kind });
    b.tube([high.clone().add(p3(0, -0.02, 0)), p3(0, y + 0.27, z + 0.2), up(0.2)], 0.015, W, { kind });
    drive(b, [y, z], rz, rr, { guard: "#2a211b" });
    fender(b, fr, fz, PART.bars, 30, 165, W);
    fender(b, rr, rz, 0, 8, 185, W);
    if (b.fine)
      for (let k = 0; k < 11; k += 1) {
        const a = (20 + k * 9) * RAD,
          R = rr + 0.02;
        for (const s of [1, -1])
          b.tube(
            [p3(s * 0.03, rr + Math.sin(a) * R, rz + Math.cos(a) * R), p3(s * 0.045, rr + 0.03, rz + 0.03)],
            0.0014,
            "#3a3128",
            { sides: 3 },
          );
      }
  },
  city: (b: Builder, spec: BikeSpec) => {
    const { high } = lowFrame(b, spec),
      y = high.y + 0.02,
      z = high.z + 0.21,
      o = { part: PART.bars },
      bars = b.fine ? 9 : 0;
    const wall = (w: number, l: number, m: Matrix4) => {
      const g = new BoxGeometry(w, 0.22, 0.012),
        P = g.attributes.position;
      for (let k = 0; k < P.count; k += 1) if (P.getY(k) < 0) P.setX(k, P.getX(k) * 0.84);
      g.computeVertexNormals();
      b.add(g, WICKER, {
        ...o,
        m: m.multiply(new Matrix4().makeTranslation(0, 0, l / 2)).multiply(new Matrix4().makeRotationX(0.11)),
      });
    };
    for (let k = 0; k < 4; k += 1)
      wall(k % 2 ? 0.26 : 0.36, k % 2 ? 0.34 : 0.24, b.at(0, y + 0.11, z, 0, (k * Math.PI) / 2));
    b.box(0.3, 0.012, 0.2, WICKER, 0, y + 0.004, z, o);
    for (const s of [1, -1]) {
      b.box(0.022, 0.022, 0.28, "#7d5a32", s * 0.18, y + 0.222, z, o);
      b.box(0.37, 0.022, 0.022, "#7d5a32", 0, y + 0.222, z + s * 0.135, o);
      b.tube([p3(s * 0.05, spec.wheels[0][0], spec.wheels[0][1]), p3(s * 0.09, y, z + 0.06)], 0.005, STEEL, {
        ...o,
        sides: 5,
      });
    }
    for (let k = 0; k < bars; k += 1)
      for (const s of [1, -1])
        b.box(0.006, 0.2, 0.004, "#85602f", (k - 4) * 0.036, y + 0.11, z + s * 0.128, { ...o, rx: s * 0.11 });
  },
  carrier: (b: Builder, spec: BikeSpec) => {
    const { rr, rz } = lowFrame(b, spec),
      y = rr * 2 + 0.1,
      s = rz - 0.03,
      shell = "#3b4650";
    b.box(0.29, 0.03, 0.27, shell, 0, y + 0.03, s);
    b.box(0.29, 0.46, 0.03, shell, 0, y + 0.27, s - 0.15, { rx: -0.16 });
    for (const q of [1, -1]) {
      b.box(0.03, 0.2, 0.25, shell, q * 0.145, y + 0.13, s - 0.01);
      b.box(0.03, 0.2, 0.1, shell, q * 0.13, y + 0.42, s - 0.14, { rx: -0.16 });
      b.box(0.07, 0.3, 0.02, shell, q * 0.13, y - 0.12, s + 0.13);
      b.box(0.09, 0.02, 0.13, shell, q * 0.14, y - 0.27, s + 0.17);
    }
  },
  electric: (b: Builder, spec: BikeSpec) => {
    lowFrame(b, spec, { thick: 0.027, battery: true });
  },
  cargo: (b: Builder, spec: BikeSpec) => {
    const [[fr, fz], [rr, rz]] = spec.wheels,
      fit = frame.fits.upright,
      [y, z] = fit.bottom,
      kind = KIND.paint,
      up = saddle(b, fit, { leather: DARK, wide: 1.15 }),
      W = "#ffffff";
    wheel(b, fr, fz, PART.front, { tyre: 0.026, spokes: 20 });
    wheel(b, rr, rz, PART.roll, { tyre: 0.026 });
    fork(b, fr, fz, PART.bars, W, kind);
    const post = steering(headOf(0.34, 0.6), 0),
      foot = steering(post, 0.36),
      top = steering(post, 0.76),
      head = steering(headOf(fr, fz), fr + 0.08),
      tip = steering(headOf(fr, fz), fr + 0.2);
    b.tube([foot, top], 0.014, STEEL, { part: PART.bars, sides: 8 });
    uprightBars(b, top);
    b.tube([foot, steering(post, 0.6)], 0.021, W, { kind });
    b.tube([p3(0, y, z), up(0.46)], 0.02, W, { kind });
    b.tube([steering(post, 0.56), up(0.34)], 0.018, W, { kind });
    b.tube([steering(post, 0.42), p3(0, y + 0.02, z)], 0.02, W, { kind });
    b.tube([head, tip], 0.021, W, { kind });
    for (const s of [1, -1]) {
      b.tube(
        [
          p3(s * 0.03, y - 0.02, z),
          p3(s * 0.2, 0.2, 0.46),
          p3(s * 0.21, 0.2, 1.12),
          p3(s * 0.03, head.y - 0.02, head.z),
        ],
        0.016,
        W,
        { kind },
      );
      b.tube([p3(s * 0.21, 0.2, 0.5), foot], 0.013, W, { kind });
    }
    stays(b, up, rr, rz, y, z, 0.42);
    drive(b, fit.bottom, rz, rr, { guard: DARK });
    fender(b, rr, rz, 0, 8, 190, W);
    fender(b, fr, fz, PART.bars, 20, 160, W);
    const side = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, l0: number, l1: number) => {
      for (const s of [1, -1]) {
        const g = new BoxGeometry(0.016, y1 - y0, 1),
          P = g.attributes.position;
        for (let k = 0; k < P.count; k += 1) {
          const t = P.getY(k) > 0 ? 1 : 0,
            e = P.getZ(k) > 0 ? 1 : 0;
          P.setX(k, P.getX(k) + s * (x0 + (x1 - x0) * t));
          P.setZ(k, e ? l0 + (l1 - l0) * t : z0 + (z1 - z0) * t);
        }
        g.computeVertexNormals();
        b.add(g, WOOD, { m: b.at(0, (y0 + y1) / 2, 0) });
      }
    };
    side(0.24, 0.31, 0.24, 0.64, 0.44, 0.42, 1.1, 1.18);
    b.box(0.48, 0.016, 0.68, WOOD, 0, 0.245, 0.77);
    b.box(0.55, 0.4, 0.016, WOOD, 0, 0.44, 0.435, { rx: -0.05 });
    b.box(0.55, 0.41, 0.016, WOOD, 0, 0.44, 1.14, { rx: 0.2 });
    for (const s of [1, -1]) b.box(0.03, 0.03, 0.78, DARK, s * 0.31, 0.645, 0.8);
    const loads: [number, number, number, number, number, number, ColorRepresentation][] = [
      [-0.1, 0.42, 0.62, 0.26, 0.34, 0.24, "#b08d5e"],
      [0.13, 0.39, 0.72, 0.18, 0.28, 0.3, "#5d7a4c"],
      [-0.05, 0.38, 0.97, 0.34, 0.26, 0.2, "#c7b089"],
    ];
    for (const [x, yy, zz, w, t, l, c] of loads) b.box(w, t, l, c, x, yy, zz);
    lights(b, tip.clone().add(p3(0, -0.02, 0.015)), p3(0, rr + 0.12, rz - rr - 0.035));
  },
  hybrid: (b: Builder, spec: BikeSpec) => {
    const [[fr, fz], [rr, rz]] = spec.wheels,
      fit = frame.fits.flat,
      [y, z] = fit.bottom,
      [gx, gy, gz] = fit.grip,
      kind = KIND.paint,
      W = "#ffffff",
      up = saddle(b, fit),
      o = { part: PART.bars };
    wheel(b, fr, fz, PART.front, { rim: DARK });
    wheel(b, rr, rz, PART.roll, { rim: DARK });
    const { crown } = fork(b, fr, fz, PART.bars, DARK, KIND.plain),
      head = headOf(fr, fz),
      low = steering(head, fr + 0.09),
      high = steering(head, fr + 0.23),
      top = steering(head, fr + 0.31);
    b.tube([low, high], 0.022, W, { kind });
    b.tube([crown, top], 0.014, DARK, { ...o, sides: 8 });
    b.tube([top, p3(0, gy - 0.032, gz + 0.03)], 0.015, DARK, { ...o, sides: 8 });
    b.tube(
      [
        p3(-gx - 0.05, gy - 0.032, gz - 0.005),
        p3(-0.12, gy - 0.032, gz + 0.03),
        p3(0.12, gy - 0.032, gz + 0.03),
        p3(gx + 0.05, gy - 0.032, gz - 0.005),
      ],
      0.0125,
      DARK,
      o,
    );
    for (const s of [1, -1]) {
      b.tube(
        [p3(s * (gx - 0.06), gy - 0.032, gz + 0.004), p3(s * (gx + 0.055), gy - 0.032, gz - 0.006)],
        0.017,
        RUBBER,
        { ...o, sides: 8 },
      );
      if (b.fine)
        b.tube([p3(s * (gx - 0.09), gy - 0.042, gz + 0.045), p3(s * (gx + 0.03), gy - 0.05, gz + 0.05)], 0.005, STEEL, {
          ...o,
          sides: 5,
        });
    }
    b.tube([p3(0, y, z), up(0.5)], 0.016, W, { kind });
    b.tube([high.clone().add(p3(0, -0.03, 0)), up(0.47)], 0.0165, W, { kind });
    b.tube([low.clone().add(p3(0, 0.03, 0)), p3(0, y, z)], 0.021, W, { kind });
    stays(b, up, rr, rz, y, z, 0.46);
    drive(b, fit.bottom, rz, rr);
    lights(b, p3(0, gy - 0.05, gz + 0.06), p3(0, y + 0.52, z - 0.21));
    b.tube([p3(0, y + 0.12, z + 0.12), p3(0, y + 0.29, z + 0.24)], 0.033, "#2f6f8f", { sides: 10 });
  },
  road: (b: Builder, spec: BikeSpec) => {
    const [[fr, fz], [rr, rz]] = spec.wheels,
      fit = frame.fits.drop,
      [y, z] = fit.bottom,
      [gx, gy, gz] = fit.grip,
      kind = KIND.paint,
      W = "#ffffff",
      up = saddle(b, fit, { wide: 0.85 }),
      o = { part: PART.bars };
    wheel(b, fr, fz, PART.front, { tyre: 0.0135, rim: DARK, spokes: 18 });
    wheel(b, rr, rz, PART.roll, { tyre: 0.0135, rim: DARK, spokes: 20 });
    const { crown } = fork(b, fr, fz, PART.bars, W, kind),
      head = headOf(fr, fz),
      low = steering(head, fr + 0.075),
      high = steering(head, fr + 0.22),
      top = steering(head, fr + 0.26),
      mid = p3(0, gy - 0.035, gz - 0.09);
    b.tube([low, high], 0.02, W, { kind });
    b.tube([crown, top], 0.013, DARK, { ...o, sides: 8 });
    b.tube([top, mid], 0.014, DARK, { ...o, sides: 8 });
    for (const s of [1, -1]) {
      b.tube(
        [
          mid,
          p3(s * (gx - 0.03), gy - 0.035, gz - 0.09),
          p3(s * gx, gy - 0.035, gz - 0.05),
          p3(s * gx, gy - 0.05, gz + 0.02),
          p3(s * (gx + 0.006), gy - 0.11, gz + 0.03),
          p3(s * (gx + 0.012), gy - 0.155, gz - 0.02),
          p3(s * (gx + 0.014), gy - 0.16, gz - 0.09),
        ],
        0.0145,
        "#1d1e21",
        o,
      );
      b.tube(
        [p3(s * gx, gy - 0.036, gz - 0.02), p3(s * gx, gy - 0.02, gz + 0.055), p3(s * gx, gy + 0.012, gz + 0.075)],
        0.017,
        "#1a1a1c",
        o,
      );
      if (b.fine)
        b.tube([p3(s * gx, gy - 0.03, gz + 0.07), p3(s * (gx + 0.005), gy - 0.14, gz + 0.055)], 0.005, STEEL, {
          ...o,
          sides: 5,
        });
    }
    b.tube([p3(0, y, z), up(0.52)], 0.0155, W, { kind });
    b.tube([high.clone().add(p3(0, -0.025, 0)), up(0.49)], 0.0155, W, { kind });
    b.tube([low.clone().add(p3(0, 0.025, 0)), p3(0, y, z)], 0.02, W, { kind });
    stays(b, up, rr, rz, y, z, 0.48);
    drive(b, fit.bottom, rz, rr);
    lights(b, p3(0, gy - 0.07, gz - 0.03), p3(0, y + 0.55, z - 0.21));
  },
};
interface BikeRow {
  id: string;
  paints: boolean;
  long: number;
  wide: number;
  tall: number;
  front: number;
  rear: number;
  fit: string;
  gear: number;
  base: number;
  parts: (number[] | null)[];
}
const list: BikeRow[] = [];
for (const [id, spec] of Object.entries(BIKES)) {
  const [[fr, fz], [rr, rz]] = spec.wheels,
    [y, z] = FITS[spec.fit].bottom,
    told = [],
    stem = id === "cargo" ? [0.34, 0.6] : [fr, fz];
  for (const level of ["near", "far"]) {
    const b = builder(level === "near"),
      { h } = b,
      path = `${to}/rides/${spec.file ?? `bike-${id}`}-${level}.glb`;
    BUILD[id](b, spec);
    if (id === "cargo")
      h.part.forEach((q, k) => {
        if (q === PART.bars && h.at[k * 3 + 2] < 0.95) h.part[k] = 9;
      });
    const tris = await write(
      path,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false],
      },
      new Uint32Array(h.index),
    );
    told.push(`${level} ${tris} tris ${(statSync(path).size / 1e3).toFixed(0)} KB`);
  }
  const { roll, front, bars, crank, pedalLeft, pedalRight, seat } = PART;
  list.push({
    id: `bike-${id}`,
    paints: true,
    long: +(fz + fr - rz + rr).toFixed(2),
    wide: 0.62,
    tall: 1.8,
    front: +(fz + fr).toFixed(2),
    rear: +(rz - rr).toFixed(2),
    fit: spec.fit,
    gear: spec.gear,
    base: +(fz - rz).toFixed(2),
    parts: [
      [roll, 0, rr, rz],
      null,
      [crank, 0, y, z],
      [pedalLeft, 0, y, z],
      [pedalRight, 0, y, z],
      [bars, 0, fr, fz],
      [front, 0, fr, fz],
      [seat, 0, 0, 0],
      [bars, 0, ...stem],
    ],
  });
  console.log(id, told.join("; "));
}
writeFileSync(`${to}/rides/bikes-2.json`, JSON.stringify(list));
