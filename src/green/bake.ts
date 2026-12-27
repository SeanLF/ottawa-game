import * as THREE from "three";
import { Tree } from "@dgreenheck/ez-tree";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { FRAMES, KINDS, type Kind, type Shape } from "./kinds";

type Leaf = [number, number, number, number, number, number];
type Options = Tree["options"];
type Branch = Parameters<Tree["generateBranch"]>[0];
interface Twig {
  file: string;
  leaves?: Leaf[];
  pairs?: number;
  long?: number;
  angle?: number;
  spread?: number;
  blossom?: number;
  hang?: boolean;
}
interface Recipe {
  preset: string;
  twig: Twig;
  bark: string;
  cards: number;
  big: number;
  upright?: boolean;
  edit: (o: Options) => void;
  also?: (o: Options) => void;
}

const assets = "/node_modules/@dgreenheck/ez-tree/src/lib/assets",
  raw = "/src/green/raw";
const levels = (...v: number[]) => Object.fromEntries(v.map((x, k) => [k, x])),
  after = (...v: number[]) => Object.fromEntries(v.map((x, k) => [k + 1, x]));
const ovate: Leaf[] = [
  [65.6, 25.2, 204.5, 291.2, 140.9, 290.6],
  [224.4, 26.4, 372.7, 296.5, 301.2, 295.9],
  [387.3, 36.9, 544.3, 280.7, 463.9, 280.1],
  [404.3, 329.3, 541.4, 571.9, 455.9, 571.3],
];
type Baked = Kind | "bush";
const recipes: Record<Baked, Recipe> = {
  bush: {
    preset: "Bush 2",
    bark: "oak",
    cards: 60,
    big: 1.0,
    twig: { file: `${raw}/linden.webp`, pairs: 6, long: 0.155, angle: 0.95, leaves: ovate },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        levels: 2,
        children: levels(11, 4),
        angle: after(52, 42),
        start: after(0, 0.12),
        length: levels(0.1, 10.5, 5.5),
        sections: levels(1, 3, 1),
        segments: levels(3, 3, 3),
        gnarliness: levels(0.05, 0.14, 0.12),
        radius: levels(0.6, 0.34, 0.6),
      });
      branch.force.strength = 0.03;
      Object.assign(leaves, { billboard: "single", count: 4, size: 3.95, sizeVariance: 0.35, angle: 50, start: 0 });
    },
    also: (o) => {
      o.seed += 71;
      Object.assign(o.branch, { children: levels(8, 5), angle: after(20, 46), length: levels(0.1, 13.5, 5.5) });
    },
  },
  maple: {
    preset: "Ash Medium",
    bark: "oak",
    cards: 190,
    big: 1.14,
    twig: {
      file: `${raw}/maple.webp`,
      pairs: 5,
      long: 0.19,
      angle: 0.95,
      leaves: [
        [37, 20, 285, 280, 128, 275],
        [338, 20, 545, 275, 447, 272],
        [40, 295, 268, 590, 168, 588],
        [358, 295, 545, 585, 427, 580],
      ],
    },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(11, 6, 3),
        angle: after(54, 50, 46),
        start: after(0.4, 0.2, 0),
        length: levels(29, 20, 9, 4.5),
        sections: levels(10, 6, 4, 2),
        segments: levels(10, 5, 3, 3),
      });
      branch.force.strength = 0.014;
      branch.radius[0] = 1.35;
      Object.assign(leaves, { count: 8, size: 3, sizeVariance: 0.35, angle: 55 });
    },
  },
  oak: {
    preset: "Oak Medium",
    bark: "oak",
    cards: 200,
    big: 1.14,
    twig: { file: `${assets}/leaves/oak_color.png` },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(9, 6, 3),
        angle: after(60, 46, 42),
        start: after(0.5, 0.2, 0),
        length: levels(22, 19, 9, 6),
        gnarliness: levels(0.05, 0.1, 0.12, 0.09),
      });
      branch.force.strength = 0.02;
      branch.segments[0] = 10;
      Object.assign(leaves, { count: 10, size: 3.2, sizeVariance: 0.4 });
    },
  },
  linden: {
    preset: "Ash Medium",
    bark: "willow",
    cards: 190,
    big: 1.1,
    twig: { file: `${raw}/linden.webp`, pairs: 6, long: 0.155, angle: 0.95, leaves: ovate },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(24, 5, 2),
        angle: after(56, 46, 40),
        start: after(0.3, 0.15, 0),
        length: levels(38, 13, 8, 4),
        sections: levels(12, 5, 3, 2),
        segments: levels(10, 4, 3, 3),
        gnarliness: levels(0.03, 0.12, 0.12, 0.05),
      });
      branch.force.strength = 0.012;
      branch.radius[0] = 1.25;
      Object.assign(leaves, { count: 7, size: 2.7, sizeVariance: 0.3, angle: 50 });
    },
  },
  locust: {
    preset: "Ash Small",
    bark: "willow",
    cards: 150,
    big: 1.1,
    twig: { file: `${assets}/leaves/ash_color.png` },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(11, 5, 3),
        angle: after(50, 56, 60),
        start: after(0.38, 0.2, 0),
        length: levels(22, 13, 6, 4),
        sections: levels(10, 6, 4, 3),
        segments: levels(8, 4, 3, 3),
      });
      Object.assign(leaves, { count: 16, size: 2.7, sizeVariance: 0.4 });
    },
  },
  elm: {
    preset: "Ash Medium",
    bark: "oak",
    cards: 200,
    big: 1.1,
    twig: {
      file: `${raw}/elm.webp`,
      pairs: 7,
      long: 0.13,
      angle: 0.9,
      leaves: [
        [454.1, 45.7, 587.7, 500.4, 525.9, 499.2],
        [267.8, 63.3, 400.8, 477, 345.1, 475.8],
      ],
    },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(8, 6, 3),
        angle: after(34, 48, 60),
        start: after(0.45, 0.35, 0.1),
        length: levels(17, 27, 13, 6),
        sections: levels(7, 8, 5, 3),
        segments: levels(10, 5, 3, 3),
        gnarliness: levels(0.02, 0.1, 0.12, 0.08),
      });
      branch.force.strength = -0.004;
      branch.radius[0] = 1.5;
      Object.assign(leaves, { count: 9, size: 2.9, sizeVariance: 0.35, angle: 45 });
    },
  },
  birch: {
    preset: "Aspen Medium",
    bark: "birch",
    cards: 150,
    big: 1.06,
    twig: {
      file: `${raw}/birch.webp`,
      pairs: 6,
      long: 0.125,
      angle: 0.85,
      spread: 0.34,
      leaves: [
        [37, 34, 152, 298, 101, 297],
        [232, 16, 372, 278, 291, 277],
        [437, 30, 563, 275, 494, 273],
        [40, 325, 178, 575, 114, 574],
        [247, 317, 380, 578, 312, 577],
        [433, 320, 560, 578, 520, 577],
      ],
    },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        levels: 3,
        children: levels(20, 5, 2),
        angle: after(52, 44, 34),
        start: after(0.22, 0.15, 0),
        length: levels(34, 11, 5.5, 4),
        sections: levels(12, 5, 3, 2),
        segments: levels(9, 4, 3, 3),
      });
      branch.force.strength = -0.004;
      branch.radius[0] = 0.75;
      Object.assign(leaves, { count: 8, size: 2.2, sizeVariance: 0.35, angle: 45 });
    },
  },
  spruce: {
    preset: "Pine Medium",
    bark: "pine",
    cards: 240,
    big: 0.92,
    upright: true,
    twig: { file: `${assets}/leaves/pine_color.png` },
    edit: ({ branch, leaves }) => {
      branch.children[0] = 84;
      branch.sections[1] = 5;
      branch.segments[1] = 4;
      branch.length[0] = 46;
      branch.length[1] = 19;
      branch.start[1] = 0.08;
      branch.angle[1] = 98;
      Object.assign(leaves, { count: 24, size: 2.9, angle: 46, sizeVariance: 0.3 });
    },
  },
  willow: {
    preset: "Ash Medium",
    bark: "willow",
    cards: 210,
    big: 0.97,
    twig: {
      file: `${raw}/willow.webp`,
      pairs: 8,
      long: 0.2,
      angle: 0.42,
      spread: 0.16,
      hang: true,
      leaves: [
        [112, 102, 157, 477, 133, 476],
        [198, 62, 248, 515, 223, 514],
        [300, 70, 352, 518, 323, 517],
        [413, 70, 462, 500, 441, 499],
      ],
    },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        children: levels(10, 7, 4),
        angle: after(58, 60, 50),
        start: after(0.5, 0.25, 0.05),
        length: levels(25, 16, 9, 15),
        gnarliness: levels(0.05, 0.12, 0.08, 0.03),
        sections: levels(8, 6, 4, 5),
        segments: levels(10, 5, 3, 3),
      });
      branch.force.direction = { x: 0.09, y: -0.995, z: 0.04 };
      branch.force.strength = 0.03;
      branch.radius[0] = 1.9;
      Object.assign(leaves, { count: 9, size: 3.1, angle: 16, sizeVariance: 0.3 });
    },
  },
  bloom: {
    preset: "Ash Small",
    bark: "willow",
    cards: 140,
    big: 1.1,
    twig: { file: `${raw}/linden.webp`, pairs: 6, long: 0.155, angle: 0.95, blossom: 46, leaves: ovate },
    edit: ({ branch, leaves }) => {
      Object.assign(branch, {
        levels: 3,
        children: levels(8, 5, 3),
        angle: after(52, 46, 44),
        start: after(0.6, 0.2, 0),
        length: levels(14, 13, 7, 4),
        sections: levels(6, 5, 3, 2),
        segments: levels(8, 4, 3, 3),
      });
      branch.force.strength = 0.01;
      Object.assign(leaves, { count: 8, size: 2.9, sizeVariance: 0.35, angle: 50 });
    },
  },
};

