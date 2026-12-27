import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import raw from "./guards.json" with { type: "json" };

type Id = keyof typeof raw.cars;
type Point = readonly [z: number, h: number];
/** The liveries in the order of their rows in the sheet. A car wears one when it has exactly its paint, so the livery stays with the car when he takes it. */
const LIVERIES = (Object.keys(raw.cars) as Id[]).map((id) => ({ id, paint: raw.cars[id].paint }));
/** The sheet in dots: a row for each livery with its left and its right side, and below them a rear and a front for each. `ahead` and `top` say which spot of the car lies in the corner of a side. */
const WIDE = 2048,
  HIGH = 1536,
  ROW = 384,
  HALF = 1024,
  SIDE = 192,
  END = 160,
  ACROSS = 340,
  ENDS = ROW * 3,
  AHEAD = 2.66,
  TOP = 1.95,
  FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1),
  uCoats: { value: THREE.Texture } = { value: blank };
blank.needsUpdate = true;
let drawn = false;
export const LEAF: readonly Point[] = [
  [0, 2],
  [2, 5],
  [4, 5],
  [2.37, 9.9],
  [5.79, 6],
  [6.79, 7.73],
  [10.39, 7.96],
  [8.79, 11.19],
  [9.79, 13],
  [4, 16],
  [5, 18],
  [1, 17.25],
  [1, 21],
  [0, 21],
];
/** Draws in metres of the car, z to the front and h above the ground; words read from left to right on both sides. */
const pen = (c: CanvasRenderingContext2D, x: (z: number) => number, y: (h: number) => number, dots: number) => {
  const shape = (colour: string, points: readonly Point[]): void => {
    c.fillStyle = colour;
    c.beginPath();
    points.forEach(([z, h], k) => {
      if (k) c.lineTo(x(z), y(h));
      else c.moveTo(x(z), y(h));
    });
    c.closePath();
    c.fill();
  };
  return {
    shape,
    /** `tall` is the height of a capital letter, `rise` how much the line climbs in a metre to the back. */
    word: (
      text: string,
      z: number,
      h: number,
      tall: number,
      colour: string,
      { style = "700", most, rise = 0 }: { style?: string; most?: number; rise?: number } = {},
    ): void => {
      c.save();
      c.translate(x(z), y(h));
      c.rotate(rise * Math.sign(x(z) - x(z - 1)));
      Object.assign(c, {
        font: `${style} ${(tall / 0.715) * dots}px ${FACE}`,
        fillStyle: colour,
        textAlign: "center",
        textBaseline: "alphabetic",
      });
      c.fillText(text, 0, (tall / 2) * dots, most && most * dots);
      c.restore();
    },
    leaf: (z: number, h: number, tall: number, colour: string, edge?: string): void => {
      const s = (tall / 19) * dots,
        half = LEAF.map(([a, b]) => [a * s, (b - 11.5) * s] as const),
        round = [...half, ...[...half].reverse().map(([a, b]) => [-a, b] as const)],
        path = new Path2D();
      round.forEach(([a, b], k) => {
        if (k) path.lineTo(x(z) + a, y(h) + b);
        else path.moveTo(x(z) + a, y(h) + b);
      });
      path.closePath();
      if (edge) {
        Object.assign(c, { strokeStyle: edge, lineWidth: 0.05 * dots, lineJoin: "round" });
        c.stroke(path);
      }
      c.fillStyle = colour;
      c.fill(path);
    },
  };
};
type Pen = ReturnType<typeof pen>;
const plate = (p: Pen, h: number, text: string): void => {
  p.shape("#f1f2ef", [
    [-0.24, h - 0.13],
    [0.24, h - 0.13],
    [0.24, h + 0.13],
    [-0.24, h + 0.13],
  ]);
  p.word(text, 0, h, 0.085, "#1d3f8f", { most: 0.4 });
};
/** Of a photo of the side: 173 dots to the metre, the front wheel at 220 and the ground at 520; squeezed onto the painted part of our body. */
const seen = ([a, b]: Point): Point => [1.5 - (a - 220) / 173, 0.47 + ((520 - b) / 173 - 0.347) * 0.891];
const RED = "#c1272d",
  GOLD = "#b7a13d";
