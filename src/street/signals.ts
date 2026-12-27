import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";

const MOST = 48,
  LONG = 1.08,
  HINGE = 0.62,
  SILL = 0.34,
  WAIST = 0.6,
  WINDOW = 0.42,
  OPEN = 1.15;
const tinted = (g: THREE.BufferGeometry, tone: number, own: number): THREE.BufferGeometry => {
  const n = g.getAttribute("position").count,
    c = new THREE.Color(tone);
  g.deleteAttribute("uv");
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  g.setAttribute("own", new THREE.Float32BufferAttribute(new Array<number>(n).fill(own), 1));
  return g;
};
const slab = (x: number, y: number, z: number, at: [number, number, number]): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x, y, z).translate(...at);
/** The door hangs on its front edge at 0,0,0 and reaches back. Only its panel takes the paint of the car. */
const leaf = (): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(slab(0.07, WAIST, LONG, [0, WAIST / 2, -LONG / 2]), 0xffffff, 1),
    tinted(slab(0.03, WAIST - 0.1, LONG - 0.1, [-0.05, WAIST / 2, -LONG / 2]), 0x2a2c2f, 0),
    tinted(slab(0.035, WINDOW, 0.05, [0, WAIST + WINDOW / 2, -LONG + 0.03]), 0x15171a, 0),
    tinted(slab(0.035, 0.05, LONG * 0.8, [0, WAIST + WINDOW, -LONG * 0.58]), 0x15171a, 0),
    tinted(slab(0.02, WINDOW, LONG * 0.74, [0, WAIST + WINDOW / 2, -LONG * 0.58]), 0x46525a, 0),
  ]);
/** What shows that a driver took fright: hazard lights, and the door he left open. */
export const signals = (scene: THREE.Scene) => {
  const glow = (rim: string, core: string): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uNight: uni.uNight },
        vertexShader:
          "uniform float uNight; varying vec2 p; void main() { p = position.xy * 2.0; vec4 v = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * (0.42 + 0.5 * uNight + 0.006 * length(v.xyz)); v.z += 0.12; gl_Position = projectionMatrix * v; }",
        fragmentShader: `varying vec2 p; void main() { float r = max(0.0, 1.0 - length(p)); gl_FragColor = vec4(vec3(${rim}) * r * r * 1.6 + vec3(${core}) * pow(r, 7.0), 1.0); }`,
      }),
    lamp = glow("1.0, 0.45, 0.03", "1.0, 0.75, 0.35"),
    white = glow("0.95, 0.97, 1.0", "2.0, 2.0, 2.0"),
    red = glow("1.0, 0.05, 0.04", "1.0, 0.5, 0.45"),
    blue = glow("0.05, 0.16, 1.0", "0.5, 0.65, 1.0");
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
  paint.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float own;")
      .replace(
        "#include <color_vertex>",
        THREE.ShaderChunk.color_vertex.replace(
          "vColor.rgb *= instanceColor.rgb;",
          "vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, own);",
        ),
      );
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, most: number, order = 0): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(g, m, most);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const lamps = add(new THREE.PlaneGeometry(1, 1), lamp, MOST * 4, 13),
    doors = add(leaf(), paint, MOST),
    holes = add(
      new THREE.PlaneGeometry(LONG, WAIST + WINDOW).rotateY(Math.PI / 2).translate(0, (WAIST + WINDOW) / 2, -LONG / 2),
      new THREE.MeshBasicMaterial({ color: 0x0b0c0e }),
      MOST,
    ),
    beams = add(new THREE.PlaneGeometry(1.7, 1.7), white, MOST * 2, 13),
    reds = add(new THREE.PlaneGeometry(1.8, 1.8), red, MOST, 13),
    blues = add(new THREE.PlaneGeometry(1.8, 1.8), blue, MOST, 13),
    all = [lamps, beams, reds, blues, doors, holes];
  doors.setColorAt(0, new THREE.Color(1, 1, 1));
  const at = new THREE.Vector3(),
    own = new THREE.Matrix4(),
    turn = new THREE.Matrix4(),
    size = new THREE.Vector3();
  const put = (mesh: THREE.InstancedMesh, m: THREE.Matrix4): void => {
    mesh.setMatrixAt(mesh.count, m);
    mesh.count += 1;
  };
  return {
    begin: (): void => {
      for (const m of all) m.count = 0;
    },
    hazard: (
      place: THREE.Matrix4,
      { front, rear, wide, tall }: { front: number; rear: number; wide: number; tall: number },
      luck: number,
    ): void => {
      if ((uni.uT.value * 1.45 + luck) % 1 > 0.5 || lamps.count > MOST * 4 - 4) return;
      for (const [z, y] of [
        [front - 0.12, 0.42],
        [rear + 0.08, 0.52],
      ])
        for (const side of [-1, 1])
          put(lamps, own.makeTranslation(at.set(side * wide * 0.42, tall * y, z).applyMatrix4(place)));
    },
    /** Full beam at whoever stands before it: three times, `since` seconds after the first. */
    flash: (
      place: THREE.Matrix4,
      { front, wide, tall }: { front: number; wide: number; tall: number },
      since: number,
    ): void => {
      if ((since * 3.4) % 1 > 0.55 || beams.count > MOST * 2 - 2) return;
      for (const side of [-1, 1])
        put(
          beams,
          own.makeTranslation(at.set(side * wide * 0.4, Math.min(0.72, tall * 0.42), front + 0.04).applyMatrix4(place)),
        );
    },
    /** The bar on the roof of a patrol car: red and blue in turn, each with a short double blink. */
    siren: (place: THREE.Matrix4, at2: readonly [number, number, number][]): void => {
      at2.forEach((l, k) => {
        const t = (uni.uT.value * 1.5 + k * 0.5) % 1,
          mesh = k % 2 ? blues : reds;
        if ((t < 0.16 || (t > 0.24 && t < 0.4)) && mesh.count < MOST)
          put(mesh, own.makeTranslation(at.set(...l).applyMatrix4(place)));
      });
    },
    /** The red lights of a school bus that lets children off: left and right in turn. */
    warns: (place: THREE.Matrix4, at2: readonly (readonly [number, number, number])[]): void => {
      at2.forEach((l, k) => {
        if ((uni.uT.value * 1.1 + k * 0.5) % 1 < 0.5 && reds.count < MOST)
          put(reds, own.makeTranslation(at.set(...l).applyMatrix4(place)));
      });
    },
    /** `open` goes from 0 to 1. The driver sits on the left. */
    door: (
      place: THREE.Matrix4,
      open: number,
      tone: THREE.Color,
      { wide, tall }: { wide: number; tall: number },
    ): void => {
      if (open <= 0 || doors.count >= MOST) return;
      const high = Math.min(1.3, tall / 1.54);
      own
        .copy(place)
        .multiply(turn.makeTranslation(wide / 2 + 0.02, SILL * high, HINGE))
        .scale(size.set(1, high, 1));
      put(holes, own);
      doors.setColorAt(doors.count, tone);
      put(doors, own.multiply(turn.makeRotationY(-OPEN * open)));
    },
    end: (): void => {
      for (const m of all) {
        m.visible = m.count > 0;
        if (m.count) {
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
      }
    },
  };
};
export type Signals = ReturnType<typeof signals>;