const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const sheet = (size: number) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
};
const load = async (src: string) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

const drawTwig = async (twig: Twig, size: number) => {
  const picture = await load(twig.file),
    [bare, b] = sheet(size);
  if (twig.leaves) {
    const r = lots(41),
      w = picture.width / 600,
      h = picture.height / 600,
      pairs = twig.pairs!,
      long = twig.long! * size;
    const stem = (t: number): [number, number] => [size * (0.5 + 0.05 * Math.sin(t * 3)), size * (0.995 - t * 0.74)];
    b.strokeStyle = "#5a4526";
    b.lineCap = "round";
    for (let k = 0; k < 24; k += 1) {
      b.lineWidth = size * 0.011 * (1 - k / 34);
      b.beginPath();
      b.moveTo(...stem(k / 24));
      b.lineTo(...stem((k + 1) / 24));
      b.stroke();
    }
    const put = (x: number, y: number, turn: number, scale: number) => {
      const [x0, y0, x1, y1, sx, sy] = twig.leaves![Math.floor(r() * twig.leaves!.length)],
        k = (long * scale) / ((y1 - y0) * h),
        shade = 0.82 + 0.3 * r();
      b.save();
      b.translate(x, y);
      b.rotate(turn);
      b.scale(r() < 0.5 ? -1 : 1, 1);
      b.filter = `brightness(${shade})`;
      b.drawImage(
        picture,
        x0 * w,
        y0 * h,
        (x1 - x0) * w,
        (y1 - y0) * h,
        (x0 - sx) * w * k,
        (y0 - sy) * h * k,
        (x1 - x0) * w * k,
        (y1 - y0) * h * k,
      );
      b.restore();
    };
    const sprays: [number, number, number][] = [];
    for (let k = 0; k < pairs; k += 1)
      for (const side of [-1, 1]) {
        const t = 0.16 + (0.8 * (k + 0.5 * r())) / pairs,
          [x, y] = stem(t),
          lean = side * (twig.angle! + 0.4 * (r() - 0.5)) * (1.1 - 0.4 * t),
          reach = size * (twig.spread ?? 0.4) * (1.05 - 0.62 * t) * (0.8 + 0.3 * r()),
          tip: [number, number] = [x + Math.sin(lean) * reach, y - Math.cos(lean) * reach];
        b.lineWidth = size * 0.004;
        b.beginPath();
        b.moveTo(x, y);
        b.lineTo(...tip);
        b.stroke();
        const many = Math.max(1, Math.round((reach / long) * 1.7));
        for (let q = 0; q < many; q += 1) {
          const u = (q + 0.6) / many;
          sprays.push([x + (tip[0] - x) * u, y + (tip[1] - y) * u, lean + (q % 2 ? 0.75 : -0.75) + (r() - 0.5) * 0.5]);
        }
        sprays.push([...tip, lean + (r() - 0.5) * 0.4]);
      }
    for (const [x, y, turn] of sprays) put(x, y, turn, 0.7 + 0.45 * r());
    put(...stem(1), 0.1, 0.95);
    for (let k = 0; k < (twig.blossom ?? 0); k += 1) {
      const t = (k % 5) / 5 + 0.12,
        [sx, sy] = stem(Math.min(1, t)),
        side = k % 2 ? 1 : -1,
        f = r(),
        x = sx + side * size * (0.05 + 0.2 * f) + (r() - 0.5) * size * 0.07,
        y = sy - size * (0.03 + 0.12 * f) + (r() - 0.5) * size * 0.07,
        l = 228 + r() * 27;
      b.fillStyle = `rgb(${l},${l * 0.97},${l * 0.9})`;
      for (let q = 0; q < 5; q += 1) {
        b.beginPath();
        b.arc(
          x + Math.cos(q * 1.257 + f) * size * 0.011,
          y + Math.sin(q * 1.257 + f) * size * 0.011,
          size * 0.0105,
          0,
          6.3,
        );
        b.fill();
      }
      b.fillStyle = "rgb(214,178,86)";
      b.beginPath();
      b.arc(x, y, size * 0.005, 0, 6.3);
      b.fill();
    }
  } else b.drawImage(picture, 0, 0, size, size);
  return { twig: part(bare), clump: part(bunch(bare, !!twig.hang)) };
};
const bunch = (one: HTMLCanvasElement, hang: boolean, many = hang ? 30 : 24) => {
  const size = one.width,
    [page, g] = sheet(size),
    r = lots(77);
  for (let k = 0; k < many; k += 1) {
    const deep = k / (many - 1),
      a = r() * 6.283,
      d = Math.sqrt(r()) * size * 0.3,
      s = 0.44 * (0.8 + 0.4 * r()),
      turn = hang ? Math.PI + (r() - 0.5) * 0.35 : a + Math.PI / 2 + (r() - 0.5) * 2.6;
    g.save();
    g.translate(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d);
    g.rotate(turn);
    g.filter = `brightness(${0.62 + 0.42 * deep})`;
    g.drawImage(one, (-size * s) / 2, -size * s * 0.6, size * s, size * s);
    g.restore();
  }
  return page;
};
const part = (bare: HTMLCanvasElement) => {
  const size = bare.width,
    [colour, c] = sheet(size),
    d = bare.getContext("2d")!.getImageData(0, 0, size, size),
    sum = [0, 0, 0, 0];
  for (let k = 0; k < d.data.length; k += 4)
    if (d.data[k + 3] > 200) {
      sum[0] += d.data[k];
      sum[1] += d.data[k + 1];
      sum[2] += d.data[k + 2];
      sum[3] += 1;
    }
  c.fillStyle = `rgb(${sum.slice(0, 3).map((v) => v / sum[3])})`;
  c.fillRect(0, 0, size, size);
  c.drawImage(bare, 0, 0);
  for (let k = 0; k < d.data.length; k += 4) {
    d.data[k] = d.data[k + 1] = d.data[k + 2] = d.data[k + 3];
    d.data[k + 3] = 255;
  }
  const [alpha, a] = sheet(size);
  a.putImageData(d, 0, 0);
  return { colour, alpha };
};