const ART: Record<Id, { side: (p: Pen) => void; rear?: (p: Pen) => void; plate: string }> = {
  pps: {
    plate: "CKNT 418",
    side: (p) => {
      p.shape("#1c2a6e", [
        [0.885, 0.3],
        [0.885, 1.3],
        [-0.3, 1.36],
        [-1.19, 1.36],
        [-1.3, 0.95],
        [-1.3, 0.3],
      ]);
      const strands: Point[][] = [
        [
          [385, 461],
          [470, 444],
          [540, 422],
          [610, 390],
          [690, 343],
          [750, 308],
          [764, 308],
          [700, 352],
          [650, 384],
          [615, 405],
          [590, 428],
          [560, 461],
        ],
        [
          [577, 461],
          [610, 428],
          [650, 402],
          [705, 356],
          [766, 312],
          [766, 319],
          [715, 366],
          [674, 402],
          [648, 427],
          [628, 461],
        ],
        [
          [742, 372],
          [800, 352],
          [872, 318],
          [872, 322],
          [820, 351],
          [790, 368],
          [755, 378],
        ],
        [
          [790, 386],
          [815, 350],
          [830, 320],
          [834, 320],
          [828, 348],
          [814, 380],
          [801, 406],
        ],
        [
          [800, 393],
          [840, 375],
          [880, 365],
          [880, 368],
          [842, 385],
          [805, 406],
        ],
      ];
      for (const s of strands) p.shape(GOLD, s.map(seen));
      p.leaf(0.45, 0.92, 0.34, GOLD);
      p.word("PPS-SPP", -0.2, 0.95, 0.15, GOLD, { most: 0.88 });
      p.word("PARLIAMENTARY PROTECTIVE SERVICE", -0.2, 0.835, 0.034, GOLD, { style: "500", most: 0.88 });
      p.word("SERVICE DE PROTECTION PARLEMENTAIRE", -0.2, 0.775, 0.034, GOLD, { style: "500", most: 0.88 });
      p.leaf(-1.78, 1.42, 0.15, GOLD);
      p.word("1204", 1.06, 1.12, 0.055, GOLD);
    },
  },
  rcmp: {
    plate: "BTRV 263",
    side: (p) => {
      const top = (z: number): number => 1.1 + (1.97 - z) * 0.056,
        thin = 0.17,
        low = -0.12,
        end = 0.93,
        slant = 0.75;
      for (const [colour, a, b, from, to] of [
        ["#b3282d", 0, 0.022, 0, 0.034],
        ["#e0a92e", 0.022, 0.052, 0.034, 0.08],
        ["#26459c", 0.064, 0.124, 0.096, 0.21],
      ] as const)
        p.shape(colour, [
          [2.05, top(2.05) - a],
          [thin, top(thin) - a],
          [low, end - from],
          [-0.8 - from * slant, end - from],
          [-0.8 - to * slant, end - to],
          [low - 0.05, end - to],
          [thin - 0.05, top(thin) - b],
          [2.05, top(2.05) - b],
        ]);
      p.shape("#f3f5f7", [
        [1.63, top(1.63) - 0.055],
        [1.08, top(1.08) - 0.055],
        [1.08, top(1.08) - 0.132],
        [1.63, top(1.63) - 0.132],
      ]);
      p.word("POLICE", 1.355, top(1.355) - 0.094, 0.062, "#26459c", { style: "800", rise: 0.056 });
      p.leaf(0.33, 0.95, 0.36, RED, "#f3f5f7");
      p.word("RCMP", 0.62, 0.68, 0.075, "#1f2f66", { most: 0.27 });
      p.word("GRC", 0.06, 0.66, 0.075, "#1f2f66");
      p.word("9-1-1", -1.78, 1.15, 0.075, "#26459c");
    },
    rear: (p) => {
      p.word("POLICE", 0, 1.21, 0.062, "#26459c", { style: "800" });
      for (const s of [1, -1])
        for (const [colour, h, tall] of [
          ["#b3282d", 1.24, 0.012],
          ["#e0a92e", 1.226, 0.016],
          ["#26459c", 1.205, 0.03],
        ] as const)
          p.shape(colour, [
            [s * 0.2, h],
            [s * 0.45, h],
            [s * 0.45, h - tall],
            [s * 0.2, h - tall],
          ]);
      for (let k = 0; k < 10; k += 1) {
        const z = -0.8 + k * 0.165;
        p.shape(k % 2 ? "#5aa0d8" : "#26459c", [
          [z, 0.665],
          [z + 0.09, 0.665],
          [z + 0.13, 0.72],
          [z + 0.04, 0.72],
        ]);
      }
    },
  },
  ops: {
    plate: "CLWK 590",
    side: (p) => {
      p.shape("#f1f3f4", [
        [0.885, 0.3],
        [0.885, 1.27],
        [-0.3, 1.31],
        [-1.19, 1.36],
        [-1.27, 0.99],
        [-1.27, 0.3],
      ]);
      p.leaf(0.63, 0.88, 0.3, RED);
      p.word("POLICE", -0.29, 0.86, 0.3, "#0e1012", { style: "italic 800", most: 1.36 });
      p.word("5120", 1.03, 1.13, 0.055, "#f1f3f4");
      p.word("911", -1.8, 1.16, 0.08, "#f1f3f4", { style: "italic 700" });
      p.leaf(-1.62, 1.2, 0.09, RED);
    },
  },
};
/** Draws the sheet once, when the first car with one of these paints comes near. */
export const dressed = (coat: string): void => {
  if (drawn || !LIVERIES.some(({ paint }) => paint === coat)) return;
  drawn = true;
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDE, height: HIGH }),
    c = canvas.getContext("2d");
  if (!c) return;
  const inside = (x: number, y: number, wide: number, high: number, draw: () => void): void => {
    c.save();
    c.beginPath();
    c.rect(x, y, wide, high);
    c.clip();
    draw();
    c.restore();
  };
  LIVERIES.forEach(({ id, paint }, row) => {
    const art = ART[id],
      y = (h: number): number => row * ROW + (TOP - h) * SIDE;
    c.fillStyle = paint;
    c.fillRect(0, row * ROW, WIDE, ROW);
    c.fillRect(row * 2 * ACROSS, ENDS, ACROSS * 2, HIGH - ENDS);
    inside(0, row * ROW, HALF, ROW, () => {
      art.side(pen(c, (z) => (AHEAD - z) * SIDE, y, SIDE));
    });
    inside(HALF, row * ROW, HALF, ROW, () => {
      art.side(pen(c, (z) => HALF + (AHEAD + z) * SIDE, y, SIDE));
    });
    for (const [k, high] of [
      [0, 0.968],
      [1, 0.515],
    ] as const)
      inside((row * 2 + k) * ACROSS, ENDS, ACROSS, HIGH - ENDS, () => {
        const p = pen(
          c,
          (z) => (row * 2 + k + 0.5) * ACROSS + z * END,
          (h) => ENDS + (TOP - h) * END,
          END,
        );
        if (!k) art.rear?.(p);
        plate(p, high, art.plate);
      });
  });
  const map = oneDrawing(new THREE.CanvasTexture(canvas));
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  uCoats.value = map;
};
/** For the shader of all cars. `packed` is how it is told a paint. */
export const coated = (packed: (c: THREE.Color) => number) => ({
  uniforms: { uCoats },
  vertexHead: "flat varying float vCoat; varying vec3 vSpot; varying vec3 vFlank; varying float vTone;",
  /** Needs `mine`, `placed` and `upward`. */
  vertex: `vCoat = ${LIVERIES.map(({ paint }, k) => `mine.x == ${packed(new THREE.Color(paint))}.0 ? ${k + 1}.0 : `).join("")}0.0; vSpot = placed; vFlank = upward; vTone = color.r;`,
  fragmentHead: `uniform sampler2D uCoats; flat varying float vCoat; varying vec3 vSpot; varying vec3 vFlank; varying float vTone;
vec3 coatOf(vec3 plain, vec3 gx, vec3 gy) {
  vec3 n = normalize(vFlank); float row = vCoat - 1.0; vec2 at, ax, ay; const vec2 SHEET = vec2(${WIDE}.0, ${HIGH}.0);
  if (abs(vSpot.x) > 1.04) return plain;
  if (abs(n.z) > 0.75) { float ahead = step(0.0, n.z), way = ahead * 2.0 - 1.0; at = vec2((row * 2.0 + ahead + 0.5) * ${ACROSS}.0 + way * vSpot.x * ${END}.0, ${ENDS}.0 + (${TOP} - vSpot.y) * ${END}.0); ax = vec2(way * gx.x, -gx.y) * ${END}.0; ay = vec2(way * gy.x, -gy.y) * ${END}.0; }
  else if (abs(n.x) > 0.3) { float left = step(0.0, vSpot.x), way = 1.0 - left * 2.0; at = vec2((1.0 - left) * ${HALF}.0 + (${AHEAD} + way * vSpot.z) * ${SIDE}.0, row * ${ROW}.0 + (${TOP} - vSpot.y) * ${SIDE}.0); ax = vec2(way * gx.z, -gx.y) * ${SIDE}.0; ay = vec2(way * gy.z, -gy.y) * ${SIDE}.0; }
  else return plain;
  vec2 turn = vec2(1.0, -1.0) / SHEET;
  return textureGrad(uCoats, vec2(0.0, 1.0) + at * turn, ax * turn, ay * turn).rgb * vTone;
}`,
  fragment:
    "vec3 alongX = dFdx(vSpot), alongY = dFdy(vSpot); if (vCoat > 0.5 && abs(kind - 0.5) < 0.1) diffuseColor.rgb = coatOf(diffuseColor.rgb, alongX, alongY);",
});
