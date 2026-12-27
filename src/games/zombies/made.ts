import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { plate, toned, turned } from "../../melee/shapes.ts";
import { EDGE } from "../../melee/edge.ts";
import type { GunId } from "./guns.ts";

/** Guns that no pack had, made in code: metres, the grip at the middle, the muzzle along +z. `uv.x` says how much of a corner is metal, `uv.y` which moving part it belongs to: 1 slides back, 2 turns on its pin, 3 is the drum. */
const DULL = 0x565b5e,
  DARK = 0x3a3e41,
  BORE = 0x060606,
  BRIGHT = 0x868c90,
  WALNUT = 0x5b3822;
const part = (g: THREE.BufferGeometry, is = 0): THREE.BufferGeometry => {
  const uv = g.getAttribute("uv");
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getY(k), is);
  return g;
};
const all = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(list);
/** A tube along the gun with an open mouth. */
const tube = (r: number, from: number, to: number, y: number, tone = DULL, bore = 0): THREE.BufferGeometry =>
  all([
    turned(
      [
        [r, from],
        [r, to],
      ],
      tone,
      18,
      1,
    ),
    turned(
      [
        [r, to],
        [bore, to],
      ],
      tone,
      18,
      1,
    ),
    turned(
      [
        [0, from],
        [r, from],
      ],
      tone,
      18,
      1,
    ),
    ...(bore
      ? [
          turned(
            [
              [bore, to],
              [bore, to - 0.02],
            ],
            BORE,
            14,
          ),
          turned(
            [
              [bore, to - 0.02],
              [0, to - 0.02],
            ],
            BORE,
            14,
          ),
        ]
      : []),
  ])
    .rotateX(Math.PI / 2)
    .translate(0, y, 0);
/** A thin bow of steel under the gun, such as the one round a trigger. */
const bow = (line: [ahead: number, high: number][], thick: number, tone = DULL): THREE.BufferGeometry =>
  toned(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(line.map(([z, y]) => new THREE.Vector3(0, y, z))),
      line.length * 5,
      thick,
      6,
    ),
    tone,
    1,
  );
const trigger = (z: number, y: number): THREE.BufferGeometry =>
  plate(
    [
      [z, y],
      [z + 0.006, y],
      [z + 0.004, y - 0.012],
      [z + 0.001, y - 0.023],
      [z - 0.002, y - 0.022],
      [z - 0.001, y - 0.011],
    ],
    0.004,
    DARK,
    { shine: 1, edge: 0.0008 },
  );

