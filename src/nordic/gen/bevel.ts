type Triple = [number, number, number];
type Face = "f" | "b" | "r" | "l" | "t" | "d";
type Sides = Record<Face, boolean>;

const sub = (a: Triple, b: Triple): Triple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function beveled(
  [u0, u1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [o0, o1]: readonly [number, number],
  faces: string,
  cut: number,
): Triple[][] {
  const has: Sides = {
    f: faces.includes("f"),
    b: faces.includes("b"),
    r: faces.includes("r"),
    l: faces.includes("l"),
    t: faces.includes("t"),
    d: faces.includes("d"),
  };
  const c = Math.max(0, cut);
  const insetU = (side: 0 | 1) => (side ? u1 - (has.r ? c : 0) : u0 + (has.l ? c : 0));
  const insetY = (side: 0 | 1) => (side ? y1 - (has.t ? c : 0) : y0 + (has.d ? c : 0));
  const insetO = (side: 0 | 1) => (side ? o1 - (has.f ? c : 0) : o0 + (has.b ? c : 0));
  const corner = (face: Face, uSide: 0 | 1, ySide: 0 | 1, oSide: 0 | 1): Triple => [
    face === "l" ? u0 : face === "r" ? u1 : insetU(uSide),
    face === "d" ? y0 : face === "t" ? y1 : insetY(ySide),
    face === "b" ? o0 : face === "f" ? o1 : insetO(oSide),
  ];
  const center: Triple = [(u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2];
  const out: Triple[][] = [];
  const add = (poly: Triple[]) => {
    const sum: Triple = [0, 0, 0];
    for (let k = 1; k < poly.length - 1; k++) {
      const n = cross(sub(poly[k], poly[0]), sub(poly[k + 1], poly[0]));
      sum[0] += n[0];
      sum[1] += n[1];
      sum[2] += n[2];
    }
    const middle: Triple = [0, 0, 0];
    for (const p of poly) {
      middle[0] += p[0] / poly.length;
      middle[1] += p[1] / poly.length;
      middle[2] += p[2] / poly.length;
    }
    out.push(dot(sum, sub(middle, center)) < 0 ? poly.toReversed() : poly);
  };

  if (has.f) add([corner("f", 0, 0, 1), corner("f", 1, 0, 1), corner("f", 1, 1, 1), corner("f", 0, 1, 1)]);
  if (has.b) add([corner("b", 1, 0, 0), corner("b", 0, 0, 0), corner("b", 0, 1, 0), corner("b", 1, 1, 0)]);
  if (has.r) add([corner("r", 1, 0, 1), corner("r", 1, 0, 0), corner("r", 1, 1, 0), corner("r", 1, 1, 1)]);
  if (has.l) add([corner("l", 0, 0, 0), corner("l", 0, 0, 1), corner("l", 0, 1, 1), corner("l", 0, 1, 0)]);
  if (has.t) add([corner("t", 0, 1, 1), corner("t", 1, 1, 1), corner("t", 1, 1, 0), corner("t", 0, 1, 0)]);
  if (has.d) add([corner("d", 0, 0, 0), corner("d", 1, 0, 0), corner("d", 1, 0, 1), corner("d", 0, 0, 1)]);

  if (c > 0) {
    const sides = [0, 1] as const;
    for (const ys of sides)
      for (const os of sides) {
        const yFace: Face = ys ? "t" : "d";
        const oFace: Face = os ? "f" : "b";
        if (has[yFace] && has[oFace])
          add([corner(yFace, 0, ys, os), corner(yFace, 1, ys, os), corner(oFace, 1, ys, os), corner(oFace, 0, ys, os)]);
      }
    for (const us of sides)
      for (const os of sides) {
        const uFace: Face = us ? "r" : "l";
        const oFace: Face = os ? "f" : "b";
        if (has[uFace] && has[oFace])
          add([corner(uFace, us, 0, os), corner(uFace, us, 1, os), corner(oFace, us, 1, os), corner(oFace, us, 0, os)]);
      }
    for (const us of sides)
      for (const ys of sides) {
        const uFace: Face = us ? "r" : "l";
        const yFace: Face = ys ? "t" : "d";
        if (has[uFace] && has[yFace])
          add([corner(uFace, us, ys, 0), corner(uFace, us, ys, 1), corner(yFace, us, ys, 1), corner(yFace, us, ys, 0)]);
      }
    for (const us of sides)
      for (const ys of sides)
        for (const os of sides) {
          const uFace: Face = us ? "r" : "l";
          const yFace: Face = ys ? "t" : "d";
          const oFace: Face = os ? "f" : "b";
          if (has[uFace] && has[yFace] && has[oFace])
            add([corner(uFace, us, ys, os), corner(yFace, us, ys, os), corner(oFace, us, ys, os)]);
        }
  }
  return out;
}
