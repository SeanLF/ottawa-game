import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import { draw, type Sign as Drawn, styleOf } from "../buildings/signs";
import { greens, stall } from "./court";
import { doorway } from "./doorway";
import { WASHROOMS } from "./drawing";
import { awning, carpet, lanterns, parapet, roof, rug, stream } from "./garden";
import { beams } from "./grove";
import { BAND, type Ceiling, FIELD, lie } from "./lamps";
import { beneath, type Lanes, spotOf } from "./lanes";
import { closing, on, type Plan, type Point, type Room, type Segment } from "./plan";
import type { Put, Work } from "./ready";
import { Shell, type Spot, type Tint } from "./shell";
import { type Leaf, leaves } from "./plants";
import { board, tiled } from "./tiles";
import { panels } from "./sides";
import { blocks, columns, STORE } from "./department";
import { store } from "./store";
import type { Green } from "./things";
import { lookOf, type Style } from "./style";

const HEAD = 2.85,
  SKY = 2.6,
  NAMES = 12,
  BEAMED = 130,
  /** So many equal parts are built in one bite. */ MANY = 40;
const DARK: Tint = [0.035, 0.036, 0.038];

const paint = (size: number, metres: number, how: (g: CanvasRenderingContext2D) => void, colour = true) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  how(c.getContext("2d") as CanvasRenderingContext2D);
  const t = oneDrawing(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const fill = (g: CanvasRenderingContext2D, c: string, x = 0, y = 0, w = 9999, h = 9999) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const lots = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const materials = function* (plan: Plan, style: Style) {
  const chance = lots(77),
    { look } = plan;
  const tile = paint(512, look.floorTile * 4, (g) => {
    fill(g, look.floor);
    for (let i = 0; i < 4; i += 1)
      for (let j = 0; j < 4; j += 1) {
        const v = 232 + chance() * 23;
        fill(g, `rgba(${v - 6},${v - 12},${v - 20},0.35)`, i * 128, j * 128, 128, 128);
      }
    for (let k = 0; k < 2600; k += 1) {
      const v = chance() * 90 + 120;
      fill(g, `rgba(${v},${v - 8},${v - 16},0.22)`, chance() * 512, chance() * 512, 1 + chance() * 2, 1 + chance() * 2);
    }
    for (let k = 0; k < 4; k += 1) {
      fill(g, "rgba(120,110,100,0.55)", k * 128, 0, 1.5, 512);
      fill(g, "rgba(120,110,100,0.55)", 0, k * 128, 512, 1.5);
    }
  });
  yield "frame" as const;
  const wood = paint(512, 1.6, (g) => {
    fill(g, "#fff");
    for (let j = 0; j < 8; j += 1) {
      const cut = chance() * 512;
      for (const [x, w] of [
        [0, cut],
        [cut, 512 - cut],
      ]) {
        const v = style.hall.garden ? 228 + chance() * 27 : 205 + chance() * 50;
        fill(g, `rgb(${v},${v},${v})`, x, j * 64, w, 64);
        for (let k = 0; k < 26; k += 1)
          fill(g, `rgba(90,70,50,${0.04 + chance() * 0.07})`, x, j * 64 + chance() * 64, w, 1);
        fill(g, "rgba(40,30,20,0.5)", x, j * 64, 1.5, 64);
      }
      fill(g, "rgba(40,30,20,0.5)", 0, j * 64, 512, 1.5);
    }
  });
  yield "frame" as const;
  const pair = paint(256, 3, (g) => {
    fill(g, "#000");
    fill(g, "#fff", 119, 119, 18, 18);
  });
  yield "frame" as const;
  const grid = paint(256, 1.5, (g) => {
    const s = g.createLinearGradient(0, 0, 256, 256);
    s.addColorStop(0, "#cfe2f2");
    s.addColorStop(1, "#f3f8fc");
    g.fillStyle = s;
    g.fillRect(0, 0, 256, 256);
    fill(g, "#4a4f52", 0, 0, 12, 256);
    fill(g, "#4a4f52", 0, 0, 256, 12);
  });
  yield "frame" as const;
  const steps = paint(256, 1, (g) => {
    fill(g, "#50555a");
    for (let k = 0; k < 24; k += 1) fill(g, "#3a3e42", k * 10.7, 0, 4, 256);
    for (let k = 0; k < 2; k += 1) {
      fill(g, "#15171a", 0, k * 128, 256, 16);
      fill(g, "#c9a53a", 0, k * 128 + 16, 256, 4);
    }
  });
  yield "frame" as const;
  const air = paint(256, 1, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, "#dfeaf0");
    s.addColorStop(0.5, "#b9d3e4");
    s.addColorStop(1, "#e6eef0");
    g.fillStyle = s;
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 26; k += 1) {
      g.fillStyle = "rgba(255,255,255,0.09)";
      g.beginPath();
      g.ellipse(chance() * 256, chance() * 256, 20 + chance() * 46, 8 + chance() * 14, 0, 0, 7);
      g.fill();
    }
  });
  yield "frame" as const;
  const waves = paint(256, 1, (g) => {
    fill(g, "#2f5a55");
    for (let k = 0; k < 130; k += 1) {
      g.strokeStyle = k % 3 ? "rgba(150,196,186,0.2)" : "rgba(16,44,46,0.4)";
      g.lineWidth = 1 + chance() * 3;
      const y = chance() * 256,
        x = chance() * 256,
        l = 20 + chance() * 60;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + l / 2, y + (chance() - 0.5) * 14, x + l, y);
      g.stroke();
    }
  });
  yield "frame" as const;
  const mural = paint(1024, 1, (g) =>
    style.hall.paints.forEach((tones, k) => {
      const x = (k % 2) * 512,
        y = Math.floor(k / 2) * 512,
        wave = (q: number, row: number) =>
          Math.sin(q * 0.008 * (1 + row * 0.3) + k * 2 + row * 1.7) * 34 + Math.sin(q * 0.021 + row * 3 + k) * 12;
      fill(g, tones[0], x, y, 512, 512);
      g.fillStyle = tones[1];
      g.beginPath();
      g.arc(x + 130 + k * 80, y + 150, 58, 0, 7);
      g.fill();
      tones.slice(1).forEach((tone, row) => {
        g.fillStyle = tone;
        g.beginPath();
        g.moveTo(x, y + 512);
        for (let q = 0; q <= 512; q += 8) g.lineTo(x + q, y + 220 + row * 78 + wave(q, row));
        g.lineTo(x + 512, y + 512);
        g.fill();
      });
      for (let q = 0; q < 14; q += 1) {
        const at = x + 16 + chance() * 480,
          foot = y + 440 + chance() * 60,
          tall = 60 + chance() * 120;
        fill(g, tones[4], at, foot - tall, 4, tall);
        g.fillStyle = tones[q % 2 ? 3 : 4];
        g.beginPath();
        g.ellipse(at + 2, foot - tall, 13 + chance() * 12, 30 + chance() * 26, 0, 0, 7);
        g.fill();
      }
    }),
  );
  yield "frame" as const;
  const field = 1024 / FIELD,
    cover = (lit: boolean) =>
      paint(1024, FIELD, (g) => {
        const box = (c: string, x: number, y: number, w: number, h: number) => {
            fill(g, c, x * field, y * field, w * field, h * field);
          },
          line = lit ? "#ffe9c8" : "#fff8ea",
          dice = lots(91);
        fill(g, lit ? "#000" : style.hall.garden ? "#f3e6cd" : "#f7f3ea");
        if (style.hall.garden) {
          if (!lit)
            for (let k = 0; k < 24; k += 1) {
              const v = dice() * 0.05;
              box(`rgba(150,104,60,${0.04 + v})`, 0, k * 0.2, FIELD, 0.2);
              box("rgba(110,74,44,0.4)", 0, k * 0.2, FIELD, 0.012);
            }
          for (let k = 0; k < 4; k += 1) {
            const x = k * 1.2;
            if (!lit) {
              box("rgba(60,38,20,0.32)", x + 0.18, 0, 0.09, FIELD);
              box("#b98a58", x, 0, 0.18, FIELD);
              box("#8d6238", x + 0.15, 0, 0.03, FIELD);
              box("#d3a672", x, 0, 0.025, FIELD);
            }
          }
          for (const x of [0.62, 3.02]) box(line, x, 0, 0.09, FIELD);
          return;
        }
        if (!lit) for (let k = 0; k < 5; k += 1) box("rgba(120,110,96,0.35)", 1.2, k * 1.2, 2.4, 0.012);
        for (const from of [0, 3.6])
          for (let k = 0; k < 8; k += 1)
            if (!lit) {
              const v = Math.round(dice() * 22);
              box("#4b3522", from + k * 0.15, 0, 0.15, FIELD);
              box(`rgb(${196 + v},${152 + v},${104 + v})`, from + k * 0.15, 0, 0.1, FIELD);
              box("rgba(255,236,204,0.55)", from + k * 0.15, 0, 0.012, FIELD);
            }
        for (const x of [1.22, 3.45]) box(line, x, 0, 0.13, FIELD);
        for (const y of [1.2, 3.6]) {
          g.fillStyle = line;
          g.beginPath();
          g.arc((FIELD / 2) * field, y * field, 0.12 * field, 0, 7);
          g.fill();
        }
      }),
    overhead = cover(false);
  yield "frame" as const;
  const glowing = cover(true);
  yield "frame" as const;
  const glaze = paint(512, 0.6, (g) => {
    fill(g, "#a49f96");
    for (let i = 0; i < 4; i += 1)
      for (let j = 0; j < 4; j += 1) {
        const v = 236 + chance() * 19;
        fill(g, `rgb(${v},${v},${v - 3})`, i * 128 + 2, j * 128 + 2, 124, 124);
      }
  });
  yield "frame" as const;
  const M = THREE.MeshStandardMaterial,
    both = THREE.DoubleSide;
  return {
    tile: new M({ map: tile, vertexColors: true, roughness: 0.42, envMapIntensity: 0.7 }),
    wood: new M({ map: wood, vertexColors: true, roughness: 0.5 }),
    water: new M({ map: waves, vertexColors: true, roughness: 0.08, envMapIntensity: 1.8 }),
    ceiling: new M({
      map: overhead,
      vertexColors: true,
      roughness: 0.95,
      emissive: 0xfff0d8,
      emissiveMap: glowing,
      emissiveIntensity: style.hall.garden ? 1.1 : 1.5,
    }),
    shop: new M({ vertexColors: true, roughness: 0.95, emissive: 0xffe2bd, emissiveMap: pair, emissiveIntensity: 5 }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true, side: both }),
    mural: new M({ map: mural, vertexColors: true, roughness: 0.95, side: both }),
    wall: new M({ vertexColors: true, roughness: 0.9, side: both }),
    glaze: new M({ map: glaze, vertexColors: true, roughness: 0.22, side: both }),
    mirror: new M({ vertexColors: true, roughness: 0.04, metalness: 1, envMapIntensity: 4.5, side: both }),
    frame: new M({
      vertexColors: true,
      roughness: style.hall.garden ? 0.65 : 0.45,
      metalness: style.hall.garden ? 0 : 0.4,
    }),
    glass: new M({
      color: 0xdfeaea,
      transparent: true,
      opacity: 0.13,
      roughness: 0.04,
      metalness: 0,
      side: both,
      forceSinglePass: true,
      depthWrite: false,
      envMapIntensity: 1.6,
    }),
    sky: new THREE.MeshBasicMaterial({ map: style.hall.garden ? air : grid, vertexColors: true, side: both }),
    steps: new M({ map: steps, vertexColors: true, roughness: 0.5, metalness: 0.5 }),
    moving: steps,
    waves,
  };
};