/** Six rounds in a drum, one hammer that has to be drawn back for each of them, and a plain walnut grip. */
const revolver = (): THREE.BufferGeometry => {
  const AXIS = 0.064,
    FAR = 0.0135,
    ring = Array.from({ length: 90 }, (_, k) => {
      const a = (k / 90) * Math.PI * 2,
        r = 0.0215 - 0.0042 * Math.max(0, Math.cos(a * 6)) ** 4;
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    });
  const drum = toned(
    new THREE.ExtrudeGeometry(new THREE.Shape(ring), {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelOffset: -0.0015,
      bevelSegments: 1,
    }).translate(0, AXIS, 0.0185),
    DULL,
    1,
  );
  const mouths = Array.from({ length: 6 }, (_, k) => {
    const a = Math.PI / 2 + (k * Math.PI) / 3;
    return toned(
      new THREE.CircleGeometry(0.0052, 12).translate(Math.cos(a) * FAR, AXIS + Math.sin(a) * FAR, 0.0584),
      BORE,
    );
  });
  return all([
    part(
      plate(
        [
          [0.004, 0.066],
          [0.022, 0.036],
          [0.019, 0.01],
          [0.008, -0.018],
          [0.004, -0.04],
          [-0.006, -0.05],
          [-0.028, -0.047],
          [-0.034, -0.036],
          [-0.028, -0.008],
          [-0.02, 0.02],
          [-0.014, 0.046],
        ],
        0.031,
        WALNUT,
        { edge: 0.009, round: true },
      ),
    ),
    ...[
      plate(
        [
          [-0.01, 0.044],
          [-0.004, 0.068],
          [0.002, 0.092],
          [0.016, 0.092],
          [0.016, 0.03],
          [0, 0.03],
        ],
        0.022,
        DULL,
        { shine: 1 },
      ),
      plate(
        [
          [0.012, 0.03],
          [0.08, 0.03],
          [0.08, 0.042],
          [0.012, 0.042],
        ],
        0.021,
        DULL,
        { shine: 1 },
      ),
      plate(
        [
          [0.012, 0.0865],
          [0.08, 0.0865],
          [0.08, 0.0925],
          [0.012, 0.0925],
        ],
        0.013,
        DULL,
        { shine: 1 },
      ),
      plate(
        [
          [0.061, 0.03],
          [0.08, 0.03],
          [0.08, 0.0925],
          [0.061, 0.0925],
        ],
        0.02,
        DULL,
        { shine: 1 },
      ),
      tube(0.0215, 0.005, 0.0165, AXIS),
      tube(0.0088, 0.078, 0.235, 0.0775, DULL, 0.0055),
      tube(0.0046, 0.078, 0.196, 0.0615).translate(-0.006, 0, 0),
      plate(
        [
          [0.219, 0.084],
          [0.231, 0.084],
          [0.229, 0.0985],
          [0.224, 0.0985],
        ],
        0.0032,
        BRIGHT,
        { shine: 1, edge: 0.0008 },
      ),
      bow(
        [
          [0.022, 0.031],
          [0.024, 0.012],
          [0.04, 0.003],
          [0.057, 0.01],
          [0.063, 0.031],
        ],
        0.0024,
      ),
      trigger(0.041, 0.033),
    ].map((g) => part(g)),
    part(
      plate(
        [
          [-0.004, 0.062],
          [0.006, 0.062],
          [0.007, 0.084],
          [0.003, 0.092],
          [-0.012, 0.1],
          [-0.016, 0.097],
          [-0.006, 0.084],
        ],
        0.008,
        DARK,
        { shine: 1, edge: 0.0015 },
      ),
      2,
    ),
    part(drum, 3),
    ...mouths.map((g) => part(g, 3)),
  ]);
};
/** A rifle that is loaded by the bow under its grip, with the rounds one behind the other in a tube under the barrel. */
const lever = (): THREE.BufferGeometry =>
  all([
    ...[
      plate(
        [
          [0.014, 0.056],
          [-0.03, 0.043],
          [-0.09, 0.022],
          [-0.18, 0.01],
          [-0.318, 0.002],
          [-0.326, -0.04],
          [-0.322, -0.118],
          [-0.3, -0.12],
          [-0.18, -0.072],
          [-0.08, -0.034],
          [-0.025, -0.012],
          [0.016, -0.003],
        ],
        0.034,
        WALNUT,
        { edge: 0.011, round: true },
      ),
      plate(
        [
          [0.17, 0.026],
          [0.41, 0.03],
          [0.412, 0.056],
          [0.17, 0.062],
        ],
        0.036,
        WALNUT,
        { edge: 0.01 },
      ),
    ].map((g) => part(g)),
    ...[
      plate(
        [
          [-0.333, 0.002],
          [-0.32, 0.004],
          [-0.314, -0.12],
          [-0.326, -0.121],
        ],
        0.035,
        DARK,
        { shine: 1 },
      ),
      plate(
        [
          [0, 0.018],
          [0.175, 0.02],
          [0.175, 0.074],
          [0.06, 0.081],
          [0.012, 0.074],
          [0, 0.056],
        ],
        0.03,
        DULL,
        { shine: 1, edge: 0.003 },
      ),
      plate(
        [
          [0.07, 0.034],
          [0.118, 0.034],
          [0.124, 0.043],
          [0.118, 0.052],
          [0.07, 0.052],
          [0.064, 0.043],
        ],
        0.0022,
        BRIGHT,
        { shine: 1, edge: 0.0006 },
      ).translate(-0.0152, 0, 0),
      plate(
        [
          [0.055, 0.076],
          [0.15, 0.074],
          [0.15, 0.08],
          [0.055, 0.084],
        ],
        0.014,
        BRIGHT,
        { shine: 1 },
      ),
      tube(0.0098, 0.17, 0.7, 0.062, DULL, 0.0045),
      tube(0.0085, 0.4, 0.655, 0.0415),
      ...[0.408, 0.63].map((z) =>
        plate(
          [
            [z - 0.007, 0.03],
            [z + 0.007, 0.03],
            [z + 0.007, 0.074],
            [z - 0.007, 0.074],
          ],
          0.024,
          DARK,
          { shine: 1 },
        ),
      ),
      plate(
        [
          [0.67, 0.069],
          [0.688, 0.069],
          [0.684, 0.0865],
          [0.678, 0.0865],
        ],
        0.003,
        BRIGHT,
        { shine: 1, edge: 0.0007 },
      ),
      ...[-1, 1].map((s) =>
        plate(
          [
            [0.205, 0.068],
            [0.222, 0.068],
            [0.219, 0.084],
            [0.214, 0.084],
          ],
          0.004,
          DARK,
          { shine: 1, edge: 0.0008 },
        ).translate(s * 0.0055, 0, 0),
      ),
      plate(
        [
          [0.012, 0.07],
          [0.024, 0.07],
          [0.018, 0.086],
          [0.004, 0.096],
          [-0.002, 0.094],
          [0.008, 0.083],
        ],
        0.009,
        DARK,
        { shine: 1, edge: 0.0015 },
      ),
      trigger(0.05, 0.02),
    ].map((g) => part(g)),
    part(
      bow(
        [
          [0.098, 0.019],
          [0.082, 0.004],
          [0.062, -0.012],
          [0.04, -0.012],
          [0.026, 0],
          [0.014, -0.022],
          [-0.004, -0.038],
          [-0.04, -0.05],
          [-0.07, -0.056],
          [-0.082, -0.048],
          [-0.07, -0.036],
          [-0.036, -0.026],
          [0, -0.012],
          [0.028, 0.012],
        ],
        0.0032,
      ),
      2,
    ),
  ]);