const winter = () => {
  const size = 512,
    [one, g] = sheet(size),
    r = lots(19),
    page = document.createElement("canvas"),
    c = page.getContext("2d")!;
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  const limb = (x: number, y: number, way: number, long: number, wide: number, deep: number) => {
    const steps = 7;
    let a = way;
    for (let k = 0; k < steps; k += 1) {
      const nx = x + (Math.sin(a) * long) / steps,
        ny = y - (Math.cos(a) * long) / steps;
      g.lineWidth = Math.max(1.5, wide * (1 - (0.7 * k) / steps));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      x = nx;
      y = ny;
      a += (r() - 0.5) * 0.28;
      if (deep && k > 0)
        limb(
          x,
          y,
          a + (k % 2 ? 1 : -1) * (0.55 + 0.4 * r()),
          long * (0.52 - 0.045 * k) * (0.8 + 0.4 * r()),
          wide * 0.5,
          deep - 1,
        );
    }
  };
  limb(size * 0.5, size * 0.995, 0, size * 0.8, 8, 2);
  page.width = size * 2;
  page.height = size;
  c.fillStyle = "#000";
  c.fillRect(0, 0, size * 2, size);
  c.drawImage(one, 0, 0);
  c.drawImage(bunch(one, false, 11), size, 0);
  return page.toDataURL("image/png").split(",")[1];
};

