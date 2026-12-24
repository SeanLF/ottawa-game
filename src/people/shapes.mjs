import { BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, Matrix4, Quaternion, TubeGeometry, Vector3 } from "three";
import { heap } from "./source.mjs";

export const PART = { roll: 1, carFront: 2, crank: 3, pedalLeft: 4, pedalRight: 5, bars: 6, front: 7, seat: 8 };
export const KIND = { plain: 0, glass: 64, paint: 128, lamp: 191, brake: 255 };
export const RUBBER = "#16171a", STEEL = "#9aa0a5", DARK = "#24272b", LEATHER = "#4a2f1e", WOOD = "#8a6239", WICKER = "#a27b4c";
export const p3 = (x, y, z) => new Vector3(x, y, z);
export const builder = (fine) => {
  const h = heap(), rgb = new Color(), n = new Vector3(), v = new Vector3();
  const add = (g, colour, { kind = KIND.plain, part = 0, m = new Matrix4() } = {}) => {
    const own = g.clone().applyMatrix4(m), P = own.attributes.position, N = own.attributes.normal, count = own.index?.count ?? P.count, flip = m.determinant() < 0;
    rgb.set(colour);
    const tone = [rgb.r, rgb.g, rgb.b].map((c) => Math.round(c * 255)), corner = (k) => { const q = own.index ? own.index.getX(k) : k; return h.point(v.fromBufferAttribute(P, q).toArray(), n.fromBufferAttribute(N, q).normalize().toArray(), tone, kind, part); };
    for (let k = 0; k < count; k += 3) { const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)]; if (flip) h.face(a, c, b); else h.face(a, b, c); }
  };
  const tube = (points, r, colour, o = {}) => {
    if (points.length === 2) { const [a, b] = points, way = b.clone().sub(a), g = new CylinderGeometry(o.thin ?? r, r, way.length(), fine ? o.sides ?? 10 : 5, 1); add(g, colour, { ...o, m: new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(p3(0, 1, 0), way.normalize()), p3(1, 1, 1)) }); return; }
    add(new TubeGeometry(new CatmullRomCurve3(points, false, "centripetal"), fine ? points.length * 4 : points.length * 2, r, fine ? 8 : 4), colour, o);
  };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new Matrix4().compose(p3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), typeof s === "number" ? p3(s, s, s) : p3(...s));
  const box = (w, t, l, colour, x, y, z, o = {}) => add(new BoxGeometry(w, t, l), colour, { ...o, m: at(x, y, z, o.rx ?? 0) });
  return { h, add, tube, at, box, fine };
};
