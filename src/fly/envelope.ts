import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rod, tinted } from "../rides/parts.ts";

type At = readonly [number, number, number];
const GORES = 24,
  EACH = 4,
  RISE = 40,
  SWELLS = 0.028,
  CLOTH = [0xdccba4, 0x93392e],
  BAND = 0xb98a3e,
  BANDS = [11.4, 13.2],
  CORD = 0x6d5a3c;
const WILLOW = [0xa27a45, 0x8f6a3a, 0xb0884f],
  ASH = 0x9a6e40,
  DARK = 0x5a3d26,
  STEEL = 0x74787a,
  BRASS = 0xa98442,
  SACK = 0xb09a70,
  HALF = 0.62,
  HIGH = 1.08,
  ROWS = 20,
  LOAD = 2.75;
/** Where the cloth begins, how wide it is there, and how high its crown is, in metres over his feet. */
export const MOUTH = 4;
const OPEN = 1.3,
  CROWN = 18.7;
const side = new THREE.SplineCurve(
  [
    [OPEN, MOUTH],
    [2.75, 5.9],
    [4.6, 8],
    [6.05, 10.4],
    [6.6, 12.6],
    [6.2, 15],
    [4.85, 17],
    [2.6, 18.3],
    [0.02, CROWN],
  ].map(([r, y]) => new THREE.Vector2(r, y)),
).getSpacedPoints(RISE);
/** The cloth between two cords is blown a little outwards, not at the mouth and not at the crown. */
const swells = (k: number, a: number): number =>
  1 + SWELLS * Math.abs(Math.sin((a * GORES) / 2)) * Math.sin((Math.PI * k) / RISE) ** 0.5;
/** Sewn from long pieces in two colours, with a band round the widest place. It keeps its `uv`: `v` is 0 at the mouth. */
export const cloth = (): THREE.BufferGeometry => {
  const smooth = new THREE.LatheGeometry(side, GORES * EACH),
    at = smooth.getAttribute("position");
  for (let n = 0; n < at.count; n += 1) {
    const k = n % (RISE + 1),
      a = (Math.floor(n / (RISE + 1)) / EACH / GORES) * Math.PI * 2,
      s = swells(k, a);
    at.setXYZ(n, at.getX(n) * s, at.getY(n) - MOUTH, at.getZ(n) * s);
  }
  smooth.computeVertexNormals();
  const g = smooth.toNonIndexed(),
    p = g.getAttribute("position"),
    uv = g.getAttribute("uv"),
    rgb = new Float32Array(p.count * 3),
    tone = new THREE.Color();
  for (let n = 0; n < p.count; n += 3) {
    const u = (uv.getX(n) + uv.getX(n + 1) + uv.getX(n + 2)) / 3,
      rows = [0, 1, 2].map((q) => uv.getY(n + q) * RISE),
      y = side[Math.round(Math.min(...rows))].y;
    tone.set(y > BANDS[0] && y < BANDS[1] ? BAND : CLOTH[Math.floor(u * GORES) % 2]);
    for (let q = 0; q < 3; q += 1) tone.toArray(rgb, (n + q) * 3);
  }
  smooth.dispose();
  return g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
/** The cords that lie in the seams, and two rings round it. */
export const net = (): THREE.BufferGeometry =>
  mergeGeometries([
    ...Array.from({ length: GORES }, (_, n) => {
      const a = (n / GORES) * Math.PI * 2;
      return tinted(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            side
              .filter((_, k) => k % 2 === 0)
              .map(({ x, y }) => new THREE.Vector3(Math.sin(a) * (x + 0.012), y - MOUTH, Math.cos(a) * (x + 0.012))),
          ),
          RISE,
          0.016,
          4,
        ),
        CORD,
      );
    }),
    ...[
      [OPEN + 0.01, MOUTH],
      [1.5, 18.55],
    ].map(([r, y]) =>
      tinted(new THREE.TorusGeometry(r, 0.03, 6, 64).rotateX(Math.PI / 2).translate(0, y - MOUTH, 0), DARK),
    ),
  ]);
const square = (half: number, round: number): THREE.Vector2[] => {
  const s = new THREE.Shape(),
    b = half - round;
  s.moveTo(-b, -half)
    .lineTo(b, -half)
    .absarc(b, -b, round, -Math.PI / 2, 0, false)
    .lineTo(half, b)
    .absarc(b, b, round, 0, Math.PI / 2, false)
    .lineTo(-b, half)
    .absarc(-b, b, round, Math.PI / 2, Math.PI, false)
    .lineTo(-half, -b)
    .absarc(-b, -b, round, Math.PI, Math.PI * 1.5, false);
  return s.getSpacedPoints(96).slice(0, 96);
};
const loop = (
  points: readonly THREE.Vector2[],
  y: number,
  r: number,
  tone: number,
  weaves = 0,
  odd = 0,
): THREE.BufferGeometry =>
  tinted(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        points.map(({ x, y: z }, k) => {
          const out = 1 + (weaves * (((k >> 1) + odd) % 2 ? 1 : -1)) / Math.hypot(x, z);
          return new THREE.Vector3(x * out, y, z * out);
        }),
        true,
      ),
      points.length * 2,
      r,
      5,
      true,
    ),
    tone,
  );
