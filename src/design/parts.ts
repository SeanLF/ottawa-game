import * as THREE from "three";
import type { Placed } from "./compose";

export const W = 3.6,
  H = 3.3;
export const FRAME = 0,
  BOARD = 1,
  GLASS = 2,
  LEAF = 3,
  CLOTH = 4,
  PLASTER = 5,
  LAMP = 6,
  GOODS = 7,
  DECK = 8,
  STONE = 9;
/** From about 80 m a front is drawn plain: flat boards, panes and awnings, only the boxes and faces that show. Both forms lie in one buffer, the plain one first. */
const BOTH = 3,
  CLOSE = 1,
  PLAIN = 2;
/** The faces of a box that still show from far: its front, and the others where it stands out by half a metre. */
const shown = (wide: number, tall: number, deep: number) =>
  Math.min(wide, tall) < 0.075 && Math.max(wide, tall) < 3 && deep < 0.5 ? CLOSE : BOTH;
class Shape {
  at: number[] = [];
  up: number[] = [];
  uv: number[] = [];
  slot: number[] = [];
  index: number[] = [];
  plain: number[] = [];
  quad(p: number[][], n: number[], uv: number[][], slot: number, when = BOTH) {
    const o = this.slot.length;
    p.forEach((q, k) => {
      this.at.push(...q);
      this.up.push(...n);
      this.uv.push(...uv[k]);
      this.slot.push(slot);
    });
    for (const [list, form] of [
      [this.index, CLOSE],
      [this.plain, PLAIN],
    ] as const)
      if (when & form) list.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return this;
  }
  box(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    slot: number,
    back = false,
    when = shown(x1 - x0, y1 - y0, z1 - z0),
  ) {
    const X = x1 - x0,
      Y = y1 - y0,
      Z = z1 - z0,
      side = Z < 0.5 || Y < 0.12 ? CLOSE : when,
      lid = Z < 0.3 || X < 0.5 ? CLOSE : when,
      m = (a: number, b: number) => [
        [0, 0],
        [a, 0],
        [a, b],
        [0, b],
      ],
      r = (a: number, b: number) =>
        a >= b
          ? m(a, b)
          : [
              [0, 0],
              [0, a],
              [b, a],
              [b, 0],
            ];
    this.quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      r(X, Y),
      slot,
      when,
    );
    this.quad(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      [1, 0, 0],
      r(Z, Y),
      slot,
      side,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      [-1, 0, 0],
      r(Z, Y),
      slot,
      side,
    );
    this.quad(
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 1, 0],
      r(X, Z),
      slot,
      lid,
    );
    this.quad(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ],
      [0, -1, 0],
      r(X, Z),
      slot,
      Z < 0.5 ? CLOSE : lid,
    );
    if (back)
      this.quad(
        [
          [x1, y0, z0],
          [x0, y0, z0],
          [x0, y1, z0],
          [x1, y1, z0],
        ],
        [0, 0, -1],
        r(X, Y),
        slot,
      );
    return this;
  }
  boards(x0: number, x1: number, y0: number, y1: number, z: number, wide = 0.15) {
    const n = Math.max(1, Math.round((x1 - x0) / wide)),
      w = (x1 - x0) / n;
    this.quad(
      [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [0, x1 - x0],
        [y1 - y0, x1 - x0],
        [y1 - y0, 0],
      ],
      BOARD,
    );
    for (let k = 0; k <= n; k += 1) {
      const x = x0 + k * w;
      if (k % 2 === 0)
        this.box(Math.max(x0, x - 0.022), Math.min(x1, x + 0.022), y0, y1, z, z + 0.035, BOARD, false, CLOSE);
    }
    return this;
  }
  glass(x0: number, x1: number, y0: number, y1: number, z: number, panes = 2, bars: number[] = [], t = 0.055) {
    this.quad(
      [
        [x0, y0, z],
        [x1, y0, z],
        [x1, y1, z],
        [x0, y1, z],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GLASS,
    );
    this.quad(
      [
        [x0 - t, y0 - t, z - 0.02],
        [x1 + t, y0 - t, z - 0.02],
        [x1 + t, y1 + t, z - 0.02],
        [x0 - t, y1 + t, z - 0.02],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [x1 - x0, 0],
        [x1 - x0, y1 - y0],
        [0, y1 - y0],
      ],
      FRAME,
      PLAIN,
    );
    const f = z + 0.07,
      bar = (a: number, b: number, c: number, d: number, e: number) => this.box(a, b, c, d, z, e, FRAME, false, CLOSE);
    bar(x0 - t, x0 + t, y0 - t, y1 + t, f);
    bar(x1 - t, x1 + t, y0 - t, y1 + t, f);
    bar(x0, x1, y0 - t, y0 + t, f);
    bar(x0, x1, y1 - t, y1 + t, f);
    for (let k = 1; k < panes; k += 1) {
      const x = x0 + ((x1 - x0) * k) / panes;
      bar(x - 0.025, x + 0.025, y0, y1, f - 0.015);
    }
    for (const y of bars) bar(x0, x1, y - 0.025, y + 0.025, f - 0.015);
    return this;
  }
  frame(y1 = H, z1 = 0.2) {
    return this.box(-W / 2 - 0.09, -W / 2 + 0.09, 0, y1, 0, z1, FRAME).box(
      -W / 2,
      W / 2,
      y1 - 0.24,
      y1,
      0,
      z1 - 0.02,
      FRAME,
    );
  }
  leaves(
    x0: number,
    x1: number,
    y: number,
    z: number,
    count: number,
    size: number,
    hang: number,
    seed: number,
    climbs = y > 2.5,
  ) {
    let s = seed * 7919 + 13;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < count; k += 1) {
      const x = x0 + ((x1 - x0) * (k + r())) / count,
        q = size * (0.7 + 0.7 * r()),
        a = (r() - 0.5) * 2.4,
        down = hang && r() < 0.5,
        cy = down ? y - r() * hang : y + q * 0.3 * r(),
        cz = z + (r() - 0.4) * 0.22,
        c = (Math.cos(a) * q) / 2,
        d = (Math.sin(a) * q) / 2,
        lean = (r() - 0.3) * 0.5 * q;
      for (const [e, when] of k % 4
        ? [[1, CLOSE]]
        : [
            [1, CLOSE],
            [1.75, PLAIN],
          ])
        this.quad(
          [
            [x - c * e, cy - (q * e) / 2, cz - d * e],
            [x + c * e, cy - (q * e) / 2, cz + d * e],
            [x + c * e, cy + (q * e) / 2, cz + (d + lean) * e],
            [x - c * e, cy + (q * e) / 2, cz + (lean - d) * e],
          ],
          [Math.sin(a) * 0.3, 0.75, 0.6],
          climbs || down
            ? [
                [2, 0],
                [3, 0],
                [3, 1],
                [2, 1],
              ]
            : [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
          LEAF,
          when,
        );
    }
    return this;
  }
  planter(x0: number, x1: number, y: number, z: number, deep = 0.32, tall = 0.34) {
    return this.box(x0, x1, y, y + tall, z, z + deep, DECK);
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.up, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("slot", new THREE.Float32BufferAttribute(this.slot, 1));
    g.setIndex([...this.plain, ...this.index]);
    g.userData.plain = this.plain.length;
    return g;
  }
}
const L = -W / 2,
  R = W / 2,
  Z = 0.05;