const shapeOf = (leaves: THREE.BufferGeometry): { shape: Shape; middle: THREE.Vector3; scale: number } => {
  leaves.computeBoundingBox();
  const box = leaves.boundingBox!,
    at = leaves.attributes.position,
    high = box.max.y,
    far: number[] = [],
    low: number[] = [];
  let ball = 0;
  const middle = new THREE.Vector3(0, high / 2, 0),
    v = new THREE.Vector3();
  for (let k = 0; k < at.count; k += 1) {
    v.fromBufferAttribute(at, k);
    far.push(Math.hypot(v.x, v.z));
    low.push(v.y);
    ball = Math.max(ball, v.distanceTo(middle));
  }
  for (const l of [far, low]) l.sort((a, b) => a - b);
  return {
    shape: {
      high: 1,
      wide: far[Math.floor(far.length * 0.93)] / high,
      ball: ball / high,
      low: low[Math.floor(low.length * 0.015)] / high,
    },
    middle,
    scale: 1 / high,
  };
};

const N = 28;
const dress = (leaves: THREE.BufferGeometry, bark: THREE.BufferGeometry, cards: number, big: number, hang: boolean) => {
  const { shape, scale } = shapeOf(leaves);
  for (const g of [leaves, bark]) g.scale(scale, scale, scale);
  const at = leaves.attributes.position,
    box = new THREE.Box3().setFromBufferAttribute(at as THREE.BufferAttribute),
    size = box.getSize(new THREE.Vector3()),
    cells = new Float32Array(N * N * N),
    quads = at.count / 4;
  const cell = (p: THREE.Vector3) => {
    const i = Math.floor(((p.x - box.min.x) / size.x) * N),
      j = Math.floor(((p.y - box.min.y) / size.y) * N),
      k = Math.floor(((p.z - box.min.z) / size.z) * N);
    return i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N ? -1 : (j * N + k) * N + i;
  };
  const v = new THREE.Vector3(),
    centre = new THREE.Vector3();
  for (let q = 0; q < quads; q += 1) {
    centre.set(0, 0, 0);
    for (let k = 0; k < 4; k += 1) centre.add(v.fromBufferAttribute(at, q * 4 + k));
    const c = cell(centre.divideScalar(4));
    if (c >= 0) cells[c] += 1;
  }
  const mean = (quads / (N * N * N)) * 5,
    ways: THREE.Vector3[] = [];
  for (let k = 0; k < 18; k += 1) {
    const y = 0.05 + (0.95 * (k + 0.5)) / 18,
      a = k * 2.39996,
      s = Math.sqrt(1 - y * y);
    ways.push(new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s));
  }
  const p = new THREE.Vector3(),
    open = (o: THREE.Vector3) => {
      let sum = 0;
      for (const w of ways) {
        let thick = 0;
        for (let s = 1.5; s < N; s += 1) {
          const c = cell(p.copy(o).addScaledVector(w, (s / N) * Math.min(size.x, size.y)));
          if (c < 0) break;
          thick += cells[c];
        }
        sum += Math.exp((-0.34 * thick) / mean);
      }
      return sum / ways.length;
    };
  const heart = new THREE.Vector3(0, box.min.y + size.y * 0.42, 0);
  const finish = (cards: { corners: THREE.Vector3[]; flat: THREE.Vector3; bend: number }[]) => {
    const pos: number[] = [],
      normal: number[] = [],
      uv: number[] = [],
      colour: number[] = [],
      index: number[] = [],
      way = new THREE.Vector3(),
      r = lots(9);
    for (const { corners, flat, bend } of cards) {
      const o = pos.length / 3,
        phase = r();
      for (const [k, one] of corners.entries()) {
        way.copy(one).sub(heart).divide(size).normalize();
        const n = way
            .clone()
            .addScaledVector(flat, flat.dot(way) < 0 ? -bend : bend)
            .normalize(),
          tip = k === 0 || k === 3 ? 1 : 0;
        pos.push(one.x, one.y, one.z);
        normal.push(n.x, n.y, n.z);
        uv.push(k === 2 || k === 3 ? 1 : 0, tip);
        colour.push(open(one), tip, phase);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(colour.map((c) => Math.round(c * 255))), 3, true));
    g.setIndex(index);
    return g;
  };
  const all = Array.from({ length: quads }, (_, q) => {
    const corners = [0, 1, 2, 3].map((k) => new THREE.Vector3().fromBufferAttribute(at, q * 4 + k)),
      mid = corners[0].clone().add(corners[1]).add(corners[2]).add(corners[3]).multiplyScalar(0.25);
    return {
      corners,
      mid,
      flat: corners[2].clone().sub(corners[1]).cross(corners[0].clone().sub(corners[1])).normalize(),
      bend: 0.4,
      tall: corners[0].distanceTo(corners[1]),
    };
  }).filter((c) => Math.min(...c.corners.map((p) => p.y)) > 0.02);
  const clusters = (cell: number) => {
    const m = new Map<string, typeof all>();
    for (const c of all) {
      const k = c.mid
        .toArray()
        .map((v) => Math.floor(v / cell))
        .join();
      const l = m.get(k);
      if (l) l.push(c);
      else m.set(k, [c]);
    }
    return [...m.values()];
  };
  let lo = 0.02,
    hi = 0.6;
  for (let k = 0; k < 18; k += 1) {
    const mid = (lo + hi) / 2;
    if (clusters(mid).length > cards) lo = mid;
    else hi = mid;
  }
  const r = lots(31),
    full = all.length / clusters(hi).length,
    light = clusters(hi).map((list) => {
      const mid = list.reduce((sum, c) => sum.add(c.mid), new THREE.Vector3()).divideScalar(list.length),
        way = mid.clone().sub(heart).divide(size).normalize(),
        spin = r() * 6.283;
      const flat = way.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.7));
      if (hang) flat.y = 0;
      flat.normalize();
      const side = (hang ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(Math.cos(spin), Math.sin(spin), 0.31))
          .cross(flat)
          .normalize(),
        up = flat.clone().cross(side),
        half = hi * big * 0.62 * (0.8 + 0.35 * Math.min(1.4, Math.sqrt(list.length / full))) + list[0].tall * 0.18;
      return {
        corners: [
          [-1, 1],
          [-1, -1],
          [1, -1],
          [1, 1],
        ].map(([x, y]) =>
          mid
            .clone()
            .addScaledVector(side, x * half)
            .addScaledVector(up, y * half),
        ),
        flat,
        bend: 0.25,
      };
    });
  return { shape, near: finish(all), middle: finish(light), bark: mergeVertices(bark) };
};

