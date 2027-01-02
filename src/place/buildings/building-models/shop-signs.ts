import * as THREE from "three";
import { CELL } from "../../../base/core/runtime-globals.ts";
import { roomOf } from "../../../base/design/shops.ts";
import { oneDrawing } from "../../../base/drawing/free-after-upload.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { bright as mayShine } from "../cyberpunk/quiet-zones.ts";
import told from "./shop-signs.json" with { type: "json" };
import { type Board, hung, inkOn, lettered, type Tint, usual } from "./signboard.ts";

export type Sign = [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  base: number,
  top: number,
  name: string,
  sort: string,
];
interface Holder {
  i: number;
  j: number;
  signs?: Sign[];
  titles?: Sign[];
  sign: THREE.Mesh | null;
  group: THREE.Group;
}
export interface Fronts {
  at: At;
  boards: (i: number, j: number) => readonly Board[] | null;
}
type Spot = [x: number, y: number, z: number];
type At = (x: number, y: number) => boolean;
const NEAR = 190,
  LONG = 512,
  HIGH = 64,
  ACROSS = 4;
const count = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 31 + (c.codePointAt(0) ?? 0)) % 99991;
  return h;
};
const OLD = "1890";
export const toneOf = (name: string): number => count(name) % 97;
export const styleOf = (sort: string, name: string) => {
  const kind = sort.split("/").pop() ?? "",
    fits = told.filter((s) => (kind.startsWith(OLD) ? s.for.includes(OLD) : s.for.some((w) => w && kind.includes(w))));
  return fits[count(name) % (fits.length || 1)] ?? told[told.length - 1];
};
const material = named("sign", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55 }));
export const draw = (list: Sign[]) => {
  const canvas = document.createElement("canvas"),
    tall = Math.ceil(list.length / ACROSS) * HIGH,
    ink: { from: number; low: number; wide: number; tall: number }[] = [];
  canvas.width = LONG * ACROSS;
  canvas.height = tall;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, tall);
  g.fillStyle = "#fff";
  list.forEach(([, , , , , , name, sort], k) => {
    const s = styleOf(sort, name),
      text = s.case === "upper" ? name.toUpperCase() : name;
    g.font = s.font;
    const usual = g.measureText("Hg"),
      m = g.measureText(text),
      up = Math.min(HIGH - 16, Math.max(usual.actualBoundingBoxAscent, m.actualBoundingBoxAscent)),
      down = Math.min(16, Math.max(usual.actualBoundingBoxDescent, m.actualBoundingBoxDescent)),
      wide = Math.min(m.width, LONG - 12),
      x = (k % ACROSS) * LONG + 6,
      y = Math.floor(k / ACROSS) * HIGH + (HIGH - up - down) / 2;
    g.fillText(text, x, y + up, LONG - 12);
    ink.push({ from: x, low: y, wide, tall: up + down });
  });
  const t = oneDrawing(new THREE.CanvasTexture(canvas));
  t.format = THREE.RedFormat;
  t.anisotropy = 8;
  t.flipY = false;
  return { t, ink, ends: ink.map((i) => i.wide + 12), tall };
};
const build = (list: Sign[], fronts: Fronts, boards: readonly Board[]) => {
  const { t, ink: letters, tall } = draw(list),
    places = hung(list, boards),
    at: number[] = [],
    up: number[] = [],
    board: number[] = [],
    ink: number[] = [],
    cell: number[] = [],
    tube: number[] = [],
    index: number[] = [];
  let tone = 0;
  const quad = (p: Spot[], n: Spot, look: [number, number, number][], b: number[], i: number[]) => {
    const o = at.length / 3;
    p.forEach(([x, y, z], k) => {
      at.push(x, z, -y);
      up.push(n[0], n[2], -n[1]);
      board.push(...b);
      ink.push(...i);
      cell.push(...look[k]);
      tube.push(tone);
    });
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  list.forEach(([ax, ay, bx, by, base, top, name, sort], k) => {
    const s = styleOf(sort, name),
      read = fronts.at((ax + bx) / 2, (ay + by) / 2),
      b = places[k] ?? (read ? null : usual([ax, ay, bx, by], base, top)),
      t0 = letters[k],
      own = s.board as unknown as Tint,
      trade = s.ink as unknown as Tint,
      l = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / l,
      uy = (by - ay) / l,
      nx = uy,
      ny = -ux;
    const none: [number, number, number][] = [
        [0, 0, 0],
        [1, 0, 0],
        [1, 1, 0],
        [0, 1, 0],
      ],
      PAD = 3,
      cut = (x: number, y: number): [number, number, number] => [
        x / (LONG * ACROSS),
        y / tall,
        1 + roomOf(sort, name) / 16,
      ],
      x0 = t0.from - PAD,
      x1 = t0.from + t0.wide + PAD,
      y0 = t0.low - PAD,
      y1 = t0.low + t0.tall + PAD,
      look = [cut(x0, y1), cut(x1, y1), cut(x1, y0), cut(x0, y0)];
    tone = mayShine((ax + bx) / 2, (ay + by) / 2) ? toneOf(name) : -1;
    if (b) {
      const long = Math.hypot(b.bx - b.ax, b.by - b.ay),
        p = (u: number, out: number, z: number): Spot => [b.ax + ux * u + nx * out, b.ay + uy * u + ny * out, z],
        n: Spot = [nx, ny, 0],
        tint = b.tint ?? own,
        ink = [...inkOn(tint, trade)],
        size = lettered(long, b.high - b.low, t0),
        more = 1 + (2 * PAD) / t0.wide,
        w = (size.wide * more) / 2,
        h = (size.tall * (1 + (2 * PAD) / t0.tall)) / 2,
        c = (b.low + b.high) / 2,
        mid = long / 2;
      if (!b.tint) {
        quad(
          [p(0, b.out, b.low), p(long, b.out, b.low), p(long, b.out, b.high), p(0, b.out, b.high)],
          n,
          none,
          [...own],
          ink,
        );
        quad(
          [p(0, 0, b.high), p(long, 0, b.high), p(long, b.out, b.high), p(0, b.out, b.high)],
          [0, 0, 1],
          none,
          [...own],
          ink,
        );
      }
      quad(
        [
          p(mid - w, b.out + 0.012, c - h),
          p(mid + w, b.out + 0.012, c - h),
          p(mid + w, b.out + 0.012, c + h),
          p(mid - w, b.out + 0.012, c + h),
        ],
        n,
        look,
        [...tint],
        ink,
      );
      if (s.awning && !read && count(name) % 5 < 2 && l > 3) {
        const out = 1.25,
          lip = b.low - 0.72,
          a = b.low - 0.06;
        quad(
          [p(0.05, out, lip), p(long - 0.05, out, lip), p(long - 0.05, 0.08, a), p(0.05, 0.08, a)],
          [nx * 0.5, ny * 0.5, 0.86],
          [
            [0, 0, -1],
            [l, 0, -1],
            [l, 1, -1],
            [0, 1, -1],
          ],
          s.awning,
          [0.8, 0.75, 0.64],
        );
        quad(
          [p(0.05, out, lip - 0.22), p(long - 0.05, out, lip - 0.22), p(long - 0.05, out, lip), p(0.05, out, lip)],
          n,
          [
            [0, 0, -1],
            [l, 0, -1],
            [l, 1, -1],
            [0, 1, -1],
          ],
          s.awning,
          [0.8, 0.75, 0.64],
        );
      }
      return;
    }
    const wide = 1.15,
      high = 0.5,
      z0 = base + 3.3,
      u = l * 0.5,
      size = lettered(wide, high, t0),
      half = (size.wide * (1 + (2 * PAD) / t0.wide)) / 2,
      h = (size.tall * (1 + (2 * PAD) / t0.tall)) / 2,
      ink = [...inkOn(own, trade)];
    for (const side of [-1, 1]) {
      const m: Spot = [ux * side, uy * side, 0],
        q = (o: number, z: number, more = 0): Spot => [
          ax + ux * (u + side * (0.03 + more)) + nx * o,
          ay + uy * (u + side * (0.03 + more)) + ny * o,
          z,
        ],
        mid = 0.25 + wide / 2,
        c = z0 + high / 2;
      quad(
        [
          q(mid - (side * wide) / 2, z0),
          q(mid + (side * wide) / 2, z0),
          q(mid + (side * wide) / 2, z0 + high),
          q(mid - (side * wide) / 2, z0 + high),
        ],
        m,
        none,
        [...own],
        ink,
      );
      quad(
        [
          q(mid - side * half, c - h, 0.006),
          q(mid + side * half, c - h, 0.006),
          q(mid + side * half, c + h, 0.006),
          q(mid - side * half, c + h, 0.006),
        ],
        m,
        look,
        [...own],
        ink,
      );
    }
    const p = (at1: number, out: number, z: number): Spot => [ax + ux * at1 + nx * out, ay + uy * at1 + ny * out, z];
    quad(
      [
        p(u - 0.02, 0, z0 + high + 0.03),
        p(u + 0.02, 0, z0 + high + 0.03),
        p(u + 0.02, 1.45, z0 + high + 0.03),
        p(u - 0.02, 1.45, z0 + high + 0.03),
      ],
      [0, 0, 1],
      none,
      [0.03, 0.03, 0.03],
      ink,
    );
  });
  const g = new THREE.BufferGeometry();
  for (const [n, a] of [
    ["position", at],
    ["normal", up],
    ["board", board],
    ["ink", ink],
    ["cell", cell],
  ] as const)
    g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute("tube", new THREE.Float32BufferAttribute(tube, 1));
  g.setIndex(index);
  const skin = material.clone();
  skin.userData.told = { names: { value: t } };
  const m = new THREE.Mesh(g, skin);
  m.castShadow = m.receiveShadow = true;
  m.userData.done = () => {
    t.dispose();
    g.dispose();
    m.material.dispose();
  };
  return m;
};
export const signs = (tile: Holder, x: number, y: number, covers: At, fronts: Fronts, shown = true) => {
  if (!tile.signs?.length && !tile.titles?.length) return;
  const far = Math.hypot(
    Math.max(tile.i * CELL - x, 0, x - (tile.i + 1) * CELL),
    Math.max(tile.j * CELL - y, 0, y - (tile.j + 1) * CELL),
  );
  if (tile.sign) tile.sign.visible = shown;
  if (!tile.sign && far < NEAR && shown) {
    const list = [...(tile.signs ?? []), ...(tile.titles ?? [])].filter(
      ([ax, ay, bx, by]) => !covers((ax + bx) / 2, (ay + by) / 2),
    );
    const boards = fronts.boards(tile.i, tile.j);
    if (!list.length || !boards) return;
    tile.sign = build(list, fronts, boards);
    tile.group.add(tile.sign);
  } else if (tile.sign && far > NEAR + 40) {
    tile.sign.removeFromParent();
    tile.sign.userData.done();
    tile.sign = null;
  }
};