const draw: Record<Placed["part"], (s: Shape, plants: boolean) => void> = {
  Window: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame()
      .glass(-1.05, 1.05, 0.95, 2.72, 0.1, 2, [2.2])
      .box(-1.2, 1.2, 0.82, 0.9, Z, 0.3, FRAME);
    if (p) s.planter(-1.05, 1.05, 0.56, 0.12).leaves(-1, 1, 0.95, 0.3, 16, 0.42, 0.5, 3);
  },
  Doors: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame()
      .glass(-1.3, 1.3, 0.12, 2.78, 0.1, 4, [2.25])
      .box(-1.5, 1.5, -0.1, 0.02, Z, 0.75, FRAME)
      .planter(-1.5, 1.5, 0.02, 0.42, 0.34, 0.62);
    if (p) s.leaves(-1.45, 1.45, 0.72, 0.62, 26, 0.44, 0.75, 5);
  },
  Loggia: (s, p) => {
    s.box(L, R, -0.1, 0.12, 0, 0.95, FRAME)
      .box(L, R, H - 0.3, H, 0, 0.95, FRAME)
      .box(L - 0.1, L + 0.1, 0, H, 0, 0.95, FRAME)
      .glass(L + 0.25, R - 0.25, 0.14, H - 0.45, Z, 3, [2.4])
      .box(-1.2, 0.3, 0.42, 0.5, 0.1, 0.55, DECK)
      .box(-1.15, -1.05, 0.12, 0.42, 0.15, 0.5, DECK)
      .box(0.15, 0.25, 0.12, 0.42, 0.15, 0.5, DECK)
      .planter(L + 0.1, R - 0.1, 0.12, 0.66, 0.28, 0.5);
    if (p)
      s.leaves(L + 0.2, R - 0.2, 0.68, 0.8, 24, 0.4, 0.5, 7).leaves(
        L + 0.2,
        R - 0.2,
        H - 0.28,
        0.92,
        18,
        0.34,
        0.95,
        11,
      );
  },
  Balcony: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame()
      .glass(-1.25, 1.25, 0.12, 2.78, 0.1, 3, [2.25])
      .box(L + 0.05, R - 0.05, -0.16, 0.02, 0, 1.35, DECK)
      .box(L + 0.05, R - 0.05, 0.02, 0.82, 1.24, 1.32, BOARD)
      .box(L + 0.05, L + 0.13, 0.02, 0.82, 0, 1.3, BOARD)
      .box(R - 0.13, R - 0.05, 0.02, 0.82, 0, 1.3, BOARD)
      .box(L, R, 0.82, 0.88, 1.0, 1.4, FRAME);
    if (p) s.leaves(L + 0.15, R - 0.15, 0.98, 1.24, 30, 0.44, 0.7, 13);
  },
  BowWindow: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame()
      .box(-1.35, 1.35, 0.28, 0.42, 0, 0.85, FRAME)
      .box(-1.45, 1.45, 2.78, 2.92, 0, 0.98, FRAME)
      .box(-1.35, 1.35, 0.42, 0.95, 0, 0.78, BOARD)
      .box(-1.35, -1.25, 0.9, 2.8, 0, 0.8, FRAME)
      .box(1.25, 1.35, 0.9, 2.8, 0, 0.8, FRAME)
      .glass(-1.22, 1.22, 0.98, 2.74, 0.74, 3, []);
    s.quad(
      [
        [1.3, 0.95, 0.76],
        [1.3, 0.95, 0.06],
        [1.3, 2.78, 0.06],
        [1.3, 2.78, 0.76],
      ],
      [1, 0, 0],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GLASS,
    ).quad(
      [
        [-1.3, 0.95, 0.06],
        [-1.3, 0.95, 0.76],
        [-1.3, 2.78, 0.76],
        [-1.3, 2.78, 0.06],
      ],
      [-1, 0, 0],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GLASS,
    );
    if (p) s.leaves(-1.35, 1.35, 2.98, 0.6, 20, 0.36, 0.4, 17);
  },
  Louvre: (s) => {
    s.glass(L + 0.2, R - 0.2, 0.2, H - 0.4, Z, 3, []).frame(H, 0.36);
    for (let k = 0; k < 13; k += 1) {
      const y = 0.24 + k * 0.215;
      s.box(L + 0.1, k % 5 === 3 ? 0.4 : R - 0.1, y, y + 0.045, 0.2, 0.36, BOARD);
    }
  },
  GreenWall: (s) => {
    s.boards(L, R, 0, H, Z).frame();
    for (let k = 0; k < 5; k += 1) s.box(L + 0.35 + k * 0.72, L + 0.39 + k * 0.72, 0, H, 0.16, 0.2, DECK);
    for (let k = 0; k < 6; k += 1) s.leaves(L + 0.1, R - 0.1, 0.3 + k * 0.55, 0.24, 17, 0.5, 0.25, 19 + k, true);
  },
  Boards: (s, p) => {
    s.boards(L, R, 0, H, Z).frame().glass(-0.45, 0.45, 1.15, 2.55, 0.1, 1, [2.05]);
    if (p) s.planter(-0.5, 0.5, 0.78, 0.12, 0.26, 0.28).leaves(-0.45, 0.45, 1.1, 0.26, 9, 0.36, 0.45, 29);
  },
  Shopfront: (s, p) => {
    s.frame(H, 0.3)
      .box(L, R, 0, 0.5, 0, 0.24, FRAME)
      .box(L + 0.12, R - 0.12, 0.1, 0.42, 0.24, 0.27, BOARD)
      .glass(L + 0.2, R - 0.2, 0.55, 2.15, 0.1, 3, [])
      .glass(L + 0.2, R - 0.2, 2.24, 2.62, 0.1, 9, [])
      .box(L, R, 2.7, H - 0.02, 0, 0.34, FRAME);
    s.quad(
      [
        [L + 0.1, 2.12, 1.25],
        [R - 0.1, 2.12, 1.25],
        [R - 0.1, 2.72, 0.32],
        [L + 0.1, 2.72, 0.32],
      ],
      [0, 0.84, 0.54],
      [
        [0, 0],
        [W, 0],
        [W, 1.1],
        [0, 1.1],
      ],
      CLOTH,
    ).quad(
      [
        [L + 0.1, 1.94, 1.26],
        [R - 0.1, 1.94, 1.26],
        [R - 0.1, 2.12, 1.25],
        [L + 0.1, 2.12, 1.25],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [W, 0],
        [W, 0.2],
        [0, 0.2],
      ],
      CLOTH,
    );
    s.box(-1.4, 0.2, 0.42, 0.48, 0.3, 0.85, DECK)
      .box(-1.4, -1.32, 0, 0.42, 0.35, 0.8, DECK)
      .box(0.12, 0.2, 0, 0.42, 0.35, 0.8, DECK);
    for (let k = 0; k < 4; k += 1) s.box(-1.36 + k * 0.39, -1.02 + k * 0.39, 0.48, 0.66, 0.36, 0.8, GOODS);
    if (p) s.planter(0.75, 1.55, 0, 0.35, 0.4, 0.42).leaves(0.78, 1.5, 0.62, 0.55, 12, 0.5, 0.2, 31);
  },
  Entrance: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame(H, 0.3)
      .box(-0.75, 0.75, 0, 2.5, 0.08, 0.2, FRAME)
      .box(-0.55, 0.55, 0.03, 2.05, 0.2, 0.25, DECK)
      .quad(
        [
          [-0.32, 0.95, 0.26],
          [0.32, 0.95, 0.26],
          [0.32, 1.85, 0.26],
          [-0.32, 1.85, 0.26],
        ],
        [0, 0, 1],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        GLASS,
      )
      .box(-1.05, 1.05, 2.55, 2.66, 0, 1.15, FRAME)
      .box(-0.95, 0.95, 2.47, 2.55, 0.9, 1.0, FRAME)
      .box(-0.9, 0.9, -0.05, 0.05, 0.1, 0.9, DECK)
      .box(0.88, 1.06, 1.85, 2.13, 0.22, 0.4, LAMP)
      .box(0.85, 1.09, 2.13, 2.18, 0.18, 0.44, FRAME);
    if (p)
      s.planter(-1.6, -0.95, 0, 0.25, 0.42, 0.45)
        .leaves(-1.58, -0.97, 0.75, 0.46, 14, 0.5, 0, 37)
        .leaves(-1.0, 1.0, 2.74, 0.8, 14, 0.34, 0.4, 38);
  },
  Arcade: (s, p) => {
    s.glass(L + 0.15, R - 0.15, 0.5, 2.6, Z, 3, [2.1])
      .box(L, R, 0, 0.45, 0, 0.12, BOARD)
      .box(L, R, H - 0.32, H, 0, 1.75, FRAME)
      .box(L - 0.13, L + 0.13, 0, H, 1.45, 1.71, FRAME);
    for (const g of [-1, 1])
      for (let k = 0; k < 4; k += 1) {
        const a = k / 4,
          x = g * (R - 0.1 - a * a * 1.3),
          y = 1.9 + a * 1.15;
        s.box(Math.min(x, x - g * 0.45), Math.max(x, x - g * 0.45), y, y + 0.32, 1.5, 1.66, FRAME);
      }
    s.box(-1.1, 0.7, 0.42, 0.49, 0.16, 0.6, DECK)
      .box(-1.05, -0.95, 0, 0.42, 0.2, 0.56, DECK)
      .box(0.55, 0.65, 0, 0.42, 0.2, 0.56, DECK);
    if (p) s.leaves(L, R, H - 0.1, 1.74, 24, 0.38, 0.75, 41);
  },
  Seat: (s, p) => {
    s.boards(L, R, 0, H, Z)
      .frame()
      .glass(-1.3, 0.9, 0.95, 2.6, 0.1, 3, [2.1])
      .box(-1.45, 1.0, 0.42, 0.52, 0.05, 0.62, DECK)
      .box(-1.4, -1.28, 0, 0.42, 0.1, 0.56, DECK)
      .box(0.82, 0.94, 0, 0.42, 0.1, 0.56, DECK)
      .planter(1.08, 1.7, 0, 0.08, 0.5, 0.55);
    if (p) s.leaves(1.1, 1.68, 0.9, 0.34, 14, 0.55, 0.1, 43);
  },
  Eave: (s, p) => {
    s.box(L, R, -0.12, 0.06, -0.3, 1, FRAME, true).box(L, R, 0.06, 0.34, 0.72, 1.0, DECK);
    for (let k = 0; k < 5; k += 1) {
      const x = L + 0.36 + k * 0.72;
      s.box(x - 0.05, x + 0.05, -0.3, -0.12, 0, 0.92, FRAME);
    }
    if (p) s.leaves(L, R, 0.42, 0.9, 26, 0.46, 0.6, 47);
  },
  Arch: (s, p) => {
    s.glass(L + 0.2, R - 0.2, 0.5, 2.7, Z, 4, [2.2])
      .box(L, R, 0, 0.45, 0, 0.12, BOARD)
      .box(L - 0.26, L + 0.26, 0, 0.7, 1.35, 1.95, STONE)
      .box(R - 0.26, R + 0.26, 0, 0.7, 1.35, 1.95, STONE)
      .box(L - 0.18, L + 0.18, 0.7, 1.55, 1.42, 1.86, FRAME)
      .box(R - 0.18, R + 0.18, 0.7, 1.55, 1.42, 1.86, FRAME)
      .box(L, R, H - 0.18, H, 0, 1.9, FRAME);
    const n = 14,
      r = R - 0.18,
      ry = H - 0.45 - 1.55,
      on = (a: number, q: number) => [Math.cos(a) * r * q, 1.55 + Math.sin(a) * ry * q];
    for (let k = 0; k < n; k += 1) {
      const a = (Math.PI * k) / n,
        b = (Math.PI * (k + 1)) / n,
        [x0, y0] = on(a, 1),
        [x1, y1] = on(b, 1),
        t0 = H - 0.1,
        l = 0.4 * k;
      s.quad(
        [
          [x1, y1, 1.82],
          [x0, y0, 1.82],
          [x0, t0, 1.82],
          [x1, t0, 1.82],
        ],
        [0, 0, 1],
        [
          [0, x1],
          [0, x0],
          [t0 - y0, x0],
          [t0 - y1, x1],
        ],
        BOARD,
      );
      s.quad(
        [
          [x0, y0, 1.86],
          [x1, y1, 1.86],
          [x1, y1, 1.44],
          [x0, y0, 1.44],
        ],
        [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0],
        [
          [l, 0],
          [l + 0.4, 0],
          [l + 0.4, 0.42],
          [l, 0.42],
        ],
        FRAME,
      );
      const [u0, v0] = on(a, 1.09),
        [u1, v1] = on(b, 1.09);
      s.quad(
        [
          [x1, y1, 1.86],
          [x0, y0, 1.86],
          [u0, v0, 1.86],
          [u1, v1, 1.86],
        ],
        [0, 0, 1],
        [
          [l + 0.4, 0],
          [l, 0],
          [l, 0.2],
          [l + 0.4, 0.2],
        ],
        FRAME,
      );
    }
    s.box(-1.2, 1.2, 0.42, 0.5, 0.14, 0.6, DECK)
      .box(-1.1, -1.0, 0, 0.42, 0.18, 0.56, DECK)
      .box(1.0, 1.1, 0, 0.42, 0.18, 0.56, DECK);
    if (p) s.leaves(L, R, H - 0.02, 1.86, 24, 0.36, 0.6, 51);
  },
  Mural: (s, p) => {
    s.frame(H, 0.2)
      .quad(
        [
          [L, 0, Z],
          [R, 0, Z],
          [R, H, Z],
          [L, H, Z],
        ],
        [0, 0, 1],
        [
          [0, 0],
          [W, 0],
          [W, H],
          [0, H],
        ],
        PLASTER,
      )
      .glass(0.55, 1.3, 1.5, 2.6, 0.08, 1, [2.15]);
    if (p) s.planter(L + 0.15, R - 0.15, 0, 0.1, 0.34, 0.3).leaves(L + 0.2, R - 0.2, 0.5, 0.3, 18, 0.42, 0.15, 53);
  },
  Gable: (s, p) => {
    const t = H,
      a = W * 0.27,
      slope = t / (W / 2),
      high = (x: number) => (W / 2 - Math.abs(x)) * slope - 0.62;
    s.quad(
      [
        [-a, 0.42, 0.06],
        [a, 0.42, 0.06],
        [a, high(a), 0.06],
        [0, high(0), 0.06],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [1, 0],
        [1, 0.4],
        [0.5, 1],
      ],
      GLASS,
    ).quad(
      [
        [-a, 0.42, 0.06],
        [0, high(0), 0.06],
        [0, high(0), 0.06],
        [-a, high(-a), 0.06],
      ],
      [0, 0, 1],
      [
        [0, 0],
        [0.5, 1],
        [0.5, 1],
        [0, 0.4],
      ],
      GLASS,
    );
    for (const x of [-a, -a / 3, a / 3, a]) s.box(x - 0.024, x + 0.024, 0.42, high(x), 0.05, 0.15, FRAME);
    s.box(-a - 0.06, a + 0.06, 0.32, 0.44, 0.04, 0.24, FRAME).box(
      -a,
      a,
      high(a) - 0.05,
      high(a) + 0.03,
      0.05,
      0.13,
      FRAME,
    );
    for (const g of [-1, 1])
      s.quad(
        [
          [g * a, high(a) - 0.04, 0.14],
          [0, high(0) - 0.05, 0.14],
          [0, high(0) + 0.07, 0.14],
          [g * a, high(a) + 0.08, 0.14],
        ],
        [0, 0, 1],
        [
          [0, 0],
          [1, 0],
          [1, 0.1],
          [0, 0.1],
        ],
        FRAME,
      );
    if (p) s.planter(-a, a, 0.06, 0.12, 0.26, 0.28).leaves(-a, a, 0.42, 0.3, 16, 0.4, 0.4, 57);
  },
};
const made = new Map<string, THREE.InstancedBufferGeometry>();
export const shape = (part: Placed["part"], plants: boolean) => {
  const key = `${part}${plants ? "+" : ""}`,
    had = made.get(key);
  if (had) return had;
  const s = new Shape();
  draw[part](s, plants);
  const g = s.geometry();
  made.set(key, g);
  return g;
};