const grow = (kind: Baked) => {
  const how = recipes[kind],
    ends: number[] = [];
  const one = (edits: ((o: Options) => void)[]) => {
    const tree = new Tree(),
      branch = tree.generateBranch.bind(tree);
    tree.loadPreset(how.preset);
    for (const edit of edits) edit(tree.options);
    tree.generateBranch = (b: Branch) => {
      branch(b);
      ends[b.level] = tree.branches.indices.length;
    };
    tree.generate();
    return [tree.leavesMesh.geometry.clone(), tree.branchesMesh.geometry.clone()] as [
      THREE.BufferGeometry,
      THREE.BufferGeometry,
    ];
  };
  const made = [one([how.edit]), ...(how.also ? [one([how.edit, how.also])] : [])],
    [leaves, bark] = [0, 1].map((k) => (made.length > 1 ? mergeGeometries(made.map((m) => m[k])) : made[0][k]));
  return {
    ...dress(leaves, bark, how.cards, how.big, !!(how.upright ?? how.twig.hang)),
    thick: ends[Math.min(1, ends.length - 1)],
  };
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(renderer.domElement);
const texture = (c: HTMLCanvasElement, colour: boolean) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
};
const barkOf = async (name: string) => {
  const t = await new THREE.TextureLoader().loadAsync(
    name === "birch" || name === "pine" ? `${raw}/bark-${name}-color.webp` : `${assets}/bark/${name}_color_1k.jpg`,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const pages = (
  map: THREE.Texture | null,
  alphaMap: THREE.Texture | null,
  normals: boolean,
  right: THREE.Vector3,
  up: THREE.Vector3,
) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: { ...(alphaMap ? { LEAF: 1 } : {}), ...(normals ? { NORMALS: 1 } : {}) },
    uniforms: { map: { value: map }, bare: { value: alphaMap }, right: { value: right }, up: { value: up } },
    vertexShader:
      "attribute vec3 color; varying vec2 vUv1; varying vec3 vN; varying float vOpen; void main() { vUv1 = uv; vN = normal; vOpen = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform sampler2D bare; uniform vec3 right; uniform vec3 up; varying vec2 vUv1; varying vec3 vN; varying float vOpen;
void main() {
#ifdef LEAF
  if (texture2D(bare, vUv1).r < 0.45) discard; float open = vOpen;
#else
  float open = 0.35;
#endif
#ifdef NORMALS
  vec3 n = normalize(vN); gl_FragColor = vec4(dot(n, right) * 0.5 + 0.5, dot(n, up) * 0.5 + 0.5, 1.0, 1.0);
#else
  vec3 c = texture2D(map, vUv1).rgb * (0.25 + 0.75 * open); gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
#endif
}`,
  });
export const unfold = (x: number, y: number, out = new THREE.Vector3()) => {
  const a = (x + y) / 2,
    b = (x - y) / 2;
  return out.set(a, 1 - Math.abs(a) - Math.abs(b), b).normalize();
};

const flatten = async (
  made: ReturnType<typeof grow>,
  twig: ReturnType<typeof part>,
  bark: THREE.Texture,
  normals: boolean,
  bare = false,
) => {
  const cell = 128,
    over = 4,
    size = FRAMES * cell,
    target = new THREE.WebGLRenderTarget(cell * over, cell * over),
    map = texture(twig.colour, true),
    alpha = texture(twig.alpha, false),
    [page, g] = sheet(size),
    [one, o] = sheet(cell * over);
  const mean = o;
  mean.drawImage(twig.colour, 0, 0, 1, 1);
  const back = twig.colour.getContext("2d")!.getImageData(0, 0, 1, 1).data;
  g.imageSmoothingQuality = "high";
  g.fillStyle = bare
    ? "#000"
    : normals
      ? "rgb(128,128,0)"
      : `rgb(${back[0] * 0.75},${back[1] * 0.75},${back[2] * 0.75})`;
  g.fillRect(0, 0, size, size);
  const camera = new THREE.OrthographicCamera(
      -made.shape.ball,
      made.shape.ball,
      made.shape.ball,
      -made.shape.ball,
      0.1,
      10,
    ),
    pixels = new Uint8Array((cell * over) ** 2 * 4),
    heart = new THREE.Vector3(0, 0.5, 0),
    way = new THREE.Vector3();
  for (let j = 0; j < FRAMES; j += 1)
    for (let i = 0; i < FRAMES; i += 1) {
      unfold((i / (FRAMES - 1)) * 2 - 1, (j / (FRAMES - 1)) * 2 - 1, way);
      camera.up.set(0, way.y > 0.999 ? 0 : 1, way.y > 0.999 ? -1 : 0);
      camera.position.copy(heart).addScaledVector(way, 4);
      camera.lookAt(heart);
      camera.updateMatrixWorld();
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
        up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1),
        scene = new THREE.Scene();
      if (!bare) scene.add(new THREE.Mesh(made.near, pages(map, alpha, normals, right, up)));
      scene.add(new THREE.Mesh(made.bark, pages(bark, null, normals, right, up)));
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, cell * over, cell * over, pixels);
      renderer.setRenderTarget(null);
      const d = o.createImageData(cell * over, cell * over),
        w = cell * over,
        base = normals ? [128, 128, 0] : [back[0] * 0.75, back[1] * 0.75, back[2] * 0.75];
      for (let y = 0; y < w; y += 1)
        for (let x = 0; x < w; x += 1) {
          const s = ((w - 1 - y) * w + x) * 4,
            t = (y * w + x) * 4,
            full = pixels[s + 3] > 127;
          for (let k = 0; k < 3; k += 1) d.data[t + k] = bare ? (full ? 255 : 0) : full ? pixels[s + k] : base[k];
          d.data[t + 3] = 255;
        }
      o.putImageData(d, 0, 0);
      g.drawImage(one, i * cell, j * cell, cell, cell);
    }
  target.dispose();
  return page;
};

const thickOf = (bark: THREE.BufferGeometry, count: number) => {
  const g = bark.clone();
  g.setIndex(Array.from(bark.index!.array.slice(0, count)));
  return mergeVertices(g.toNonIndexed());
};
const base64 = (b: ArrayBuffer) => {
  let s = "";
  const u = new Uint8Array(b);
  for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768));
  return btoa(s);
};
const bake = async (kind: Kind) => {
  const how = recipes[kind],
    made = grow(kind),
    twig = await drawTwig(how.twig, 512),
    bark = await barkOf(how.bark),
    scene = new THREE.Scene();
  for (const [name, g] of [
    ["near", made.near],
    ["middle", made.middle],
    ["bark", made.bark],
    ["thick@240", thickOf(made.bark, made.thick)],
  ] as const) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    m.name = name;
    scene.add(m);
  }
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  const url = (c: HTMLCanvasElement) => c.toDataURL("image/png").split(",")[1];
  return {
    kind,
    shape: made.shape,
    tris: [made.near.index!.count / 3, made.middle.index!.count / 3, made.bark.index!.count / 3],
    glb: base64(glb),
    leaf: url(twig.twig.colour),
    bare: url(twig.twig.alpha),
    clump: url(twig.clump.colour),
    clumpBare: url(twig.clump.alpha),
    page: url(await flatten(made, twig.twig, bark, false)),
    way: url(await flatten(made, twig.twig, bark, true)),
    winter: url(await flatten(made, twig.twig, bark, true, true)),
  };
};

const bush = async () => {
  const { near, middle, bark, shape } = grow("bush"),
    scene = new THREE.Scene(),
    flat = 0.5 / shape.wide;
  for (const [name, g] of [
    ["near", near],
    ["middle", middle],
    ["bark@640", bark],
  ] as const) {
    g.scale(flat, 1, flat);
    g.deleteAttribute("uv1");
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    m.name = name;
    scene.add(m);
  }
  return {
    shape,
    tris: [near.index!.count / 3, middle.index!.count / 3, bark.index!.count / 3],
    glb: base64((await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer),
  };
};

const show = async (list: Baked[], piece: "near" | "middle") => {
  const wide = 1800,
    tall = 1240,
    across = 4.9,
    camera = new THREE.OrthographicCamera(-0.05, across - 0.05, (across * tall) / wide - 0.05, -0.05, 0.1, 20),
    scene = new THREE.Scene();
  camera.position.set(0, 0, 10);
  renderer.setSize(wide, tall);
  renderer.setClearColor(0x9fb6c6, 1);
  const sun = new THREE.DirectionalLight(0xffe6c0, 3.4);
  sun.position.set(0.5, 0.7, 0.6);
  scene.add(sun, new THREE.HemisphereLight(0xdfe9f2, 0x8a8260, 1.6));
  const told = [];
  for (const [k, kind] of list.entries()) {
    const how = recipes[kind],
      made = grow(kind),
      twig = (await drawTwig(how.twig, 512))[piece === "near" ? "twig" : "clump"],
      leaf = new THREE.MeshStandardMaterial({
        map: texture(twig.colour, true),
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.8,
      });
    leaf.onBeforeCompile = (s) => {
      s.uniforms.bare = { value: texture(twig.alpha, false) };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 color; varying float vOpen;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOpen = color.r;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D bare; varying float vOpen;")
        .replace(
          "#include <map_fragment>",
          "#include <map_fragment>\ndiffuseColor.a = texture2D(bare, vMapUv).r; diffuseColor.rgb *= 0.25 + 0.75 * vOpen;",
        )
        .replace(
          "#include <normal_fragment_begin>",
          "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;",
        );
    };
    const group = new THREE.Group();
    group.add(
      new THREE.Mesh(made[piece], leaf),
      new THREE.Mesh(
        piece === "near" ? made.bark : thickOf(made.bark, made.thick),
        new THREE.MeshStandardMaterial({ map: await barkOf(how.bark) }),
      ),
    );
    group.position.set(0.45 + (k % 5) * 0.97, k < 5 ? 1.15 : 0.05, 0);
    scene.add(group);
    told.push([
      kind,
      made.shape.wide.toFixed(2),
      (1 / made.shape.wide / 2).toFixed(2),
      made[piece].index!.count / 3,
      made.bark.index!.count / 3,
      made.thick / 3,
    ]);
  }
  renderer.render(scene, camera);
  return told;
};
Object.assign(window, { bake, bush, show, winter, KINDS });
document.body.dataset.ready = "1";
