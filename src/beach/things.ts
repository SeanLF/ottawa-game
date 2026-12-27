import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Beach things as plain shapes. `dyed` parts take the colour of their canvas, `raw` parts keep their own: timber, white panels, rope. */
const WHITE = "#f0ebe0",
  TIMBER = "#b08a5a",
  DARK = "#7d5f3c",
  RED = "#c23b2a",
  PANELS = 8,
  WIDE = 1.2,
  TOP = 2.15,
  DROP = 0.42;
export const NET = { long: 8.5, top: 2.43, deep: 1 };
const dyed = (g: THREE.BufferGeometry, tone: string): THREE.BufferGeometry => {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(tone),
    n = flat.attributes.position.count,
    colour = new Float32Array(n * 3);
  for (let k = 0; k < n; k += 1) c.toArray(colour, k * 3);
  flat.deleteAttribute("uv");
  flat.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  flat.computeVertexNormals();
  return flat;
};
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  tone: string,
  lean = 0,
  roll = 0,
): THREE.BufferGeometry => dyed(new THREE.BoxGeometry(w, h, d).rotateX(lean).rotateZ(roll).translate(x, y, z), tone);
const beam = (
  a: [number, number, number],
  b: [number, number, number],
  thick: number,
  tone: string,
): THREE.BufferGeometry => {
  const from = new THREE.Vector3(...a),
    to = new THREE.Vector3(...b),
    way = to.clone().sub(from),
    g = new THREE.BoxGeometry(thick, way.length(), thick);
  return dyed(
    g
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
      .translate(...from.add(to).multiplyScalar(0.5).toArray()),
    tone,
  );
};
const one = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(parts);
  if (!g) throw new Error("beach parts do not fit together");
  return g;
};
const panels = (odd: 0 | 1, tone: string): THREE.BufferGeometry[] =>
  Array.from({ length: PANELS / 2 }, (_, k) => {
    const a = ((k * 2 + odd) / PANELS) * 2 * Math.PI,
      b = a + (2 * Math.PI) / PANELS,
      at = (r: number, t: number, y: number): number[] => [Math.cos(t) * r, y, Math.sin(t) * r],
      low = TOP - DROP,
      mid = 0.62;
    const [A, B, C, D, E, F] = [
        at(WIDE * mid, a, TOP - DROP * 0.42),
        at(WIDE * mid, b, TOP - DROP * 0.42),
        at(WIDE, a, low),
        at(WIDE, b, low),
        at(WIDE, a, low - 0.13),
        at(WIDE, b, low - 0.13),
      ],
      tip = [0, TOP, 0];
    return dyed(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute([tip, B, A, A, B, C, C, B, D, C, D, E, E, D, F].flat(), 3),
      ),
      tone,
    );
  });
const stripes = (odd: 0 | 1, tone: string): THREE.BufferGeometry[] =>
  Array.from({ length: odd ? 3 : 4 }, (_, k) => box(0.92, 0.024, 0.27, 0, 0.022, (k * 2 + odd - 3) * 0.27, tone));
/** Local axes: x to the side, y up, z towards the water. */
export const shapes = () => ({
  parasol: [
    one(panels(0, "#ffffff")),
    one([
      ...panels(1, WHITE),
      dyed(new THREE.CylinderGeometry(0.022, 0.026, TOP + 0.06, 6).translate(0, (TOP + 0.06) / 2, 0), TIMBER),
      dyed(new THREE.SphereGeometry(0.045, 6, 4).translate(0, TOP + 0.08, 0), TIMBER),
    ]),
  ],
  towel: [one(stripes(0, "#ffffff")), one(stripes(1, WHITE))],
  chair: [
    one([
      box(0.52, 0.025, 0.5, 0, 0.4, 0.02, "#ffffff", 0.12),
      box(0.52, 0.62, 0.025, 0, 0.7, -0.32, "#ffffff", -0.32),
    ]),
    one(
      [-0.29, 0.29].flatMap((x) => [
        beam([x, 0, 0.36], [x, 1.02, -0.44], 0.035, TIMBER),
        beam([x, 0, -0.42], [x, 0.46, 0.3], 0.035, TIMBER),
        box(0.05, 0.03, 0.56, x, 0.6, -0.02, TIMBER),
      ]),
    ),
  ],
  guard: [
    one([
      box(1.02, 0.5, 0.03, 0, 1.38, 0.62, RED),
      box(0.7, 0.1, 0.035, 0, 1.38, 0.63, WHITE),
      box(0.1, 0.38, 0.035, 0, 1.38, 0.63, WHITE),
    ]),
    one([
      ...[-0.5, 0.5].flatMap((x) => [
        beam([x * 1.5, 0, 0.85], [x, 1.85, 0.42], 0.1, TIMBER),
        beam([x * 1.5, 0, -0.85], [x, 2.75, -0.42], 0.1, TIMBER),
        beam([x, 2.1, 0.42], [x, 2.1, -0.4], 0.07, TIMBER),
        beam([x, 1.85, 0.42], [x, 2.1, 0.42], 0.07, TIMBER),
      ]),
      box(1.1, 0.06, 0.9, 0, 1.84, 0, DARK),
      box(1.05, 0.55, 0.05, 0, 2.35, -0.42, TIMBER),
      box(1.12, 0.05, 0.34, 0, 1.12, 0.78, DARK),
      ...[0.35, 0.75, 1.15, 1.5].map((y) =>
        beam([-0.75 + y * 0.135, y, -0.85 + y * 0.156], [0.75 - y * 0.135, y, -0.85 + y * 0.156], 0.07, TIMBER),
      ),
    ]),
  ],
  poles: [
    one([
      box(NET.long, 0.07, 0.012, 0, NET.top, 0, WHITE),
      box(NET.long, 0.05, 0.012, 0, NET.top - NET.deep, 0, WHITE),
    ]),
    one(
      [-1, 1].map((s) =>
        dyed(
          new THREE.CylinderGeometry(0.05, 0.06, NET.top + 0.1, 8).translate(
            (s * (NET.long + 0.5)) / 2,
            (NET.top + 0.1) / 2,
            0,
          ),
          DARK,
        ),
      ),
    ),
  ],
  lines: [
    one([
      box(8, 0.012, 0.05, 0, 0.012, 8, "#ffffff"),
      box(8, 0.012, 0.05, 0, 0.012, -8, "#ffffff"),
      box(0.05, 0.012, 16, 4, 0.012, 0, "#ffffff"),
      box(0.05, 0.012, 16, -4, 0.012, 0, "#ffffff"),
    ]),
  ],
  ball: [one([dyed(new THREE.SphereGeometry(0.105, 10, 7), "#f3e6a8")])],
});
export type Shape = keyof ReturnType<typeof shapes>;
export const canvas = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
/** The mesh of a net: threads close by, a pale veil from afar, so that it never flickers. */
export const mesh = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({
    color: "#e9e4d6",
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 1,
    depthWrite: false,
  });
  m.customProgramCacheKey = () => "beach net";
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vNet;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvNet = position.xy;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vNet;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nvec2 knot = vNet / 0.1, wide = fwidth(knot), cord = smoothstep(vec2(0.09) + wide, vec2(0.0), abs(fract(knot) - 0.5)); float fine = 1.0 - smoothstep(0.25, 0.8, max(wide.x, wide.y)); diffuseColor.a = mix(0.2, max(cord.x, cord.y) * 0.85, fine);",
      );
  };
  return m;
};
