import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { frame } from "./fit.ts";
import { merged, type Shape } from "./join.ts";
import rows from "./parts.json" with { type: "json" };

/** Half the way between the lenses, half a lens across and up, how far the rims lie before the middle of the eyes, and where the arms rest on the ears; all in metres. */
const ASIDE = 0.0325,
  WIDE = 0.026,
  TALL = 0.0185,
  BEFORE = 0.029,
  EAR = { x: [0.0765, 0.0815], z: -0.074 } as const,
  HEAD = frame.bones.indexOf("head");
/** The lens rims bend back round the face. */
const bent = (x: number): number => BEFORE - (x / 0.06) ** 2 * 0.0105;
/** A pair of plain glasses. The library has one pair, but as a see-through picture that would need a place of its own on his sheet; these are thin tubes in one dark colour. */
export const glasses = (hers: boolean, off: readonly number[]): Shape => {
  const { eye } = hers ? frame.hers : frame.his,
    at = (x: number, y: number, z: number): Vector3 =>
      new Vector3(x + off[0], eye[1] + y + off[1], eye[2] + z + off[2]),
    tube = (points: Vector3[], loop: boolean, n: number, r: number): TubeGeometry =>
      new TubeGeometry(new CatmullRomCurve3(points, loop), n, r, 5, loop);
  const rim = (s: number): Vector3[] =>
    Array.from({ length: 20 }, (_, k) => {
      const a = (k / 20) * Math.PI * 2,
        c = Math.cos(a),
        d = Math.sin(a),
        x = s * ASIDE + Math.sign(c) * Math.abs(c) ** 0.7 * WIDE;
      return at(x, Math.sign(d) * Math.abs(d) ** 0.7 * TALL - 0.002, bent(x));
    });
  const arm = (s: number): Vector3[] => {
    const x = s * (ASIDE + WIDE),
      ear = s * EAR.x[hers ? 0 : 1];
    return [
      at(x, 0.007, bent(x)),
      at(x + s * 0.004, 0.007, bent(x) - 0.006),
      at((x + ear) / 2 + s * 0.004, 0.006, -0.02),
      at(ear, 0.004, EAR.z),
      at(ear, -0.012, EAR.z - 0.016),
    ];
  };
  const bridge = [-1, -0.5, 0, 0.5, 1].map((k) =>
    at(k * (ASIDE - WIDE + 0.001), 0.004 + 0.003 * (1 - k * k), bent(0) + 0.001),
  );
  const [x, w] = rows.cells.neck,
    all = [
      ...[1, -1].flatMap((s) => [tube(rim(s), true, 40, 0.00125), tube(arm(s), false, 14, 0.0012)]),
      tube(bridge, false, 6, 0.0011),
    ].map((g): Shape => {
      const n = g.attributes.position.count,
        joints = new Float32Array(n * 4),
        shares = new Float32Array(n * 4),
        uv = new Float32Array(n * 2);
      for (let k = 0; k < n; k += 1) {
        joints[k * 4] = HEAD;
        shares[k * 4] = 1;
        uv[k * 2] = x + w * 0.97;
        uv[k * 2 + 1] = 0.5;
      }
      return {
        at: g.attributes.position.array as Float32Array,
        up: g.attributes.normal.array as Float32Array,
        uv,
        joints,
        shares,
        index: g.index?.array ?? [],
      };
    });
  return merged(all);
};