const outward = (r: Room, [ax, ay, bx, by]: Segment): Point => {
  const l = Math.hypot(bx - ax, by - ay) || 1,
    n: Point = [(by - ay) / l, -(bx - ax) / l],
    mx = (ax + bx) / 2,
    my = (ay + by) / 2;
  return on(r.floor, mx + n[0] * 0.25, my + n[1] * 0.25) ? [-n[0], -n[1]] : n;
};
export interface Sign {
  seg: Segment;
  out: Point;
  at: Point;
  low: number;
  high: number;
  room: number;
  name: string;
  kind: string;
  pale?: boolean;
  plain?: boolean;
  lift?: number /** The most that its letters are tall. */;
  size?: number;
}
export const letters = (signs: Sign[]) => {
  const { t, ends, tall } = draw(signs.map((s): Drawn => [...s.seg, 0, 0, s.name, s.kind])),
    shell = new Shell();
  signs.forEach((s, k) => {
    const st = styleOf(s.kind, s.name),
      size = Math.min(s.size ?? 0.55, ((s.room - 0.3) / ends[k]) * 64),
      wide = (ends[k] / 64) * size,
      rx = -s.out[1],
      ry = s.out[0],
      mid = (s.low + s.high) / 2,
      u0 = (k % 4) / 4,
      u1 = u0 + ends[k] / 2048,
      v0 = (Math.floor(k / 4) * 64) / tall,
      v1 = v0 + 64 / tall,
      bright = s.pale ? DARK : Math.max(...st.ink) > 0.45 && !s.plain ? st.ink : ([0.95, 0.9, 0.8] as Tint),
      lift = 0.09 + (s.lift ?? 0);
    const p = (side: number, z: number): Spot => [
      s.at[0] + (rx * wide * side) / 2 + s.out[0] * lift,
      s.at[1] + (ry * wide * side) / 2 + s.out[1] * lift,
      z,
    ];
    shell.quad(
      [p(-1, mid - size / 2), p(1, mid - size / 2), p(1, mid + size / 2), p(-1, mid + size / 2)],
      [
        [u0, v1],
        [u1, v1],
        [u1, v0],
        [u0, v0],
      ],
      bright as Tint,
    );
  });
  const ink = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  ink.onBeforeCompile = (shader) => {
    shader.uniforms.names = { value: t };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", "diffuseColor.a *= texture2D(names, vUv).r;")
      .replace("void main() {", "uniform sampler2D names; varying vec2 vUv;\nvoid main() {");
    shader.vertexShader = shader.vertexShader.replace("void main() {", "varying vec2 vUv;\nvoid main() { vUv = uv;");
  };
  return shell.mesh(ink, 4);
};

