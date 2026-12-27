import * as THREE from "three";
import { onChip, patch } from "../core/core";
import { LEAFED } from "../people/clothes";
import { sendRows } from "../draw/rows";

const MOST = 240,
  STICK = 0.013,
  FOLDS = 12,
  /** White stands for the flag with the leaf. */ CANADA = new THREE.Color(1, 1, 1);
/** One metre of cloth, twice as long as high, on a stick that ends above it. `part` is 0 for the stick; its lower end goes as far down as the row says. */
const cloth = (): THREE.BufferGeometry => {
  const at: number[] = [],
    up: number[] = [],
    part: number[] = [],
    index: number[] = [];
  for (let k = 0; k <= FOLDS; k += 1)
    for (let q = 0; q <= 2; q += 1) {
      at.push(k / FOLDS, q / 4, 0);
      up.push(0, 0, 1);
      part.push(1);
      if (k < FOLDS && q < 2) {
        const a = k * 3 + q;
        index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  const from = at.length / 3,
    sides = 5;
  for (let k = 0; k < sides; k += 1)
    for (const y of [-1, 0.56]) {
      const a = (k / sides) * Math.PI * 2;
      at.push(Math.cos(a), y, Math.sin(a));
      up.push(Math.cos(a), 0, Math.sin(a));
      part.push(0);
    }
  for (let k = 0; k < sides; k += 1) {
    const a = from + k * 2,
      b = from + ((k + 1) % sides) * 2;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("part", new THREE.Float32BufferAttribute(part, 1))
    .setIndex(index);
};
/** Flags in hands and on poles, of Canada or in one plain colour: one draw. Each has the length of its stick under the cloth, a beat of its own, how much it flutters, and how thick the stick is, in lengths of its cloth. */
export const flags = async (scene: THREE.Object3D) => {
  const paint = patch(
      new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }),
      "small flags",
      "attribute float part; attribute vec4 own; varying vec3 vFlag; varying float vFold;",
      `
vFlag = vec3(position.xy, part); vFold = 0.0;
if (part > 0.5) { float x = position.x, w = 7.0 * x - uT * (6.0 + own.z * 10.0) + own.y; transformed.z = own.z * x * sin(w); transformed.y -= 0.10 * x * x * (1.0 - own.z) + 0.02 * x * sin(w * 0.7); vFold = own.z * cos(w) * 3.0; }
else { transformed.xz *= own.w; if (position.y < 0.0) transformed.y = -own.x; }`,
      `varying vec3 vFlag; varying float vFold;\n${LEAFED}`,
      {
        color_fragment: `if (vFlag.z > 0.5 && vColor.r + vColor.g + vColor.b < 2.99) diffuseColor.rgb = vColor.rgb * (1.0 + 0.22 * vFold); else if (vFlag.z > 0.5) { bool red1 = abs(vFlag.x - 0.5) > 0.25 || leafAt(vec2((vFlag.x - 0.5) * 47.5, 11.5 - (vFlag.y - 0.25) * 47.5)); diffuseColor.rgb = (red1 ? vec3(0.56, 0.008, 0.014) : vec3(0.84, 0.83, 0.80)) * (1.0 + 0.22 * vFold); } else diffuseColor.rgb = vec3(0.36, 0.21, 0.10);`,
      },
    ),
    mesh = Object.assign(new THREE.InstancedMesh(cloth(), paint, MOST), {
      frustumCulled: false,
      visible: false,
      receiveShadow: true,
      name: "festival flags",
    }),
    own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute("own", own);
  mesh.setColorAt(0, CANADA);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  await onChip()?.compileAsync(mesh, new THREE.PerspectiveCamera());
  scene.add(mesh);
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    way = new THREE.Euler(0, 0, 0, "YXZ");
  return {
    begin: (): void => {
      mesh.count = 0;
      mesh.visible = false;
    },
    /** Where the cloth begins at the bottom, its length, the stick below it, the way the wind blows, and how far the stick leans. */
    put: (
      x: number,
      y: number,
      z: number,
      long: number,
      stick: number,
      blows: number,
      lean: number,
      beat: number,
      flutter: number,
      thick = STICK,
      colour = CANADA,
    ): void => {
      if (mesh.count >= MOST) return;
      mesh.setMatrixAt(
        mesh.count,
        place.compose(at.set(x, z, -y), turn.setFromEuler(way.set(0, blows, lean)), size.setScalar(long)),
      );
      mesh.setColorAt(mesh.count, colour);
      own.setXYZW(mesh.count, stick / long, beat, flutter, thick / long);
      mesh.count += 1;
      mesh.visible = true;
      sendRows(mesh.instanceMatrix, mesh.count);
      sendRows(own, mesh.count);
      if (mesh.instanceColor) sendRows(mesh.instanceColor, mesh.count);
    },
  };
};
