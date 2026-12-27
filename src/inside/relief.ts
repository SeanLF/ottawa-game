import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import { atOnce } from "./bites.ts";

type Pen = CanvasRenderingContext2D;
type Painting = Generator<"more", void>;
/** So many strokes are painted in one bite. */
const STROKES = 500;
export type Drawn =
  | "stone"
  | "marble"
  | "carpet"
  | "pile"
  | "wood"
  | "vault"
  | "rubble"
  | "copper"
  | "ashlar"
  | "books"
  | "slabs"
  | "parquet"
  | "stripes"
  | "bricks";
const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How deep the plaster of a coffered vault lies at a place of its pattern, both from 0 to 1: eight-sided coffers with a flower in each, and a small square panel between four of them. */
const coffer = (u: number, v: number): number => {
  const wrap = (a: number): number => a - Math.round(a),
    near = [
      [0.5, 0.5],
      [0, 0],
    ]
      .map(([a, b]) => [wrap(u - a), wrap(v - b)])
      .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0],
    [x, y] = near,
    sides = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * Math.SQRT1_2),
    far = Math.hypot(x, y),
    turn = Math.atan2(y, x);
  const [p, q] = [
      [0.5, 0],
      [0, 0.5],
    ]
      .map(([a, b]) => [Math.abs(wrap(u - a)), Math.abs(wrap(v - b))])
      .sort((a, b) => a[0] + a[1] - b[0] - b[1])[0],
    panel = p + q;
  if (sides < 0.27) {
    const leaf = 0.5 + 0.5 * Math.cos(turn * 8),
      reach = 0.13 + 0.06 * leaf,
      petal = far < reach ? (1 - (far / reach) ** 3) * (0.55 + 0.45 * leaf) * (0.8 + 0.2 * Math.cos(far * 90)) : 0,
      heart = far < 0.045 ? 0.35 * (1 - (far / 0.045) ** 2) : 0;
    return -1 + 0.35 * smooth(0.225, 0.23, sides) + 0.4 * smooth(0.25, 0.262, sides) + 0.85 * petal + heart;
  }
  return panel < 0.085 ? -0.3 + 0.12 * smooth(0.05, 0.055, panel) : 0;
};
const SIZE = 384,
  LIGHT = [0.42, 0.55, 0.72];