const PARTS = [
    "tile",
    "wood",
    "water",
    "ceiling",
    "shop",
    "mural",
    "wall",
    "glaze",
    "mirror",
    "frame",
    "sky",
    "steps",
    "lamp",
    "glass",
  ] as const,
  ORDER: Partial<Record<(typeof PARTS)[number], number>> = { glass: 3 };
/** Builds the floors in the order of the plan. The first one is furnished before the next begins, so that nobody stands in an empty hall. */
export interface Built {
  roll: (t: number) => void;
  day: (c: THREE.Color) => void;
}
export const build = function* (
  plan: Plan,
  lanes: Lanes,
  style: Style,
  ceilings: Map<number, Ceiling>,
  made: Built,
  put: Put,
  green: Green | null,
  furnish: () => Work,
): Work {
  const m = yield* materials(plan, style),
    white: Tint = [1, 1, 1],
    lay = lie(plan),
    top = Math.max(...plan.stories.map((s) => s.level)),
    soft = style.hall.wall,
    bright = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
  const { garden } = style.hall,
    tones = {
      floor: garden ? style.hall.floor : white,
      soft: garden ? soft : ([0.94, 0.93, 0.9] as Tint),
      dark: style.hall.dark,
      stone: style.hall.stone,
    };
  made.roll = (t) => {
    m.moving.offset.y = (-t * 0.5) % 1;
    m.waves.offset.x = (-t * 0.22) % 1;
  };
  made.day = (c) => {
    m.sky.color.copy(c);
  };
  for (const s of plan.stories) {
    const shells = Object.fromEntries(PARTS.map((p) => [p, new Shell()])) as Record<(typeof PARTS)[number], Shell>,
      { tile, wood, ceiling, shop, wall, frame, glass, sky, steps, lamp, mural } = shells,
      boards = garden && s.level > 0 ? wood : tile,
      signs: Sign[] = [];
    for (const p of s.plates) {
      boards.plate(p, s.floor, true, style.hall.floor);
      yield "more";
    }
    for (const p of s.over) {
      ceiling.plate(p, s.ceiling, false, white, 1, lay);
      yield "more";
    }
    const below = plan.stories.find((o) => o.level === s.level - 1);
    for (const h of s.holes)
      for (const [ring, r] of [h.outer, ...h.holes].entries())
        r.forEach((a, k) => {
          const b = r[(k + 1) % r.length];
          if (below)
            wall.wall([...a, ...b], below.ceiling, s.floor, garden ? bright(style.hall.wood, 1.2) : soft, false);
          if (s.level === top && !garden && !ring) wall.wall([...a, ...b], s.ceiling, s.ceiling + SKY, soft, false);
        });
    yield "more";
    if (s.level === top)
      for (const h of s.holes)
        if (garden) roof(h, s.ceiling, style.hall, shells);
        else sky.plate({ outer: h.outer, holes: [] }, s.ceiling + SKY, false, white);
    const stairs = lanes.all.map((l) => l.door).filter((d) => d.level === s.level + 1 && d.street < s.ceiling),
      stand = (w: Segment, tint: Tint) => {
        for (const p of beneath(w, s.ceiling, stairs)) wall.wall(p.seg, s.floor, p.top, tint);
      };
    yield "more";
    for (const [k, w] of [
      ...s.walls,
      ...closing(
        [...s.walls, ...s.rooms.flatMap((r) => r.front)],
        lanes.all
          .map((l) => l.door)
          .filter((d) => d.level === s.level)
          .flatMap((d) => [spotOf(d, -d.half, 0), spotOf(d, d.half, 0)]),
      ),
    ].entries()) {
      stand(w, soft);
      if (k % MANY === MANY - 1) yield "more";
    }
    yield "more";
    const grown: Leaf[] = greens(s);
    yield "more";
    if (green) {
      grown.push(
        ...parapet(s, style.hall, shells),
        ...stream(green.water.get(s.level) ?? [], s.floor, style.hall, shells),
      );
      for (const i of green.islands.get(s.level) ?? []) {
        if (i.kind === "bed") grown.push(...carpet(i, style.hall, shells));
        else rug(i, shells);
      }
    } else
      for (const w of s.rails) {
        glass.wall(w, s.floor + 0.05, s.floor + 1.05, white, false);
        frame.box(w, s.floor + 1.05, s.floor + 1.1, 0.075, style.hall.rail);
      }
    yield "more";
    const above = ceilings.get(s.level),
      { hall } = style;
    for (const [k, { x, y, ux, uy }] of (garden ? (above?.slats ?? []) : []).entries()) {
      if (k % MANY === MANY - 1) yield "more";
      const at = (side: number, on1 = 0): Point => [x + uy * side + ux * on1, y - ux * side + uy * on1];
      frame.box([...at(-BAND.half), ...at(BAND.half)], s.ceiling - 0.3, s.ceiling - 0.1, 0.075, hall.wood);
      for (const side of [-1, 1]) {
        frame.box(
          [...at(side * BAND.half, -BAND.step / 2), ...at(side * BAND.half, BAND.step / 2)],
          s.ceiling - 0.34,
          s.ceiling - 0.02,
          0.05,
          hall.wood,
        );
        const e = side * (BAND.half + 0.08),
          w = 0.05,
          z = s.ceiling - 0.012,
          q = (a: number, b: number): Spot => [...at(a, b), z];
        lamp.quad(
          [q(e - w, -BAND.step / 2), q(e - w, BAND.step / 2), q(e + w, BAND.step / 2), q(e + w, -BAND.step / 2)],
          [
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
          ],
          bright(hall.lamp, 2.2),
        );
      }
    }
    yield "more";
    for (const { kind, seg, out: n, number } of panels(s, plan)) {
      yield "more";
      const to = (off: number, from = 0, end = 1): Segment => [
          seg[0] + (seg[2] - seg[0]) * from + n[0] * off,
          seg[1] + (seg[3] - seg[1]) * from + n[1] * off,
          seg[0] + (seg[2] - seg[0]) * end + n[0] * off,
          seg[1] + (seg[3] - seg[1]) * end + n[1] * off,
        ],
        long = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]),
        glowing = (z: number, off: number) => {
          const a = to(off),
            b = to(off + 0.06);
          lamp.quad(
            [
              [a[0], a[1], z],
              [a[2], a[3], z],
              [b[2], b[3], z],
              [b[0], b[1], z],
            ],
            [
              [0, 0],
              [0, 0],
              [0, 0],
              [0, 0],
            ],
            bright(hall.lamp, 2.2),
          );
        },
        low = s.floor,
        tall = s.floor + 2.75;
      if (kind === "niche" || kind === "plants") {
        frame.box(to(0.035), low, tall, 0.03, bright(hall.wood, 0.45));
        for (let d = 0.05; d < long; d += 0.16)
          frame.box(to(0.07, d / long, Math.min(1, (d + 0.07) / long)), low + 0.04, tall, 0.06, hall.wood);
        glowing(tall + 0.01, 0.1);
      } else if (kind === "mural") {
        const [a, wide] = [to(0.07), Math.min(1, long / 5.4)],
          u = (number % 2) / 2,
          v = (Math.floor(number / 2) % 2) / 2,
          y0 = low + 0.55,
          y1 = low + 3;
        mural.quad(
          [
            [a[0], a[1], y0],
            [a[2], a[3], y0],
            [a[2], a[3], y1],
            [a[0], a[1], y1],
          ],
          [
            [u + 0.004, v + 0.004],
            [u + 0.496 * wide, v + 0.004],
            [u + 0.496 * wide, v + 0.496],
            [u + 0.004, v + 0.496],
          ],
          white,
        );
        for (const z of [y0 - 0.07, y1]) frame.box(to(0.06), z, z + 0.07, 0.1, hall.wood);
        for (const [from, end] of [
          [0, 0.07 / long],
          [1 - 0.07 / long, 1],
        ])
          frame.box(to(0.06, from, end), y0, y1, 0.1, hall.wood);
      } else {
        frame.box(to(0.03), low, tall, 0.03, style.rows.clothes.backs[number % style.rows.clothes.backs.length]);
        glass.wall(to(0.52), low + 0.12, tall - 0.1, white, false);
        for (const [z, high] of [
          [low, 0.12],
          [tall - 0.1, 0.16],
        ])
          frame.box(to(0.27), z, z + high, 0.54, hall.wood);
        for (const [from, end] of [
          [0, 0.07 / long],
          [1 - 0.07 / long, 1],
        ])
          frame.box(to(0.27, from, end), low, tall, 0.54, hall.wood);
        glowing(tall - 0.11, 0.4);
      }
    }
    yield "more";
    if (garden) {
      const lit = lanterns(above, s.ceiling, hall, shells);
      if (lit) yield* put(lit);
    }
    yield "more";
    for (const r of s.rooms) {
      yield "more";
      const own = lookOf(style, r),
        { front } = own,
        parts = blocks(r),
        [kind, floor] = parts.length ? STORE.path : own.floor,
        board = r.name && !r.shut ? (styleOf(r.kind, r.name).board as Tint) : soft,
        fits = Math.max(...board) < 0.75,
        face = front.fascia ?? (fits ? board : front.frame),
        pale = Math.max(...face) > 0.45;
      if (!r.shut) {
        for (const p of r.floor) {
          (r.fitted ? shells.glaze : kind === "wood" ? wood : tile).plate(p, s.floor + 0.006, true, floor);
          const glazed = garden && r.kind === "garden" && s.level === top;
          if (glazed) sky.plate(p, s.ceiling - 0.05, false, white, 1 / 9);
          else shop.plate(p, s.ceiling - 0.35, false, bright(own.wall, 0.95));
          if (garden && r.area > BEAMED)
            for (const b of beams(p, glazed ? 2.4 : 3.6))
              wood.box(
                b,
                s.ceiling - (glazed ? 0.4 : 0.62),
                s.ceiling - (glazed ? 0.05 : 0.35),
                0.16,
                bright(style.hall.wood, 1.3),
              );
        }
        if (parts.length) {
          signs.push(
            ...store(
              parts,
              s.floor,
              s.ceiling - 0.35,
              own.light,
              style.hall.wood,
              lay,
              shells,
              columns(
                r,
                plan.doors.filter((d) => d.level === s.level).map((d) => d.at),
              ),
            ),
          );
          yield "more";
        }
        yield "more";
        const gate = r.door,
          away = (w: Segment) =>
            (gate ? Math.hypot((w[0] + w[2] - gate[0] - gate[2]) / 2, (w[1] + w[3] - gate[1] - gate[3]) / 2) : 0) +
            Math.hypot(w[2] - w[0], w[3] - w[1]) * 0.6,
          back = r.solid.reduce<Segment | null>((a, b) => (!a || away(b) > away(a) ? b : a), null);
        if (r.fitted) tiled(r, r.fitted, s, own, style.hall.wood, shells);
        else for (const w of r.solid) stand(w, w === back ? own.back : own.wall);
        const open = stall(r);
        yield "more";
        for (const w of open ? [] : r.glass) {
          glass.wall(w, s.floor + front.base, s.floor + HEAD, white, false);
          frame.box(w, s.floor, s.floor + front.base, 0.12, front.frame);
          const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
            n = Math.max(1, Math.round(l / front.every));
          for (let q = 0; q <= n; q += 1) {
            const u = q / n,
              e = front.post / Math.max(l, 0.1);
            frame.box(
              w,
              s.floor + front.base,
              s.floor + HEAD,
              0.11,
              front.frame,
              Math.max(0, u - e),
              Math.min(1, u + e),
            );
          }
        }
      }
      yield "more";
      for (const w of r.front) {
        if (r.shut) {
          stand(w, soft);
          continue;
        }
        const n = outward(r, w),
          l = Math.hypot(w[2] - w[0], w[3] - w[1]),
          to = (d: number): Segment => [w[0] + n[0] * d, w[1] + n[1] * d, w[2] + n[0] * d, w[3] + n[1] * d];
        frame.box(w, s.floor + HEAD - 0.06, s.floor + HEAD, 0.12, front.frame);
        frame.box(to(front.deep / 2), s.floor + HEAD, s.ceiling, 0.14 + front.deep, face);
        if (front.deep > 0.15 && l > 1.5)
          for (const u of [0, 1]) {
            const e = 0.12 / l;
            frame.box(
              to(front.deep / 2),
              s.floor,
              s.floor + HEAD,
              0.14 + front.deep,
              front.frame,
              u ? 1 - e : 0,
              u ? 1 : e,
            );
          }
        if (front.strip && l > 1) {
          const a = to(front.deep + 0.02),
            b = to(front.deep + 0.075),
            z = s.floor + HEAD - 0.004;
          lamp.quad(
            [
              [a[0], a[1], z],
              [a[2], a[3], z],
              [b[2], b[3], z],
              [b[0], b[1], z],
            ],
            [
              [0, 0],
              [0, 0],
              [0, 0],
              [0, 0],
            ],
            bright(front.strip, 1.8),
          );
        }
        if (front.awning) awning(to(front.deep), n, s.floor + HEAD, front.awning, shells);
        const [a, b] = [to(0.75), to(1.1)],
          z = s.floor + 0.005,
          flat = [
            [a[0], a[1], z],
            [a[2], a[3], z],
            [b[2], b[3], z],
            [b[0], b[1], z],
          ] as [Spot, Spot, Spot, Spot],
          turned = (a[2] - a[0]) * (b[1] - a[1]) - (a[3] - a[1]) * (b[0] - a[0]) > 0;
        if (flat.every(([x, y]) => on(s.plates, x, y))) {
          const q = (turned ? flat : [flat[3], flat[2], flat[1], flat[0]]) as typeof flat;
          tile.quad(
            q,
            q.map(([x, y]) => [x, y]),
            hall.border,
          );
        }
      }
      if (r.shut && r.door) {
        const d = r.door,
          l = Math.hypot(d[2] - d[0], d[3] - d[1]),
          half = Math.min(0.5, 0.55 / l);
        frame.box(
          d,
          s.floor,
          s.floor + 2.15,
          0.12,
          garden ? bright(style.hall.wood, 0.6) : [0.35, 0.34, 0.32],
          0.5 - half,
          0.5 + half,
        );
      }
      if (!r.name && r.group !== "toilets") continue;
      const d = r.door,
        mid: Point | null = d && [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2],
        far = (w: Segment) => {
          if (!mid) return 0;
          const x = w[2] - w[0],
            y = w[3] - w[1],
            u = Math.max(0, Math.min(1, ((mid[0] - w[0]) * x + (mid[1] - w[1]) * y) / (x * x + y * y || 1)));
          return Math.hypot(w[0] + x * u - mid[0], w[1] + y * u - mid[1]);
        };
      const seg = [...r.front]
        .filter((w) => Math.hypot(w[2] - w[0], w[3] - w[1]) > 1)
        .sort(
          (a, b) => far(a) - far(b) || Math.hypot(b[2] - b[0], b[3] - b[1]) - Math.hypot(a[2] - a[0], a[3] - a[1]),
        )[0];
      if (!seg) continue;
      const l = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
      signs.push({
        seg,
        out: outward(r, seg),
        at: [(seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2],
        low: s.floor + HEAD,
        high: s.ceiling,
        room: l,
        lift: front.deep,
        name: r.name || WASHROOMS,
        kind: r.kind,
        pale: r.shut || pale,
        plain: front.fascia !== null || !fits,
      });
    }
    yield "more";
    for (const r of plan.ramps) {
      if (r.levels[0] !== s.level) continue;
      const a = plan.stories.find((q) => q.level === r.levels[0])?.floor ?? 0,
        b = plan.stories.find((q) => q.level === r.levels[1])?.floor ?? 0,
        dx = r.high[0] - r.low[0],
        dy = r.high[1] - r.low[1],
        long = Math.hypot(dx, dy),
        nx = dy / long,
        ny = -dx / long,
        run = Math.hypot(long, b - a);
      for (const [from, to, way] of [
        [-0.92, -0.12, -1],
        [0.12, 0.92, 1],
      ]) {
        const p = (u: number, side: number, z: number): Spot => [
          r.low[0] + dx * u + nx * side,
          r.low[1] + dy * u + ny * side,
          z,
        ];
        steps.quad(
          [p(0, from, a + 0.012), p(0, to, a + 0.012), p(1, to, b + 0.012), p(1, from, b + 0.012)],
          [
            [0, 0],
            [0.8, 0],
            [0.8, run * way],
            [0, run * way],
          ],
          garden ? [1, 0.72, 0.48] : white,
        );
        steps.quad(
          [p(1, from, b - 0.7), p(1, to, b - 0.7), p(0, to, a - 0.7), p(0, from, a - 0.7)],
          [
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
          ],
          garden ? hall.wood : [0.8, 0.8, 0.8],
        );
      }
      for (const side of [-1.02, 0, 1.02]) {
        const line: Segment = [
          r.low[0] + nx * side,
          r.low[1] + ny * side,
          r.high[0] + nx * side,
          r.high[1] + ny * side,
        ];
        frame.box(line, a - 0.75, a + 0.12, side ? 0.18 : 0.22, garden ? hall.wood : [0.5, 0.51, 0.52], 0, 1, b - a);
        frame.box(line, a + 0.95, a + 1.02, side ? 0.1 : 0.16, garden ? hall.rail : DARK, 0, 1, b - a);
        glass.quad(
          [
            [line[0], line[1], a + 0.1],
            [line[2], line[3], b + 0.1],
            [line[2], line[3], b + 0.95],
            [line[0], line[1], a + 0.95],
          ],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          white,
        );
      }
    }
    for (const l of s.labels ?? []) signs.push(board(l, s.floor, style.hall.dark, frame));
    for (const l of lanes.all) if (l.door.level === s.level) signs.push(doorway(l, s, shells, tones));
    yield "frame";
    const whole = new THREE.Group();
    for (const p of PARTS)
      if (!shells[p].empty) {
        whole.add(yield* shells[p].solid(m[p], ORDER[p]));
        yield "more";
      }
    yield* put(whole);
    if (grown.length) {
      let came: THREE.InstancedMesh[] | null = null;
      leaves(grown).then(
        (l) => {
          came = l;
        },
        (e) => {
          console.warn("no leaves", String(e));
          came = [];
        },
      );
      while (!came) yield "wait";
      for (const l of came as THREE.InstancedMesh[]) {
        yield* put(l);
        yield "frame";
      }
    }
    for (let k = 0; k < signs.length; k += NAMES) {
      const names = letters(signs.slice(k, k + NAMES));
      yield "frame";
      yield* put(names);
    }
    yield "frame";
    if (s === plan.stories[0]) yield* furnish();
  }
};
