// @ts-nocheck
import { existsSync, readFileSync } from "node:fs";

/** The ICT face model (University of Southern California, MIT licence): one net, the shapes that make one head of another, and those of an expression. In centimetres, x to the left of the face, y up, z to the front. */
const points = (file) => {
  const out = [];
  for (const line of readFileSync(file, "utf8").split("\n"))
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/);
      out.push(+p[1], +p[2], +p[3]);
    }
  return Float64Array.from(out);
};
/** Of its 9230 squares of skin the first 6560 are the face without ears and neck. */
export const SKIN = 9409,
  WHOLE = 9230,
  FACE = 6560,
  SHAPES = 100;
/** The corners of the 68 usual marks of a face, as its README lists them. */
export const MARKS = [
  1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914,
  2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075, 1147, 4269, 3360, 1507, 1542, 1537, 1528,
  1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841,
  5702, 5711, 5533, 6216, 6207, 6470, 5517, 5966,
];
/** Eyeballs: the corners of each, and a ball that lies under the lids as they do. */
export const BALLS = [
  { from: 21451, to: 22221, at: [3.07, 3.63, 8.13], r: 1.505 },
  { from: 23021, to: 23791, at: [-3.07, 3.63, 8.13], r: 1.505 },
];
export const model = (folder) => {
  const base = `${folder}/FaceXModel/generic_neutral_mesh.obj`,
    at = points(base),
    known = new Map();
  /** How far each corner moves for one shape. */
  const shape = (name) => {
    if (!known.has(name)) {
      const v = points(`${folder}/FaceXModel/${name}.obj`);
      known.set(
        name,
        v.map((q, k) => q - at[k]),
      );
    }
    return known.get(name);
  };
  /** A movement of the face made of theirs; what they have for left and right goes together. */
  const move = (parts) => {
    const out = new Float64Array(at.length);
    for (const [name, much] of Object.entries(parts))
      for (const own of existsSync(`${folder}/FaceXModel/${name}.obj`) ? [name] : [`${name}_L`, `${name}_R`])
        shape(own).forEach((v, k) => {
          out[k] += v * much;
        });
    return out;
  };
  const squares = readFileSync(base, "utf8")
    .split("\n")
    .filter((l) => l.startsWith("f "))
    .map((l) =>
      l
        .trim()
        .split(/\s+/)
        .slice(1)
        .map((c) => +c.split("/")[0] - 1),
    );
  return {
    at,
    squares,
    move,
    heads: Array.from({ length: SHAPES }, (_, k) => shape(`identity${String(k).padStart(3, "0")}`)),
  };
};
