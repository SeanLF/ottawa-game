import * as THREE from "three";
import { bleed } from "./pixels";
import { SIZE, TILES, type Tile } from "./tiles";

const FROM: Partial<Record<Tile, string>> = {
  broad: "linden-clump",
  elm: "elm-clump",
  petals: "bloom-clump",
  needle: "spruce-clump",
  creeper: "maple-clump",
  feather: "locust-clump",
};
type Pen = OffscreenCanvasRenderingContext2D;
const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const sheet = (): Pen => {
  const c = new OffscreenCanvas(SIZE, SIZE).getContext("2d", { willReadFrequently: true })!;
  c.lineCap = "round";
  return c;
};
const blade = (c: Pen, x: number, lean: number, tall: number, wide: number, droop: number, colour: string) => {
  const y = SIZE * 0.995,
    tx = x + lean,
    ty = y - tall,
    mx = x + lean * 0.22,
    my = y - tall * (0.72 + droop * 0.3),
    nx = wide / 2;
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(x - nx, y);
  c.quadraticCurveTo(mx - nx, my, tx, ty + tall * droop);
  c.quadraticCurveTo(mx + nx, my, x + nx, y);
  c.fill();
};
const green = (r: () => number, l = 1) =>
  `rgb(${(70 + 50 * r()) * l}, ${(104 + 46 * r()) * l}, ${(44 + 26 * r()) * l})`;
const draw: Partial<Record<Tile, (c: Pen, sheets: Map<Tile, OffscreenCanvas>) => void>> = {
  cedar: (c) => {
    const r = lots(5),
      spray = new OffscreenCanvas(190, 240),
      g = spray.getContext("2d")!;
    g.lineCap = "round";
    const frond = (x: number, y: number, a: number, long: number, deep: number) => {
      for (let k = 0; k < 7; k += 1) {
        const nx = x + (Math.sin(a) * long) / 7,
          ny = y - (Math.cos(a) * long) / 7,
          l = 0.72 + 0.5 * r();
        g.strokeStyle = `rgb(${66 * l}, ${100 * l}, ${50 * l})`;
        g.lineWidth = deep ? 6 - k * 0.4 : 5;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        x = nx;
        y = ny;
        a += (r() - 0.5) * 0.16;
        if (deep) for (const s of [-1, 1]) frond(x, y, a + s * (0.62 + 0.2 * r()), long * (0.5 - k * 0.052), deep - 1);
      }
    };
    frond(95, 236, 0, 205, 2);
    for (let k = 0; k < 34; k += 1) {
      const s = 0.62 + 0.4 * r(),
        a = r() * 6.283,
        d = Math.sqrt(r()) * 170;
      c.save();
      c.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d);
      c.rotate((r() - 0.5) * 1.5);
      c.scale(s, s);
      c.filter = `brightness(${0.55 + (0.55 * k) / 34})`;
      c.drawImage(spray, -95, -120);
      c.restore();
    }
  },
  plume: (c) => {
    const r = lots(23);
    for (let k = 0; k < 150; k += 1) {
      const u = r() * 2 - 1,
        tall = SIZE * (0.42 + 0.3 * r()) * (1 - 0.35 * Math.abs(u));
      blade(
        c,
        256 + u * 34,
        u * 190 + (r() - 0.5) * 60,
        tall,
        5 + 3 * r(),
        0.12 + 0.3 * Math.abs(u),
        green(r, 0.55 + (0.6 * k) / 150),
      );
    }
    for (let k = 0; k < 17; k += 1) {
      const u = ((k + r()) / 17) * 2 - 1,
        x = 256 + u * 26,
        tx = 256 + u * 150 + (r() - 0.5) * 16,
        ty = SIZE * (0.05 + 0.13 * r() + 0.12 * u * u),
        l = 0.86 + 0.28 * r();
      c.strokeStyle = `rgb(${168 * l}, ${148 * l}, ${98 * l})`;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x, SIZE);
      c.quadraticCurveTo(x + (tx - x) * 0.3, SIZE * 0.5, tx, ty + 90);
      c.stroke();
      for (let q = 0; q < 90; q += 1) {
        const t = q / 90,
          w = 13 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) + 2,
          px = tx + (tx - 256) * 0.1 * (0.4 - t),
          py = ty + t * 104,
          g = 0.8 + 0.42 * r();
        c.strokeStyle = `rgb(${196 * g}, ${172 * g}, ${126 * g})`;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(px, py + 8);
        c.lineTo(px + (r() - 0.5) * 2 * w, py - 7);
        c.stroke();
      }
    }
  },
  reed: (c) => {
    const r = lots(31);
    for (let k = 0; k < 64; k += 1) {
      const u = r() * 2 - 1,
        x = 256 + u * 165;
      blade(
        c,
        x,
        u * 46 + (r() - 0.5) * 70,
        SIZE * (0.55 + 0.4 * r()),
        9 + 5 * r(),
        0.03 + 0.1 * r(),
        green(r, 0.6 + (0.5 * k) / 64),
      );
    }
    for (let k = 0; k < 9; k += 1) {
      const x = 256 + ((k / 8) * 2 - 1) * 140 + (r() - 0.5) * 20,
        top = SIZE * (0.06 + 0.2 * r()),
        l = 0.8 + 0.4 * r();
      c.strokeStyle = `rgb(${150 * l}, ${138 * l}, ${86 * l})`;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x, SIZE);
      c.lineTo(x + 6, top);
      c.stroke();
      c.strokeStyle = `rgb(${104 * l}, ${66 * l}, ${38 * l})`;
      c.lineWidth = 15;
      c.beginPath();
      c.moveTo(x + 5, top + 78);
      c.lineTo(x + 6, top + 26);
      c.stroke();
    }
  },
  heads: (c, sheets) => {
    c.drawImage(sheets.get("broad")!, 0, 0);
    puffs(c, lots(47), 17, 40, 1);
  },
  dry: (c) => {
    const r = lots(53);
    for (let k = 0; k < 12; k += 1) {
      const x = 256 + (r() - 0.5) * 330,
        y = 70 + r() * 250,
        l = 0.8 + 0.4 * r();
      c.strokeStyle = `rgb(${112 * l}, ${84 * l}, ${58 * l})`;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(256 + (x - 256) * 0.35, SIZE);
      c.quadraticCurveTo(256 + (x - 256) * 0.6, y + 130, x, y);
      c.stroke();
      head(c, r, x, y, 34 + 10 * r(), 0.86);
    }
  },
  twig: () => undefined,
  leafwall: (c, sheets) => wall(c, sheets.get("broad")!, 0.42, 150, 61, false),
  cedarwall: (c, sheets) => wall(c, sheets.get("cedar")!, 0.5, 110, 67, true),
};
const head = (c: Pen, r: () => number, x: number, y: number, size: number, light: number) => {
  for (let q = 0; q < 95; q += 1) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * size,
      l = (188 + 60 * r() - 62 * (d / size) ** 2 * (0.5 + 0.5 * Math.sin(a))) * light;
    c.fillStyle = `rgb(${l}, ${l * 0.985}, ${l * 0.95})`;
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.82, size * 0.13, 0, 6.3);
    c.fill();
  }
};
const puffs = (c: Pen, r: () => number, many: number, size: number, light: number) => {
  for (let k = 0; k < many; k += 1) {
    const a = k * 2.4,
      d = Math.sqrt((k + 0.5) / many) * 185;
    head(c, r, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, size * (0.75 + 0.45 * r()), light);
  }
};
const wall = (c: Pen, from: OffscreenCanvas, scale: number, many: number, seed: number, upright: boolean) => {
  const r = lots(seed),
    s = SIZE * scale;
  c.fillStyle = "rgb(28, 40, 18)";
  c.fillRect(0, 0, SIZE, SIZE);
  for (let k = 0; k < many; k += 1) {
    const x = r() * SIZE,
      y = r() * SIZE,
      turn = upright ? (r() - 0.5) * 0.7 : r() * 6.283;
    c.filter = `brightness(${0.5 + (0.55 * k) / many})`;
    for (const u of [-SIZE, 0, SIZE])
      for (const v of [-SIZE, 0, SIZE]) {
        if (x + u < -s || x + u > SIZE + s || y + v < -s || y + v > SIZE + s) continue;
        c.save();
        c.translate(x + u, y + v);
        c.rotate(turn);
        c.drawImage(from, -s / 2, -s / 2, s, s);
        c.restore();
      }
  }
  c.filter = "none";
};

