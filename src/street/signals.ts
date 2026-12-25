import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core";

const MOST = 48, LONG = 1.08, HINGE = 0.62, SILL = 0.34, WAIST = 0.6, WINDOW = 0.42, OPEN = 1.15;
const tinted = (g: THREE.BufferGeometry, tone: number, own: number): THREE.BufferGeometry => { const n = g.getAttribute("position").count, c = new THREE.Color(tone); g.deleteAttribute("uv"); g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); g.setAttribute("own", new THREE.Float32BufferAttribute(new Array<number>(n).fill(own), 1)); return g; };
const slab = (x: number, y: number, z: number, at: [number, number, number]): THREE.BufferGeometry => new THREE.BoxGeometry(x, y, z).translate(...at);
/** The door hangs on its front edge at 0,0,0 and reaches back. Only its panel takes the paint of the car. */
const leaf = (): THREE.BufferGeometry => mergeGeometries([tinted(slab(0.07, WAIST, LONG, [0, WAIST / 2, -LONG / 2]), 0xffffff, 1), tinted(slab(0.03, WAIST - 0.1, LONG - 0.1, [-0.05, WAIST / 2, -LONG / 2]), 0x2a2c2f, 0), tinted(slab(0.035, WINDOW, 0.05, [0, WAIST + WINDOW / 2, -LONG + 0.03]), 0x15171a, 0), tinted(slab(0.035, 0.05, LONG * 0.8, [0, WAIST + WINDOW, -LONG * 0.58]), 0x15171a, 0), tinted(slab(0.02, WINDOW, LONG * 0.74, [0, WAIST + WINDOW / 2, -LONG * 0.58]), 0x46525a, 0)]);
/** What shows that a driver took fright: hazard lights, and the door he left open. */
export const signals = (scene: THREE.Scene) => {
  const lamp = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: uni.uNight },
    vertexShader: "uniform float uNight; varying vec2 p; void main() { p = position.xy * 2.0; vec4 v = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * (0.42 + 0.5 * uNight + 0.006 * length(v.xyz)); v.z += 0.12; gl_Position = projectionMatrix * v; }",
    fragmentShader: "varying vec2 p; void main() { float r = max(0.0, 1.0 - length(p)); gl_FragColor = vec4(vec3(1.0, 0.45, 0.03) * r * r * 1.6 + vec3(1.0, 0.75, 0.35) * pow(r, 7.0), 1.0); }" });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
  paint.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float own;").replace("#include <color_vertex>", THREE.ShaderChunk.color_vertex.replace("vColor.rgb *= instanceColor.rgb;", "vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, own);")); };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, most: number, order = 0): THREE.InstancedMesh => { const mesh = new THREE.InstancedMesh(g, m, most); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; mesh.visible = false; scene.add(mesh); return mesh; };
  const lamps = add(new THREE.PlaneGeometry(1, 1), lamp, MOST * 4, 13), doors = add(leaf(), paint, MOST), holes = add(new THREE.PlaneGeometry(LONG, WAIST + WINDOW).rotateY(Math.PI / 2).translate(0, (WAIST + WINDOW) / 2, -LONG / 2), new THREE.MeshBasicMaterial({ color: 0x0b0c0e }), MOST), all = [lamps, doors, holes];
  doors.setColorAt(0, new THREE.Color(1, 1, 1));
  const at = new THREE.Vector3(), own = new THREE.Matrix4(), turn = new THREE.Matrix4(), size = new THREE.Vector3();
  const put = (mesh: THREE.InstancedMesh, m: THREE.Matrix4): void => { mesh.setMatrixAt(mesh.count, m); mesh.count += 1; };
  return {
    begin: (): void => { for (const m of all) m.count = 0; },
    hazard: (place: THREE.Matrix4, { front, rear, wide, tall }: { front: number; rear: number; wide: number; tall: number }, luck: number): void => {
      if ((uni.uT.value * 1.45 + luck) % 1 > 0.5 || lamps.count > MOST * 4 - 4) return;
      for (const [z, y] of [[front - 0.12, 0.42], [rear + 0.08, 0.52]]) for (const side of [-1, 1]) put(lamps, own.makeTranslation(at.set(side * wide * 0.42, tall * y, z).applyMatrix4(place)));
    },
    /** `open` goes from 0 to 1. The driver sits on the left. */
    door: (place: THREE.Matrix4, open: number, tone: THREE.Color, { wide, tall }: { wide: number; tall: number }): void => {
      if (open <= 0 || doors.count >= MOST) return;
      const high = Math.min(1.3, tall / 1.54);
      own.copy(place).multiply(turn.makeTranslation(wide / 2 + 0.02, SILL * high, HINGE)).scale(size.set(1, high, 1));
      put(holes, own);
      doors.setColorAt(doors.count, tone);
      put(doors, own.multiply(turn.makeRotationY(-OPEN * open)));
    },
    end: (): void => { for (const m of all) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } },
  };
};
export type Signals = ReturnType<typeof signals>;
