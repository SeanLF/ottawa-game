// @ts-nocheck
/** A word as flat triangles and outlines. letters.json holds the outlines of Carlito-Regular (SIL Open Font License, github.com/google/fonts, ofl/carlito), written with fontTools as three's typeface format. The middle and the foot of the word are at 0. */
import { ShapeUtils } from "three";
import { Font } from "three/addons/loaders/FontLoader.js";
import carlito from "./letters.json" with { type: "json" };

const font = new Font(carlito);
export const word = (text, high) => {
  const points = [],
    faces = [],
    sides = [];
  for (const shape of font.generateShapes(text, high * 1.56, 3)) {
    const { shape: rim, holes } = shape.extractPoints(3),
      o = points.length,
      clean = [rim, ...holes].map((l) => (l[0].equals(l.at(-1)) ? l.slice(0, -1) : l));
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
  return { points: points.map(([u, v]) => [u - mid, v]), faces, sides };
};