/** A forked branch, two bands of rubber and a leather pouch with a stone in it. The pouch and its ends of the bands are the part that goes ahead. */
const sling = (): THREE.BufferGeometry => {
  const BARK = 0x7a5534,
    HIDE = 0x4a2f20,
    RUBBER = 0x23211f,
    wood = (line: [number, number, number][], thick: number): THREE.BufferGeometry =>
      toned(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))),
          line.length * 5,
          thick,
          9,
        ),
        BARK,
      ),
    ball = (x: number, y: number, z: number, r: number, tone: number): THREE.BufferGeometry =>
      toned(new THREE.SphereGeometry(r, 10, 7).translate(x, y, z), tone);
  const POUCH = -0.115,
    band = (s: number): THREE.BufferGeometry => {
      const g = toned(
          new THREE.TubeGeometry(
            new THREE.LineCurve3(
              new THREE.Vector3(s * 0.046, 0.122, -0.004),
              new THREE.Vector3(s * 0.013, 0.111, POUCH),
            ),
            1,
            0.0026,
            6,
          ),
          RUBBER,
        ),
        at = g.getAttribute("position"),
        uv = g.getAttribute("uv");
      for (let k = 0; k < at.count; k += 1) uv.setXY(k, 0, at.getZ(k) < POUCH / 2 ? 1 : 0);
      return g;
    };
  return all([
    ...[
      wood(
        [
          [0, -0.062, -0.02],
          [0, -0.02, -0.007],
          [0, 0.028, 0.003],
          [0, 0.052, 0.004],
        ],
        0.0142,
      ),
      ball(0, -0.062, -0.02, 0.0142, BARK),
      ball(0, 0.05, 0.004, 0.0148, BARK),
    ].map((g) => part(g)),
    ...[-1, 1].flatMap((s) =>
      [
        wood(
          [
            [0, 0.046, 0.004],
            [s * 0.024, 0.066, 0.004],
            [s * 0.043, 0.094, 0.002],
            [s * 0.046, 0.128, 0],
          ],
          0.0094,
        ),
        ball(s * 0.046, 0.129, 0, 0.0096, BARK),
        turned(
          [
            [0.0098, 0.115],
            [0.0114, 0.117],
            [0.0114, 0.126],
            [0.0098, 0.128],
          ],
          RUBBER,
          12,
        ).translate(s * 0.046, 0, 0),
      ].map((g) => part(g)),
    ),
    ...[-0.03, -0.014, 0.002].map((y) =>
      part(
        turned(
          [
            [0.0145, -0.008],
            [0.0156, -0.006],
            [0.0156, 0.006],
            [0.0145, 0.008],
          ],
          HIDE,
          14,
        )
          .rotateX(0.25)
          .translate(0, y, -0.0105 + (y + 0.03) * 0.28),
      ),
    ),
    band(1),
    band(-1),
    part(toned(new THREE.SphereGeometry(1, 12, 8).scale(0.0165, 0.0115, 0.0055).translate(0, 0.111, POUCH), HIDE), 1),
    part(ball(0, 0.111, POUCH + 0.005, 0.0072, 0x8b8f8c), 1),
  ]);
};
/** It blows seeds out of a brass horn: a tin of them on top, a wooden sleeve under it that pumps the air. */
const seeder = (): THREE.BufferGeometry => {
  const BRASS = 0xa98443,
    TIN = 0x7f9a86,
    SEED = 0x6b4a2a,
    horn = (line: [r: number, z: number][], tone: number, metal = 1): THREE.BufferGeometry =>
      turned(line, tone, 24, metal)
        .rotateX(Math.PI / 2)
        .translate(0, 0.07, 0);
  return all([
    ...[
      plate(
        [
          [0.014, 0.056],
          [-0.03, 0.043],
          [-0.09, 0.022],
          [-0.18, 0.01],
          [-0.318, 0.002],
          [-0.326, -0.04],
          [-0.322, -0.118],
          [-0.3, -0.12],
          [-0.18, -0.072],
          [-0.08, -0.034],
          [-0.025, -0.012],
          [0.016, -0.003],
        ],
        0.034,
        WALNUT,
        { edge: 0.011, round: true },
      ),
      plate(
        [
          [0, 0.018],
          [0.18, 0.02],
          [0.18, 0.062],
          [0.012, 0.074],
          [0, 0.056],
        ],
        0.034,
        WALNUT,
        { edge: 0.005 },
      ),
      trigger(0.05, 0.02),
      bow(
        [
          [0.1, 0.019],
          [0.092, -0.008],
          [0.06, -0.016],
          [0.03, -0.01],
          [0.018, 0.012],
        ],
        0.0026,
        BRASS,
      ),
    ].map((g) => part(g)),
    part(
      horn(
        [
          [0.0165, 0.12],
          [0.0165, 0.44],
          [0.0195, 0.5],
          [0.028, 0.56],
          [0.043, 0.612],
          [0.0475, 0.62],
          [0.0455, 0.624],
          [0.04, 0.612],
          [0.024, 0.55],
          [0.014, 0.49],
          [0, 0.48],
        ],
        BRASS,
      ),
    ),
    ...[0.14, 0.43].map((z) =>
      part(
        horn(
          [
            [0.0165, z - 0.006],
            [0.0192, z - 0.004],
            [0.0192, z + 0.004],
            [0.0165, z + 0.006],
          ],
          BRASS,
        ),
      ),
    ),
    part(
      horn(
        [
          [0.0168, 0.2],
          [0.034, 0.204],
          [0.038, 0.24],
          [0.0355, 0.3],
          [0.038, 0.36],
          [0.034, 0.396],
          [0.0168, 0.4],
        ],
        WALNUT,
        0,
      ),
      1,
    ),
    ...[
      turned(
        [
          [0, 0.078],
          [0.014, 0.08],
          [0.031, 0.098],
          [0.033, 0.104],
          [0.033, 0.14],
          [0.0345, 0.142],
          [0.0345, 0.146],
          [0.031, 0.146],
          [0.031, 0.139],
        ],
        TIN,
        22,
        0.6,
      ),
      turned(
        [
          [0.031, 0.139],
          [0.02, 0.143],
          [0, 0.1445],
        ],
        SEED,
        22,
      ),
    ].map((g) => part(g.translate(0, -0.013, 0.085))),
  ]);
};
const POLY = 0x23272b,
  SLATE = 0x3a4046,
  UNLIT = 0x040506,
  line = (at: [number, number][], thick: number): THREE.BufferGeometry =>
    plate(at, thick, UNLIT, { shine: EDGE, edge: 0.0004 });