/** The coffers with their own light and shade painted in: it falls from the cornice up into them, and no lamp has to do it. */
const plaster = function* (g: Pen): Painting {
  const image = g.createImageData(SIZE, SIZE),
    deep = new Float32Array(SIZE * SIZE),
    at = (x: number, y: number): number => deep[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) deep[y * SIZE + x] = coffer(x / SIZE, y / SIZE);
    if (y % 16 === 15) yield "more";
  }
  for (let y = 0; y < SIZE; y += 1) {
    if (y % 16 === 15) yield "more";
    for (let x = 0; x < SIZE; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3.2,
        dy = (at(x, y + 1) - at(x, y - 1)) * 3.2,
        l = Math.hypot(dx, dy, 1),
        lit = Math.max(0, (-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) / l),
        round = (at(x + 7, y) + at(x - 7, y) + at(x, y + 7) + at(x, y - 7)) / 4 - at(x, y),
        shade = Math.max(
          0.3,
          Math.min(1.05, (0.42 + 0.78 * lit) * (1 - 0.42 * Math.max(0, round)) * (1 + 0.13 * at(x, y))),
        ),
        k = (y * SIZE + x) * 4;
      image.data.set([255 * Math.min(1, shade), 253 * Math.min(1, shade), 248 * Math.min(1, shade), 255], k);
    }
  }
  g.putImageData(image, 0, 0);
};
const fill = (g: Pen, c: string, x = 0, y = 0, w = 9999, h = 9999): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
/** Blocks of travertine with its small dark pits in rows. */
const stone = function* (g: Pen): Painting {
  const chance = lots(31),
    rows = 4,
    high = 1024 / rows;
  fill(g, "#fff");
  for (let j = 0; j < rows; j += 1)
    for (let k = -1; k < 2; k += 1) {
      const x = k * 512 + (j % 2) * 256,
        v = 247 + chance() * 8;
      fill(g, `rgb(${v},${v - 2},${v - 5})`, x, j * high, 512, high);
    }
  for (let k = 0; k < 900; k += 1) {
    const v = 150 + chance() * 60;
    fill(
      g,
      `rgba(${v},${v - 14},${v - 34},${0.1 + chance() * 0.16})`,
      chance() * 1024,
      chance() * 1024,
      20 + chance() * 130,
      1 + chance() * 2.5,
    );
  }
  for (let k = 0; k < 1500; k += 1) {
    fill(
      g,
      `rgba(96,78,56,${0.2 + chance() * 0.35})`,
      chance() * 1024,
      chance() * 1024,
      2 + chance() * 11,
      1 + chance() * 1.6,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
  for (let j = 0; j < rows; j += 1) {
    fill(g, "rgba(110,94,72,0.5)", 0, j * high, 1024, 2);
    for (let k = 0; k < 2; k += 1) fill(g, "rgba(110,94,72,0.42)", k * 512 + (j % 2) * 256, j * high, 2, high);
  }
};
/** Large squares of pale marble in rows of a darker one, with a small square at each crossing. */
const marble = function* (g: Pen): Painting {
  const chance = lots(57),
    band = 120;
  fill(g, "#a98f7c");
  for (let i = 0; i < 2; i += 1)
    for (let j = 0; j < 2; j += 1)
      for (let a = 0; a < 2; a += 1)
        for (let b = 0; b < 2; b += 1) {
          const w = (512 - band) / 2,
            v = 226 + chance() * 26;
          fill(
            g,
            `rgb(${v},${v - 7},${v - 16})`,
            i * 512 + band / 2 + a * w + 1,
            j * 512 + band / 2 + b * w + 1,
            w - 2,
            w - 2,
          );
        }
  for (let i = 0; i <= 2; i += 1)
    for (let j = 0; j <= 2; j += 1) fill(g, "#5f5148", i * 512 - 34, j * 512 - 34, 68, 68);
  g.lineCap = "round";
  for (let k = 0; k < 190; k += 1) {
    const x = chance() * 1024,
      y = chance() * 1024,
      light = chance() < 0.5;
    g.strokeStyle = light ? `rgba(255,250,240,${0.08 + chance() * 0.14})` : `rgba(120,96,84,${0.05 + chance() * 0.1})`;
    g.lineWidth = 1 + chance() * 5;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(
      x + chance() * 160 - 60,
      y + chance() * 160 - 60,
      x + chance() * 260 - 90,
      y + chance() * 260 - 90,
      x + chance() * 330 - 120,
      y + chance() * 330 - 120,
    );
    g.stroke();
  }
};
/** A plain maple leaf, from its stalk round and back, about one unit high. */
const LEAF = [
  [0.03, 0.5],
  [0.03, 0.2],
  [0.3, 0.25],
  [0.27, 0.14],
  [0.5, -0.06],
  [0.42, -0.1],
  [0.46, -0.28],
  [0.31, -0.24],
  [0.27, -0.31],
  [0.13, -0.16],
  [0.18, -0.42],
  [0.1, -0.37],
  [0, -0.55],
];
const leaf = (g: Pen, x: number, y: number, size: number, turn: number): void => {
  const c = Math.cos(turn) * size,
    s = Math.sin(turn) * size;
  g.beginPath();
  for (const [a, b] of [...LEAF, ...[...LEAF].reverse().map(([p, q]) => [-p, q])])
    g.lineTo(x + a * c - b * s, y + a * s + b * c);
  g.closePath();
  g.fill();
};
/** A plain carpet. */
const pile = function* (g: Pen, ground: string, chance = lots(73)): Painting {
  fill(g, ground);
  for (let k = 0; k < 9000; k += 1) {
    fill(
      g,
      `rgba(${chance() < 0.5 ? "0,0,0" : "255,255,255"},${0.03 + chance() * 0.05})`,
      chance() * 1024,
      chance() * 1024,
      3,
      3,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
/** A carpet strewn with small leaves. */
const carpet = function* (g: Pen, ground: string): Painting {
  const chance = lots(91),
    inks = ["#e0a63a", "#4c7a4a", "#3d5f9e", "#d9793a", "#8a2f55"];
  yield* pile(g, ground, chance);
  for (let i = 0; i < 8; i += 1)
    for (let j = 0; j < 8; j += 1) {
      g.fillStyle = inks[Math.floor(chance() * inks.length)];
      leaf(g, (i + 0.25 + chance() * 0.5) * 128, (j + 0.25 + chance() * 0.5) * 128, 17, chance() * 6.3);
    }
};
const wood = function* (g: Pen): Painting {
  const chance = lots(17);
  fill(g, "#fff");
  for (let k = 0; k < 4; k += 1) {
    const v = 212 + chance() * 43;
    fill(g, `rgb(${v},${v},${v})`, k * 256, 0, 256, 1024);
    for (let n = 0; n < 60; n += 1)
      fill(g, `rgba(60,34,14,${0.03 + chance() * 0.08})`, k * 256 + chance() * 256, 0, 1 + chance() * 4, 1024);
    fill(g, "rgba(30,16,8,0.55)", k * 256, 0, 3, 1024);
  }
};
/** Rough stones of many lengths in uneven rows, grey and buff, with pale mortar between them. */
const rubble = function* (g: Pen): Painting {
  const chance = lots(43),
    rows = [58, 74, 46, 82, 62, 50, 90, 54, 70, 48, 84, 60, 76, 52, 66, 52];
  fill(g, "#d8cfbf");
  let y = 0;
  for (const high of rows) {
    const start = chance() * 120;
    let x = 0;
    while (x < 1024) {
      const wide = Math.min(1024 - x, 60 + chance() * 170),
        left = 1024 - x - wide,
        long = left < 60 ? 1024 - x : wide,
        v = 164 + chance() * 84,
        buff = chance() * 24,
        two = chance() < 0.16 ? high * 0.5 : high;
      for (const [a, h] of two < high
        ? [
            [0, two],
            [two, high - two],
          ]
        : [[0, high]]) {
        const s = v + (a ? 14 : 0);
        for (const q of [0, -1024]) {
          fill(g, `rgb(${s},${s - 6 - buff * 0.35},${s - 16 - buff})`, start + x + q + 3, y + a + 3, long - 5, h - 5);
          fill(g, "rgba(255,250,238,0.22)", start + x + q + 3, y + a + 3, long - 5, 4);
          fill(g, "rgba(50,40,30,0.3)", start + x + q + 3, y + a + h - 7, long - 5, 5);
        }
      }
      x += long;
    }
    y += high;
  }
  for (let k = 0; k < 2600; k += 1) {
    fill(
      g,
      `rgba(${chance() < 0.5 ? "60,50,40" : "255,250,240"},${0.05 + chance() * 0.12})`,
      chance() * 1024,
      chance() * 1024,
      4 + chance() * 26,
      2 + chance() * 5,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
/** Sheets of old copper between standing seams. */
const copper = function* (g: Pen): Painting {
  const chance = lots(29);
  for (let k = 0; k < 8; k += 1) {
    let y = -chance() * 300;
    while (y < 1024) {
      const high = 200 + chance() * 260,
        v = 196 + chance() * 56,
        warm = chance() * 26;
      fill(g, `rgb(${v - 10 + warm},${v},${v - 8 - warm})`, k * 128, y, 128, high);
      fill(g, "rgba(20,50,42,0.4)", k * 128, y, 128, 3);
      y += high;
    }
  }
  for (let k = 0; k < 420; k += 1) {
    fill(
      g,
      `rgba(${chance() < 0.4 ? "60,70,50" : "230,255,240"},${0.05 + chance() * 0.1})`,
      chance() * 1024,
      chance() * 1024,
      3 + chance() * 12,
      40 + chance() * 200,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
  for (let k = 0; k < 8; k += 1) {
    fill(g, "rgba(235,255,245,0.5)", k * 128, 0, 4, 1024);
    fill(g, "rgba(16,42,36,0.55)", k * 128 + 4, 0, 5, 1024);
  }
};
/** Smooth pale blocks of limestone in rows, with thin dark joints. */
const ashlar = function* (g: Pen): Painting {
  const chance = lots(61),
    rows = 8,
    high = 1024 / rows;
  fill(g, "#fff");
  for (let j = 0; j < rows; j += 1) {
    let x = -chance() * 200;
    while (x < 1024) {
      const wide = 210 + chance() * 190,
        v = 232 + chance() * 23;
      for (const q of [0, 1024]) {
        fill(g, `rgb(${v},${v - 3},${v - 9})`, x + q, j * high, wide, high);
        fill(g, "rgba(70,62,48,0.5)", x + q, j * high, 2.5, high);
      }
      x += wide;
    }
    fill(g, "rgba(70,62,48,0.5)", 0, j * high, 1024, 2.5);
  }
  for (let k = 0; k < 900; k += 1) {
    fill(
      g,
      `rgba(150,130,98,${0.04 + chance() * 0.09})`,
      chance() * 1024,
      chance() * 1024,
      6 + chance() * 26,
      3 + chance() * 8,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
/** Shelves full of books, six to a drawing. */
const books = function* (g: Pen): Painting {
  const chance = lots(83),
    inks = [
      "#5b2a22",
      "#7a3a26",
      "#33402f",
      "#2c3a4c",
      "#6d5a36",
      "#8b7a55",
      "#40302a",
      "#7f2f2f",
      "#a08a62",
      "#4a4a44",
    ],
    high = 1024 / 6;
  fill(g, "#2a1a10");
  for (let j = 0; j < 6; j += 1) {
    const foot = (j + 1) * high - 11;
    let x = 0;
    while (x < 1024) {
      const ink = inks[Math.floor(chance() * inks.length)],
        many = 3 + Math.floor(chance() * 9),
        tall = high * (0.58 + chance() * 0.24),
        band = chance() < 0.6;
      for (let k = 0; k < many && x < 1024; k += 1) {
        const wide = 9 + chance() * 9,
          up = tall * (0.96 + chance() * 0.05);
        fill(g, ink, x, foot - up, wide, up);
        fill(g, "rgba(0,0,0,0.38)", x + wide - 1.5, foot - up, 1.5, up);
        fill(g, "rgba(255,240,210,0.13)", x + 1, foot - up, 2, up);
        if (band) fill(g, "rgba(222,186,112,0.6)", x + 1, foot - up * 0.8, wide - 3, 4);
        x += wide;
      }
      if (chance() < 0.2) x += 14 + chance() * 30;
    }
    fill(g, "#9a6a38", 0, foot, 1024, 11);
    fill(g, "rgba(0,0,0,0.45)", 0, foot + 11 - high, 1024, 14);
  }
};
/** Long pale slabs with thin joints and a few veins. */
const slabs = function* (g: Pen): Painting {
  const chance = lots(71);
  for (let j = 0; j < 4; j += 1)
    for (let k = 0; k < 2; k += 1) {
      const v = 232 + chance() * 20,
        x = k * 512 + (j % 2) * 256;
      for (const q of [0, -1024]) {
        fill(g, `rgb(${v},${v - 3},${v - 9})`, x + q, j * 256, 512, 256);
        fill(g, "rgba(90,84,70,0.5)", x + q, j * 256, 3, 256);
      }
      fill(g, "rgba(90,84,70,0.5)", 0, j * 256, 1024, 3);
    }
  for (let k = 0; k < 500; k += 1) {
    fill(
      g,
      `rgba(150,140,120,${0.05 + chance() * 0.1})`,
      chance() * 1024,
      chance() * 1024,
      8 + chance() * 60,
      1 + chance() * 3,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
/** A floor of three woods: a star in every square, and strips between them. */
const parquet = function* (g: Pen): Painting {
  const chance = lots(97),
    pale = "#d9a85f",
    red = "#a85a30",
    dark = "#6b3a1e",
    star = (r: number, turn: number, c: string): void => {
      g.fillStyle = c;
      g.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = turn + (Math.PI * k) / 2;
        g.lineTo(512 + r * Math.cos(a), 512 + r * Math.sin(a));
      }
      g.closePath();
      g.fill();
    };
  fill(g, pale);
  for (let i = 0; i < 16; i += 1)
    for (let j = 0; j < 16; j += 1) {
      const long = (i + j) % 2;
      for (let k = 0; k < 4; k += 1)
        fill(
          g,
          (k + i) % 4 === 1 ? red : (k + j) % 5 === 3 ? "#c48a48" : pale,
          i * 64 + (long ? 0 : k * 16),
          j * 64 + (long ? k * 16 : 0),
          long ? 63 : 15,
          long ? 15 : 63,
        );
    }
  star(470, 0, dark);
  star(446, 0, pale);
  star(400, 0, red);
  star(376, 0, pale);
  star(250, Math.PI / 4, dark);
  star(232, Math.PI / 4, "#e2b670");
  star(150, 0, red);
  star(100, 0, pale);
  star(46, 0, dark);
  for (const at of [0, 984]) {
    fill(g, dark, at, 0, 40, 1024);
    fill(g, dark, 0, at, 1024, 40);
  }
  for (const at of [40, 960]) {
    fill(g, "#e2b670", at, 40, 24, 944);
    fill(g, "#e2b670", 40, at, 944, 24);
  }
  for (let k = 0; k < 1500; k += 1) {
    fill(g, `rgba(60,30,10,${0.03 + chance() * 0.06})`, chance() * 1024, chance() * 1024, 2 + chance() * 60, 1.5);
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
/** Cloth with broad stripes of red and white and a fine weave. */
const stripes = function* (g: Pen): Painting {
  const chance = lots(37);
  for (let k = 0; k < 4; k += 1) {
    fill(g, k % 2 ? "#b4262b" : "#f4eee0", k * 256, 0, 256, 1024);
    fill(g, k % 2 ? "rgba(70,8,10,0.35)" : "rgba(120,96,70,0.22)", k * 256, 0, 5, 1024);
    for (let n = 0; n < 26; n += 1)
      fill(
        g,
        `rgba(${chance() < 0.5 ? "40,10,10" : "255,250,240"},${0.02 + chance() * 0.05})`,
        k * 256 + chance() * 256,
        0,
        2 + chance() * 9,
        1024,
      );
  }
};
/** Bricks in rows, half over each other, in pale joints. */
const bricks = function* (g: Pen): Painting {
  const chance = lots(53),
    wide = 128,
    high = 1024 / 22;
  fill(g, "#fbf4e8");
  for (let j = 0; j < 22; j += 1)
    for (let k = 0; k < 8; k += 1) {
      const v = 150 + chance() * 62,
        warm = chance() * 22,
        x = k * wide + ((j % 2) * wide) / 2;
      for (const q of [0, -1024]) {
        fill(g, `rgb(${v + 14},${v - warm},${v - 8 - warm * 1.4})`, x + q + 3, j * high + 3, wide - 6, high - 6);
        fill(g, "rgba(255,240,220,0.2)", x + q + 3, j * high + 3, wide - 6, 3);
        fill(g, "rgba(40,16,8,0.25)", x + q + 3, (j + 1) * high - 6, wide - 6, 3);
      }
    }
  for (let k = 0; k < 1400; k += 1) {
    fill(
      g,
      `rgba(${chance() < 0.6 ? "70,34,20" : "255,240,220"},${0.04 + chance() * 0.1})`,
      chance() * 1024,
      chance() * 1024,
      3 + chance() * 18,
      2 + chance() * 5,
    );
    if (k % STROKES === STROKES - 1) yield "more";
  }
};
const KINDS: Record<Drawn, { size: number; metres: number; how: (g: Pen, ground: string) => Painting }> = {
  vault: { size: SIZE, metres: 1, how: plaster },
  stone: { size: 1024, metres: 2.6, how: stone },
  marble: { size: 1024, metres: 4.2, how: marble },
  carpet: { size: 1024, metres: 5, how: carpet },
  pile: { size: 1024, metres: 5, how: pile },
  wood: { size: 1024, metres: 2.4, how: wood },
  rubble: { size: 1024, metres: 3.4, how: rubble },
  copper: { size: 1024, metres: 4.4, how: copper },
  ashlar: { size: 1024, metres: 3.4, how: ashlar },
  books: { size: 1024, metres: 2.56, how: books },
  slabs: { size: 1024, metres: 2.8, how: slabs },
  parquet: { size: 1024, metres: 2.6, how: parquet },
  stripes: { size: 1024, metres: 1.2, how: stripes },
  bricks: { size: 1024, metres: 1.76, how: bricks },
};
const made = new Map<string, THREE.Texture>();
/** A surface drawn by the page itself. Every hall shares it; its colour is in the shape or the material, only a carpet is drawn on its own `ground`. */
export const drawn = (kind: Drawn, ground?: string): THREE.Texture => atOnce(drawing(kind, ground));
/** The same, but it pauses. */
export const drawing = function* (kind: Drawn, ground = "#ffffff"): Generator<"more", THREE.Texture> {
  const key = `${kind} ${ground}`,
    had = made.get(key);
  if (had) return had;
  const { size, metres, how } = KINDS[kind],
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  yield* how(canvas.getContext("2d") as Pen, ground);
  const t = oneDrawing(new THREE.CanvasTexture(canvas));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  made.set(key, t);
  return t;
};
