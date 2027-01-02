import { ShapeUtils } from "three";
import { Font, type FontData } from "three/addons/loaders/FontLoader.js";
import carlito from "./letters.json" with { type: "json" };

const font = new Font(carlito as unknown as FontData);
export const word = (text: string, high: number) => {
  const points: [number, number][] = [],
    faces: number[][] = [],
    sides: number[][] = [];
  for (const shape of font.generateShapes(text, high * 1.56, 3 as unknown as "ltr")) {
    const { shape: rim, holes } = shape.extractPoints(3),
      o = points.length,
      clean = [rim, ...holes].map((l) => {
        const last = l.at(-1);
        if (!last) throw new Error("no point");
        return l[0].equals(last) ? l.slice(0, -1) : l;
      });
    if (ShapeUtils.isClockWise(clean[0])) clean[0].reverse();
    clean.slice(1).forEach((l) => {
      if (!ShapeUtils.isClockWise(l)) l.reverse();
    });
    let k = o;
    for (const l of clean) {
      l.forEach((p, q) => {
        points.push([p.x, p.y]);
        sides.push([k + q, k + ((q + 1) % l.length)]);
      });
      k += l.length;
    }
    faces.push(...ShapeUtils.triangulateShape(clean[0], clean.slice(1)).map((f) => f.map((q) => q + o)));
  }
  const mid = (Math.min(...points.map((p) => p[0])) + Math.max(...points.map((p) => p[0]))) / 2;
  return { points: points.map(([u, v]): [number, number] => [u - mid, v]), faces, sides };
};