/** A plain pistol with a line of light along its slide and its rail. */
const edge = (): THREE.BufferGeometry =>
  all([
    ...[
      plate(
        [
          [0.024, 0.037],
          [0.017, 0],
          [0.005, -0.062],
          [-0.034, -0.058],
          [-0.029, -0.045],
          [-0.028, 0.018],
          [-0.038, 0.037],
        ],
        0.027,
        POLY,
        { edge: 0.005 },
      ),
      plate(
        [
          [-0.036, 0.034],
          [0.158, 0.034],
          [0.166, 0.042],
          [0.166, 0.051],
          [-0.032, 0.051],
        ],
        0.024,
        POLY,
        { edge: 0.002 },
      ),
      bow(
        [
          [0.076, 0.035],
          [0.073, 0.012],
          [0.05, 0.003],
          [0.024, 0.012],
        ],
        0.003,
        POLY,
      ),
      trigger(0.045, 0.034),
      tube(0.0064, 0.14, 0.175, 0.066, DULL, 0.0045),
      line(
        [
          [0.092, 0.039],
          [0.156, 0.039],
          [0.158, 0.0418],
          [0.092, 0.0418],
        ],
        0.0252,
      ),
      line(
        [
          [0.0162, -0.002],
          [0.0184, -0.002],
          [0.0069, -0.058],
          [0.0047, -0.058],
        ],
        0.012,
      ),
    ].map((g) => part(g)),
    ...[
      plate(
        [
          [-0.043, 0.0515],
          [0.166, 0.0515],
          [0.171, 0.058],
          [0.166, 0.0845],
          [-0.034, 0.0845],
          [-0.046, 0.07],
        ],
        0.0258,
        SLATE,
        { shine: 0.8, edge: 0.0025 },
      ),
      ...[-0.034, -0.027, -0.02].map((z) =>
        plate(
          [
            [z, 0.056],
            [z + 0.003, 0.056],
            [z + 0.006, 0.08],
            [z + 0.003, 0.08],
          ],
          0.0262,
          DARK,
          { shine: 0.8, edge: 0.0004 },
        ),
      ),
      line(
        [
          [-0.008, 0.064],
          [0.15, 0.064],
          [0.152, 0.0672],
          [-0.008, 0.0672],
        ],
        0.027,
      ),
      ...[-1, 1].flatMap((s) => [
        line(
          [
            [-0.044, 0.054],
            [-0.0456, 0.054],
            [-0.0478, 0.0694],
            [-0.0462, 0.0694],
          ],
          0.0026,
        ).translate(s * 0.0076, 0, 0),
        line(
          [
            [-0.0462, 0.0706],
            [-0.0478, 0.0706],
            [-0.0364, 0.0844],
            [-0.0348, 0.0844],
          ],
          0.0026,
        ).translate(s * 0.0076, 0, 0),
        line(
          [
            [-0.02, 0.0842],
            [0.15, 0.0842],
            [0.15, 0.0854],
            [-0.02, 0.0854],
          ],
          0.0024,
        ).translate(s * 0.0094, 0, 0),
        toned(new THREE.SphereGeometry(0.0011, 8, 6).translate(s * 0.0052, 0.0893, -0.0312), UNLIT, EDGE),
      ]),
      toned(new THREE.SphereGeometry(0.0011, 8, 6).translate(0, 0.0893, 0.1537), UNLIT, EDGE),
      plate(
        [
          [0.152, 0.083],
          [0.161, 0.083],
          [0.159, 0.0918],
          [0.155, 0.0918],
        ],
        0.003,
        DARK,
        { shine: 1, edge: 0.0006 },
      ),
      ...[-1, 1].map((s) =>
        plate(
          [
            [-0.032, 0.083],
            [-0.022, 0.083],
            [-0.024, 0.0918],
            [-0.03, 0.0918],
          ],
          0.0042,
          DARK,
          { shine: 1, edge: 0.0008 },
        ).translate(s * 0.0052, 0, 0),
      ),
    ].map((g) => part(g, 1)),
  ]);