const paint = async () => {
  const sheets = new Map<Tile, OffscreenCanvas>(),
    picture = (file: string) => new THREE.ImageLoader().loadAsync(`/trees/${file}.webp`),
    data = new Uint8Array(SIZE * SIZE * 4 * TILES.length);
  await Promise.all(
    TILES.map(async (name) => {
      if (FROM[name]) {
        const i = await picture(FROM[name]),
          c = sheet();
        c.drawImage(i, 0, 0, SIZE, SIZE);
        sheets.set(name, c.canvas);
      }
    }),
  );
  const twigs = await picture("twigs");
  for (const [k, name] of TILES.entries()) {
    const c = (sheets.get(name)?.getContext("2d", { willReadFrequently: true }) as Pen) ?? sheet();
    if (name === "twig") c.drawImage(twigs, twigs.width / 2, 0, twigs.width / 2, twigs.height, 0, 0, SIZE, SIZE);
    else draw[name]?.(c, sheets);
    sheets.set(name, c.canvas);
    const d = c.getImageData(0, 0, SIZE, SIZE).data;
    if (name === "twig")
      for (let q = 0; q < d.length; q += 4) {
        d[q + 3] = d[q];
        d[q] = d[q + 1] = d[q + 2] = 255;
      }
    bleed(d);
    data.set(d, k * SIZE * SIZE * 4);
  }
  return data;
};
Object.assign(window, { paint });
