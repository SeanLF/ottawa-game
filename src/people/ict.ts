import { existsSync, readFileSync } from "node:fs";

const points = (file: string) => {
  const out: number[] = [];
  for (const line of readFileSync(file, "utf8").split("\n"))
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/);
      out.push(+p[1], +p[2], +p[3]);
    }
  return Float64Array.from(out);
};
export const SKIN = 9409,
  WHOLE = 9230,
  FACE = 6560,
  SHAPES = 100;
export const MARKS = [
  1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914,
  2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075, 1147, 4269, 3360, 1507, 1542, 1537, 1528,
  1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841,
  5702, 5711, 5533, 6216, 6207, 6470, 5517, 5966,
];
export const BALLS = [
  { from: 21451, to: 22221, at: [3.07, 3.63, 8.13], r: 1.505 },
  { from: 23021, to: 23791, at: [-3.07, 3.63, 8.13], r: 1.505 },
];
export const model = (folder: string) => {
  const base = `${folder}/FaceXModel/generic_neutral_mesh.obj`,
    at = points(base),
    known = new Map<string, Float64Array>();
  const shape = (name: string): Float64Array => {
    if (!known.has(name)) {
      const v = points(`${folder}/FaceXModel/${name}.obj`);
      known.set(
        name,
        v.map((q, k) => q - at[k]),
      );
    }
    const found = known.get(name);
    if (!found) throw new Error("no shape");
    return found;
  };
  const move = (parts: Record<string, number>) => {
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