/** The same for the submachine gun: stock, grip and magazine in one flat body, and an open frame to look through. */
const pulse = (): THREE.BufferGeometry =>
  all(
    [
      plate(
        [
          [-0.3, 0.092],
          [-0.06, 0.1],
          [0.2, 0.1],
          [0.27, 0.088],
          [0.296, 0.064],
          [0.296, 0.044],
          [0.17, 0.031],
          [-0.12, 0.031],
          [-0.2, -0.012],
          [-0.3, -0.034],
        ],
        0.036,
        SLATE,
        { shine: 0.5, edge: 0.004 },
      ),
      plate(
        [
          [-0.307, 0.09],
          [-0.296, 0.092],
          [-0.296, -0.034],
          [-0.307, -0.032],
        ],
        0.037,
        POLY,
        { edge: 0.002 },
      ),
      plate(
        [
          [0.022, 0.034],
          [0.014, 0],
          [0.002, -0.058],
          [-0.036, -0.054],
          [-0.029, 0],
          [-0.03, 0.034],
        ],
        0.028,
        POLY,
        { edge: 0.005 },
      ),
      plate(
        [
          [0.2, 0.036],
          [0.298, 0.05],
          [0.296, 0.014],
          [0.214, 0.006],
        ],
        0.034,
        POLY,
        { edge: 0.006 },
      ),
      plate(
        [
          [0.086, 0.034],
          [0.122, 0.034],
          [0.128, -0.03],
          [0.142, -0.098],
          [0.106, -0.104],
          [0.092, -0.034],
        ],
        0.022,
        DARK,
        { shine: 0.6, edge: 0.002 },
      ),
      bow(
        [
          [0.082, 0.032],
          [0.078, 0.004],
          [0.05, -0.006],
          [0.018, 0.006],
        ],
        0.003,
        POLY,
      ),
      trigger(0.045, 0.032),
      tube(0.0105, 0.28, 0.365, 0.07, DULL, 0.006),
      ...[0.312, 0.326, 0.34].map((z) => tube(0.0124, z, z + 0.006, 0.07, DARK)),
      plate(
        [
          [-0.08, 0.098],
          [0.21, 0.098],
          [0.21, 0.106],
          [-0.08, 0.106],
        ],
        0.016,
        DARK,
        { shine: 0.8, edge: 0.001 },
      ),
      ...[-1, 1].map((s) =>
        plate(
          [
            [0.02, 0.104],
            [0.056, 0.104],
            [0.05, 0.15],
            [0.026, 0.15],
          ],
          0.003,
          DARK,
          { shine: 0.8, edge: 0.0006 },
        ).translate(s * 0.0185, 0, 0),
      ),
      plate(
        [
          [0.026, 0.148],
          [0.05, 0.148],
          [0.05, 0.152],
          [0.026, 0.152],
        ],
        0.04,
        DARK,
        { shine: 0.8, edge: 0.0006 },
      ),
      toned(new THREE.SphereGeometry(0.0011, 8, 6).translate(0, 0.13, 0.038), UNLIT, EDGE),
      line(
        [
          [-0.284, 0.0705],
          [0.196, 0.0705],
          [0.198, 0.074],
          [-0.284, 0.074],
        ],
        0.0374,
      ),
      line(
        [
          [0.204, 0.07],
          [0.272, 0.052],
          [0.273, 0.0555],
          [0.205, 0.0735],
        ],
        0.0374,
      ),
      ...[-1, 1].flatMap((s) => [
        line(
          [
            [-0.28, 0.0924],
            [-0.06, 0.0997],
            [0.195, 0.0997],
            [0.195, 0.1009],
            [-0.06, 0.1009],
            [-0.28, 0.0936],
          ],
          0.0028,
        ).translate(s * 0.0114, 0, 0),
        line(
          [
            [0.0188, 0.108],
            [0.0201, 0.108],
            [0.0252, 0.1465],
            [0.0239, 0.1465],
          ],
          0.0022,
        ).translate(s * 0.0185, 0, 0),
      ]),
      line(
        [
          [0.1035, 0.024],
          [0.1062, 0.024],
          [0.1125, -0.032],
          [0.124, -0.09],
          [0.1213, -0.0905],
          [0.1098, -0.0325],
        ],
        0.0232,
      ),
    ].map((g) => part(g)),
  );
/** His own finger is all of it: there is nothing else to draw. */
const fingergun = (): THREE.BufferGeometry => toned(new THREE.PlaneGeometry(1e-5, 1e-5), DARK);
export const made: Partial<Record<GunId, () => THREE.BufferGeometry>> = {
  revolver,
  lever,
  sling,
  seeder,
  edge,
  pulse,
  fingergun,
};
/** Wood and steel of a made gun, told apart by `uv.x`. */
export const metal = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
