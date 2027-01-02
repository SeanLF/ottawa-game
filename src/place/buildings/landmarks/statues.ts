import { existsSync, readFileSync } from "node:fs";
import { cross, type sheet, unit } from "./mesh-sheet.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
type Triple = [number, number, number];
export interface Pose {
  body: string;
  ways: Record<string, Triple>;
  head?: number[];
  grip?: Record<string, number>;
  most?: number;
  cut?: number;
  street?: true;
}
interface MeshData {
  v: number[];
  n: number[];
  t: number[];
}
export interface StatueParts {
  to: (p: Point) => Point;
  way: (p: Point) => Point;
  rod: (p: Triple, q: Triple, wide: number, up?: Triple, high?: number) => void;
}

export const POSES: Record<string, Pose> = {
  sentry: {
    body: "Military_Male_01",
    ways: {
      R_UpperArm: [-0.32, -0.93, 0.1],
      R_Forearm: [0.42, 0.55, 0.72],
      R_Hand: [0.6, 0.55, 0.3],
      L_UpperArm: [0.3, -0.95, 0.02],
      L_Forearm: [0.12, -0.96, 0.25],
      L_Hand: [0.02, -0.98, 0.2],
      R_Thigh: [-0.08, -1, 0.04],
      L_Thigh: [0.1, -1, 0.06],
      R_Calf: [-0.02, -1, -0.04],
      L_Calf: [0.03, -1, -0.04],
    },
    head: [14, 0],
    grip: { R: 38, L: 18 },
  },
  observer: {
    body: "Military_Male_06",
    ways: {
      R_UpperArm: [-0.38, -0.62, 0.68],
      R_Forearm: [0.68, 0.72, 0.1],
      R_Hand: [0.3, 0.8, 0.45],
      L_UpperArm: [0.38, -0.62, 0.68],
      L_Forearm: [-0.68, 0.72, 0.1],
      L_Hand: [-0.3, 0.8, 0.45],
      R_Thigh: [-0.09, -1, 0.02],
      L_Thigh: [0.09, -1, 0.02],
    },
    head: [0, 0],
    grip: { R: 30, L: 30 },
  },
  signaller: {
    body: "Military_Male_05",
    ways: {
      Spine1: [0, 1, 0.2],
      R_Thigh: [-0.1, -0.98, 0.1],
      R_Calf: [0, -0.02, -1],
      R_Foot: [0, -0.3, -1],
      L_Thigh: [0.12, -0.05, 1],
      L_Calf: [0.02, -1, 0.02],
      L_UpperArm: [0.28, -0.75, 0.6],
      L_Forearm: [-0.1, 0.1, 1],
      R_UpperArm: [-0.4, -0.55, 0.7],
      R_Forearm: [0.05, 0.75, 0.66],
      R_Hand: [0.05, 0.9, 0.35],
    },
    head: [0, -4],
    grip: { R: 24, L: 24 },
  },
  champlain: {
    body: "Military_Male_01",
    ways: {
      R_UpperArm: [-0.72, 0.52, 0.42],
      R_Forearm: [-0.34, 0.9, 0.26],
      R_Hand: [-0.2, 0.96, 0.18],
      L_UpperArm: [0.5, -0.82, -0.2],
      L_Forearm: [-0.3, -0.72, 0.6],
      L_Hand: [-0.45, -0.6, 0.6],
      R_Thigh: [-0.1, -0.97, 0.24],
      R_Calf: [-0.02, -1, 0.02],
      L_Thigh: [0.12, -1, -0.06],
      L_Calf: [0.05, -1, -0.14],
    },
    head: [-34, 0],
    grip: { R: 42, L: 40 },
  },
  innini: {
    body: "Sports_Male_01",
    ways: {
      Spine1: [0, 1, 0.06],
      R_Thigh: [-0.16, -0.94, 0.12],
      R_Calf: [0.04, -0.12, -1],
      R_Foot: [0, -0.5, -1],
      L_Thigh: [0.16, -0.2, 1],
      L_Calf: [0.02, -1, 0.02],
      R_UpperArm: [-0.36, -0.92, -0.05],
      R_Forearm: [-0.2, -0.86, 0.46],
      R_Hand: [-0.1, -0.7, 0.6],
      L_UpperArm: [0.42, -0.72, 0.42],
      L_Forearm: [0.02, 0.1, 1],
      L_Hand: [-0.1, 0.2, 1],
    },
    head: [-24, 6],
    grip: { R: 34, L: 44 },
  },
  standing_man: {
    street: true,
    body: "Business_Male_04",
    ways: {
      R_UpperArm: [-0.16, -0.98, 0.02],
      R_Forearm: [-0.06, -0.99, 0.08],
      R_Hand: [-0.04, -0.99, 0.06],
      L_UpperArm: [0.16, -0.98, 0.02],
      L_Forearm: [0.06, -0.99, 0.08],
      L_Hand: [0.04, -0.99, 0.06],
      R_Thigh: [-0.07, -1, 0.02],
      L_Thigh: [0.07, -1, 0.02],
      R_Calf: [-0.02, -1, -0.02],
      L_Calf: [0.02, -1, -0.02],
    },
    head: [0, 0],
    grip: { R: 20, L: 20 },
    most: 1500,
  },
  standing_woman: {
    street: true,
    body: "Business_Female_03",
    ways: {
      R_UpperArm: [-0.14, -0.99, 0.02],
      R_Forearm: [-0.05, -0.99, 0.07],
      R_Hand: [-0.03, -0.99, 0.05],
      L_UpperArm: [0.14, -0.99, 0.02],
      L_Forearm: [0.05, -0.99, 0.07],
      L_Hand: [0.03, -0.99, 0.05],
      R_Thigh: [-0.06, -1, 0.02],
      L_Thigh: [0.06, -1, 0.02],
      R_Calf: [-0.02, -1, -0.02],
      L_Calf: [0.02, -1, -0.02],
    },
    head: [4, 0],
    grip: { R: 18, L: 18 },
    most: 1500,
  },
  lapel: {
    street: true,
    body: "Business_Male_05",
    ways: {
      R_UpperArm: [-0.34, -0.78, 0.52],
      R_Forearm: [0.62, 0.68, 0.38],
      R_Hand: [0.52, 0.72, 0.45],
      L_UpperArm: [0.16, -0.98, 0.02],
      L_Forearm: [0.06, -0.99, 0.08],
      L_Hand: [0.04, -0.99, 0.06],
      R_Thigh: [-0.07, -1, 0.02],
      L_Thigh: [0.07, -1, 0.02],
      R_Calf: [-0.02, -1, -0.02],
      L_Calf: [0.02, -1, -0.02],
    },
    head: [6, -2],
    grip: { R: 44, L: 18 },
    most: 1500,
  },
  book: {
    street: true,
    body: "Business_Female_02",
    ways: {
      R_UpperArm: [-0.2, -0.9, 0.38],
      R_Forearm: [0.38, 0.35, 0.86],
      R_Hand: [0.28, 0.4, 0.87],
      L_UpperArm: [0.2, -0.9, 0.38],
      L_Forearm: [-0.38, 0.35, 0.86],
      L_Hand: [-0.28, 0.4, 0.87],
      R_Thigh: [-0.06, -1, 0.02],
      L_Thigh: [0.06, -1, 0.02],
      R_Calf: [-0.02, -1, -0.02],
      L_Calf: [0.02, -1, -0.02],
    },
    head: [0, 8],
    grip: { R: 40, L: 40 },
    most: 1500,
  },
  bust: {
    street: true,
    body: "Business_Male_06",
    ways: {
      R_UpperArm: [-0.16, -0.98, 0.02],
      R_Forearm: [-0.06, -0.99, 0.08],
      L_UpperArm: [0.16, -0.98, 0.02],
      L_Forearm: [0.06, -0.99, 0.08],
    },
    head: [0, 0],
    grip: { R: 20, L: 20 },
    most: 1500,
    cut: 1.1,
  },
};
export const FILES = {
  street: new URL("./figures.json", import.meta.url),
  hill: new URL("./statues.json", import.meta.url),
};
const shapes = Object.assign(
  {},
  ...Object.values(FILES).map((file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {})),
);
export const cast = (
  s: Sheet,
  { v, n, t }: MeshData,
  way: (p: Triple) => Point,
  to: (p: Triple) => Point,
  look: string,
  tone: number[],
) => {
  const of = (l: number[], i: number): Triple => [l[i * 3], l[i * 3 + 1], l[i * 3 + 2]];
  for (let i = 0; i < t.length; i += 3) {
    const ids = [t[i], t[i + 1], t[i + 2]],
      p = ids.map((q) => to(of(v, q))),
      flat = unit(
        cross(
          p[1].map((q, j) => q - p[0][j]),
          p[2].map((q, j) => q - p[0][j]),
        ),
      );
    s.put(
      "solid",
      p,
      flat,
      [0, 1, 2].map(() => [0, 0, 1e6, 0]),
      look,
      tone,
      ids.map((q) => {
        const r = way(of(n, q));
        return r[0] * flat[0] + r[1] * flat[1] + r[2] * flat[2] > 0.1 ? r : flat;
      }),
    );
  }
};
export const statue = (
  s: Sheet,
  name: string,
  place: Point,
  face: number,
  scale: number,
  look: string,
  tone: number[],
  detail: boolean,
  held: (parts: StatueParts) => void = () => {},
) => {
  const a = (face * Math.PI) / 180,
    [c, k] = [Math.cos(a), Math.sin(a)],
    way = ([x, y, z]: Point) => [z * c - x * k, z * k + x * c, y],
    to = (p: Point) => way(p).map((q, i) => q * scale + place[i]);
  cast(s, shapes[name][detail ? "near" : "far"], way, to, look, tone);
  held({
    to,
    way,
    rod: (p: Triple, q: Triple, wide: number, up: Triple = [0, 1, 0], high: number = wide) =>
      s.bar(to(p), to(q), wide * scale, look, way(up), high * scale, tone),
  });
};
