import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cameraPosition } from "three/tsl";
import { uni } from "../core/core";
import { billboard, flock } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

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
const leaf = (): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(slab(0.07, WAIST, LONG, [0, WAIST / 2, -LONG / 2]), 0xffffff, 1),
    tinted(slab(0.03, WAIST - 0.1, LONG - 0.1, [-0.05, WAIST / 2, -LONG / 2]), 0x2a2c2f, 0),
    tinted(slab(0.035, WINDOW, 0.05, [0, WAIST + WINDOW / 2, -LONG + 0.03]), 0x15171a, 0),
    tinted(slab(0.035, 0.05, LONG * 0.8, [0, WAIST + WINDOW, -LONG * 0.58]), 0x15171a, 0),
    tinted(slab(0.02, WINDOW, LONG * 0.74, [0, WAIST + WINDOW / 2, -LONG * 0.58]), 0x46525a, 0),
  ]);
export const signals = (scene: THREE.Scene) => {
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
  const glow = (name: "hazard" | "headlight" | "siren-red" | "siren-blue", wide: number, most: number) => {
    const lamps = flock(most, (spot) => {
      const eye = cameraPosition.sub(spot.xyz),
        far = eye.length();
      return billboard(name, {
        place: spot.xyz.add(eye.div(far).mul(0.12)),
        size: far.mul(0.006).add(now.night.mul(0.5)).add(0.42).mul(wide),
      });
    });
    scene.add(lamps.mesh);
    return lamps;
  };
  const lamps = glow("hazard", 1, MOST * 4),
    doors = add(leaf(), paint, MOST),
    holes = add(
      new THREE.PlaneGeometry(LONG, WAIST + WINDOW).rotateY(Math.PI / 2).translate(0, (WAIST + WINDOW) / 2, -LONG / 2),
      new THREE.MeshBasicMaterial({ color: 0x0b0c0e }),
      MOST,
    ),
    beams = glow("headlight", 1.7, MOST * 2),
    reds = glow("siren-red", 1.8, MOST),
    blues = glow("siren-blue", 1.8, MOST),
    glows = [lamps, beams, reds, blues],
    all = [doors, holes];
  doors.setColorAt(0, new THREE.Color(1, 1, 1));
  const at = new THREE.Vector3(),
    own = new THREE.Matrix4(),
    turn = new THREE.Matrix4(),
    size = new THREE.Vector3();
  const light = (to: typeof lamps, { x, y, z }: THREE.Vector3): void => {
    to.put(x, y, z);
  };
  const put = (mesh: THREE.InstancedMesh, m: THREE.Matrix4): void => {
    mesh.setMatrixAt(mesh.count, m);
    mesh.count += 1;
  };
  return {
    begin: (): void => {
      for (const m of all) m.count = 0;
      for (const g of glows) g.begin();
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
        for (const side of [-1, 1]) light(lamps, at.set(side * wide * 0.42, tall * y, z).applyMatrix4(place));
    },
    flash: (
      place: THREE.Matrix4,
      { front, wide, tall }: { front: number; wide: number; tall: number },
      since: number,
    ): void => {
      if ((since * 3.4) % 1 > 0.55 || beams.count > MOST * 2 - 2) return;
      for (const side of [-1, 1])
        light(beams, at.set(side * wide * 0.4, Math.min(0.72, tall * 0.42), front + 0.04).applyMatrix4(place));
    },
    siren: (place: THREE.Matrix4, at2: readonly [number, number, number][]): void => {
      at2.forEach((l, k) => {
        const t = (uni.uT.value * 1.5 + k * 0.5) % 1,
          lamp = k % 2 ? blues : reds;
        if (t < 0.16 || (t > 0.24 && t < 0.4)) light(lamp, at.set(...l).applyMatrix4(place));
      });
    },
    warns: (place: THREE.Matrix4, at2: readonly (readonly [number, number, number])[]): void => {
      at2.forEach((l, k) => {
        if ((uni.uT.value * 1.1 + k * 0.5) % 1 < 0.5) light(reds, at.set(...l).applyMatrix4(place));
      });
    },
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
      for (const g of glows) g.end();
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