/** A basket of willow with a floor of boards, sacks of sand and a cask of oil in it. */
export const basket = (): THREE.BufferGeometry => {
  const line = square(HALF, 0.14),
    posts = line.filter((_, k) => k % 2 === 0);
  return mergeGeometries([
    ...Array.from({ length: ROWS }, (_, k) =>
      loop(line, 0.1 + (k / (ROWS - 1)) * (HIGH - 0.14), 0.0245, WILLOW[(k * 7) % 3], 0.012, k),
    ),
    ...posts.map(({ x, y }) => rod([x, 0.03, y], [x, HIGH, y], 0.011, WILLOW[1])),
    loop(line, HIGH, 0.042, DARK),
    loop(line, 0.07, 0.034, DARK),
    ...[-0.48, -0.24, 0, 0.24, 0.48].map((z, k) =>
      tinted(new THREE.BoxGeometry(1.16, 0.035, 0.232).translate(0, 0.05, z), [ASH, 0x8c6238, 0xa57848][k % 3]),
    ),
    ...[-0.36, 0.36].map((z) => tinted(new THREE.BoxGeometry(1.3, 0.06, 0.07).translate(0, 0.02, z), DARK)),
    ...[
      [-1, -0.3],
      [-1, 0.3],
      [1, -0.3],
      [1, 0.3],
    ].flatMap(([s, z]) => [
      tinted(
        new THREE.LatheGeometry(
          [
            [0, 0],
            [0.075, 0.004],
            [0.108, 0.035],
            [0.112, 0.13],
            [0.096, 0.21],
            [0.05, 0.265],
            [0.022, 0.285],
            [0.045, 0.325],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          12,
        )
          .scale(0.72, 1, 1)
          .translate(s * (HALF + 0.115), 0.5, z),
        SACK,
      ),
      rod([s * (HALF + 0.1), 0.78, z], [s * (HALF + 0.03), HIGH + 0.03, z], 0.008, CORD),
      tinted(
        new THREE.TorusGeometry(0.024, 0.011, 5, 12).rotateX(Math.PI / 2).translate(s * (HALF + 0.115), 0.785, z),
        CORD,
      ),
    ]),
    ...[[-0.4, 0.4]].flatMap(([x, z]) => [
      tinted(
        new THREE.LatheGeometry(
          [
            [0, 0],
            [0.125, 0],
            [0.15, 0.14],
            [0.155, 0.27],
            [0.15, 0.4],
            [0.125, 0.54],
            [0, 0.54],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          18,
        ).translate(x, 0.07, z),
        ASH,
      ),
      ...[0.17, 0.44].map((y) =>
        tinted(new THREE.TorusGeometry(0.152, 0.008, 5, 22).rotateX(Math.PI / 2).translate(x, y, z), STEEL),
      ),
    ]),
  ]);
};
/** Four poles with the burner between them, the hoop that carries the basket, and the ropes. */
export const rig = (): THREE.BufferGeometry => {
  const c = HALF - 0.06,
    i = 0.27,
    y = 2.12,
    corners = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as const,
    ropes: [At, At][] = [];
  for (const [a, b] of corners)
    for (const turn of [-0.35, 0.35]) {
      const w = Math.atan2(b, a) + turn;
      ropes.push([
        [a * c, HIGH, b * c],
        [Math.cos(w) * 0.8, LOAD, Math.sin(w) * 0.8],
      ]);
    }
  for (let n = 0; n < GORES; n += 1) {
    const a = (n / GORES) * Math.PI * 2;
    ropes.push([
      [Math.sin(a) * 0.8, LOAD, Math.cos(a) * 0.8],
      [Math.sin(a) * OPEN, MOUTH, Math.cos(a) * OPEN],
    ]);
  }
  return mergeGeometries([
    ...corners.map(([a, b]) => rod([a * c, 0.1, b * c], [a * i, y, b * i], 0.017, ASH)),
    ...corners.map(([a, b], k) => {
      const [e, f] = corners[(k + 1) % 4];
      return rod([a * i, y, b * i], [e * i, y, f * i], 0.013, STEEL);
    }),
    ...[-1, 1].map((s) => rod([-i * s, y, -i], [i * s, y, i], 0.01, STEEL)),
    tinted(new THREE.CylinderGeometry(0.085, 0.06, 0.12, 18).translate(0, y + 0.06, 0), BRASS),
    ...Array.from({ length: 6 }, (_, k) =>
      tinted(
        new THREE.TorusGeometry(0.115 + k * 0.004, 0.011, 7, 26)
          .rotateX(Math.PI / 2)
          .translate(0, y + 0.1 + k * 0.03, 0),
        BRASS,
      ),
    ),
    rod([-0.4, 0.6, 0.4], [-0.27, y, 0.27], 0.009, BRASS),
    rod([-0.27, y, 0.27], [-0.05, y + 0.03, 0.05], 0.009, BRASS),
    rod([0.03, y + 0.03, 0.04], [0.06, y - 0.02, 0.24], 0.007, STEEL),
    rod([0.06, y - 0.02, 0.22], [0.06, y - 0.02, 0.34], 0.014, DARK),
    tinted(new THREE.TorusGeometry(0.8, 0.032, 9, 60).rotateX(Math.PI / 2).translate(0, LOAD, 0), ASH),
    ...ropes.map(([a, b]) => rod(a, b, 0.009, CORD)),
  ]);
};
/** Where the fire comes out, and its shape: blue at the root, then yellow, and nothing at the tip. */
export const FIRE = 2.32;
export const flame = (): THREE.BufferGeometry => {
  const rings: [number, number, number][] = [
      [0.03, 0, 0x0a2a8a],
      [0.085, 0.12, 0x3a4fa0],
      [0.12, 0.34, 0xc07a2a],
      [0.105, 0.66, 0xb0561a],
      [0.06, 1.02, 0x5a2208],
      [0.005, 1.35, 0],
    ],
    g = new THREE.LatheGeometry(
      rings.map(([r, y]) => new THREE.Vector2(r, y)),
      18,
    ),
    tone = new THREE.Color(),
    n = g.getAttribute("position").count,
    rgb = new Float32Array(n * 3);
  for (let k = 0; k < n; k += 1) tone.set(rings[k % rings.length][2]).toArray(rgb, k * 3);
  return g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
};
