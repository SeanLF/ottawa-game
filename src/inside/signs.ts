import * as THREE from "three";
import { oneDrawing } from "../draw/onecopy";
import { type Blueprint, heightOf } from "./blueprint.ts";
import type { Point } from "./plan.ts";
import { faceOf, PROUD } from "./shaft.ts";
import { nameOf } from "./stalls.ts";
import { PLATE, type Plate, platesOf } from "./sights.ts";

const PIXELS = 1024,
  CELLS = 4,
  WIDE = (PIXELS / CELLS) * 2,
  TALL = 128,
  LINE = '"Noto Sans", system-ui, sans-serif',
  TIP = 0.62,
  UP = 0.1,
  INTO = 0.1,
  THICK = 0.02,
  ARROW = { left: "\u2190", aside: "\u2196", ahead: "\u2191", veer: "\u2197", right: "\u2192" },
  /** A signpost: how wide, and the middle of its highest line. */ GUIDE = 1.26,
  EYES = 1.84;
export interface Sign {
  en: string;
  fr: string /** Its middle, the way it looks in the frame of the house, how far it is tipped back, and its size. */;
  at: [number, number, number];
  turn: number;
  tip: number;
  wide: number;
}
const TURN: Record<Plate["side"], number> = { front: 90, right: 180, back: -90, left: 0 };
/** All signs of a part of the hall: the plates under its clear windows, the name over the door of the elevator that he takes to get up, the boards across the doorways, and the signposts on the floor. */
const signsOf = (h: Omit<Blueprint, "looks">): Sign[] => {
  const rooms = h.rooms.filter(
      (r) =>
        h.levels.find((l) => l.level === r.level)?.clear !== undefined &&
        h.windows.some((w) => w.room === r.id && w.clear),
    ),
    plates = rooms.flatMap((r) =>
      platesOf(h, r).map((p): Sign => {
        const [x0, y0, x1, y1] = r.box,
          sill = h.windows.find((w) => w.room === r.id && w.clear)?.sill ?? 1,
          z = heightOf(h, r.level) + sill + UP,
          spot: Record<Plate["side"], Point> = {
            front: [p.along, y0 + INTO],
            right: [x1 - INTO, p.along],
            back: [p.along, y1 - INTO],
            left: [x0 + INTO, p.along],
          };
        return { en: p.en, fr: p.fr, at: [...spot[p.side], z], turn: TURN[p.side], tip: TIP, wide: PLATE };
      }),
    ),
    first = h.lift?.stops[0],
    face = first && h.levels.some((l) => l.level === first.level) ? faceOf(h, first.level) : null;
  const boards = h.boards.flatMap((b) =>
    [b, { ...b, ...b.back, turn: b.turn + 180 }].map((s): Sign => {
      const a = (s.turn * Math.PI) / 180;
      return {
        en: s.en,
        fr: s.fr,
        at: [s.at[0] + Math.cos(a) * THICK, s.at[1] + Math.sin(a) * THICK, heightOf(h, s.level) + s.up],
        turn: s.turn,
        tip: 0,
        wide: s.wide,
      };
    }),
  );
  const guides = h.guides.flatMap((p) =>
    p.lines.map((s, k): Sign => {
      const a = (p.turn * Math.PI) / 180,
        arrow = ARROW[s.to];
      return {
        en: s.to === "right" ? `${s.en} ${arrow}` : `${arrow} ${s.en}`,
        fr: s.fr,
        at: [
          p.at[0] + Math.cos(a) * THICK,
          p.at[1] + Math.sin(a) * THICK,
          heightOf(h, p.level) + EYES - (k * GUIDE * TALL) / WIDE,
        ],
        turn: p.turn,
        tip: 0,
        wide: GUIDE,
      };
    }),
  );
  const names = h.stalls
    .filter((s) => h.levels.some((l) => l.level === s.level))
    .flatMap((s): Sign[] => {
      const n = nameOf(s);
      return n
        ? [{ en: s.en, fr: s.fr, at: [...n.at, heightOf(h, s.level) + n.up], turn: s.turn, tip: 0, wide: n.wide }]
        : [];
    });
  const labels = h.labels
    .filter((s) => h.levels.some((l) => l.level === s.level))
    .map(
      (s): Sign => ({
        en: s.en,
        fr: s.fr,
        at: [...s.at, heightOf(h, s.level) + s.up],
        turn: s.turn,
        tip: 0,
        wide: s.wide,
      }),
    );
  return [
    ...plates,
    ...names,
    ...boards,
    ...guides,
    ...labels,
    ...(face && h.lift
      ? [
          {
            ...h.lift.sign,
            at: [face.x + PROUD, face.y, heightOf(h, first?.level ?? 1) + face.high + 0.66] as Sign["at"],
            turn: 0,
            tip: 0,
            wide: 1.5,
          },
        ]
      : []),
  ];
};
/** One picture with all signs of a hall, and one sheet that shows them where they hang. */
export const signs = (h: Omit<Blueprint, "looks">): THREE.Mesh | null => plates(signsOf(h));
/** White on dark wood, English over French. */
export const plates = (list: readonly Sign[]): THREE.Mesh | null => {
  const rows = Math.ceil(list.length / 2),
    high = THREE.MathUtils.ceilPowerOfTwo(rows * TALL);
  if (!list.length) return null;
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    at: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    m = new THREE.Matrix4(),
    tip = new THREE.Matrix4(),
    v = new THREE.Vector3();
  if (!g) throw new Error("no canvas for the signs");
  Object.assign(c, { width: PIXELS, height: high });
  g.fillStyle = "#2b2420";
  g.fillRect(0, 0, PIXELS, high);
  g.fillStyle = "#fbf6ec";
  g.textAlign = "center";
  list.forEach((s, k) => {
    const x = (k % 2) * WIDE,
      y = Math.floor(k / 2) * TALL,
      tall = (s.wide * TALL) / WIDE;
    const line = (text: string, weight: number, size: number, up: number): void => {
      g.font = `${weight} ${size}px ${LINE}`;
      g.fillText(text, x + WIDE / 2, y + up, WIDE - 28);
    };
    line(s.en, 600, 46, s.en === s.fr ? 80 : 58);
    if (s.en !== s.fr) line(s.fr, 400, 36, 104);
    m.makeRotationY((s.turn * Math.PI) / 180 + Math.PI / 2)
      .multiply(tip.makeRotationX(-s.tip))
      .setPosition(s.at[0], s.at[2], -s.at[1]);
    for (const [a, b] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      v.set(a * s.wide, b * tall, 0).applyMatrix4(m);
      at.push(v.x, v.y, v.z);
      uv.push((x + (a + 0.5) * WIDE) / PIXELS, 1 - (y + (0.5 - b) * TALL) / high);
    }
    index.push(4 * k, 4 * k + 1, 4 * k + 2, 4 * k, 4 * k + 2, 4 * k + 3);
  });
  const sheet = new THREE.BufferGeometry(),
    map = oneDrawing(new THREE.CanvasTexture(c));
  sheet.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  sheet.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  sheet.setIndex(index);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
};
