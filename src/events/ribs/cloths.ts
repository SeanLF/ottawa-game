import * as THREE from "three";
import { patch } from "../../core/core";
import { unpack } from "../../packed/packed";
import table from "./crews.json";
import { CLOTH, cornerOf, FACE, sheetOf } from "./face";

const MOST = 12,
  SHEET = "/models/feasts/ribs-1.ktx2",
  PLANE = 1.95,
  BEND = 0.6,
  CELL = 0.43,
  COUNTER = { left: -5.76, right: 2.44, top: 1.06, out: 1.965 },
  HINGE = FACE.wide / 2 - FACE.wing;
/** The front with its turned ends and the cloths of the counter. `face` is where on the front a corner lies: metres from the left and from the top; `hung` says how freely it moves. */
const front = (): THREE.BufferGeometry => {
  const at: number[] = [],
    up: number[] = [],
    face: number[] = [],
    index: number[] = [];
  const sheet = (
    n: number,
    m: number,
    put: (u: number, v: number) => { p: number[]; f: number[]; hung: number },
    out: number[],
  ): void => {
    const o = at.length / 3;
    for (let b = 0; b <= m; b += 1)
      for (let a = 0; a <= n; a += 1) {
        const { p, f, hung } = put(a / n, b / m);
        at.push(...p);
        up.push(...out);
        face.push(...f, hung);
        if (a < n && b < m) {
          const k = o + b * (n + 1) + a;
          index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
        }
      }
  };
  const tall = FACE.foot + FACE.tall,
    c = Math.cos(BEND),
    s = Math.sin(BEND),
    m = Math.ceil(FACE.tall / CELL);
  sheet(
    Math.ceil((2 * HINGE) / CELL),
    m,
    (u, v) => ({
      p: [-HINGE + 2 * HINGE * u, tall - FACE.tall * v, PLANE],
      f: [FACE.wing + 2 * HINGE * u, FACE.tall * v],
      hung: 1,
    }),
    [0, 0, 1],
  );
  sheet(
    2,
    m,
    (u, v) => ({
      p: [-HINGE - c * FACE.wing * (1 - u), tall - FACE.tall * v, PLANE + s * FACE.wing * (1 - u)],
      f: [FACE.wing * u, FACE.tall * v],
      hung: 0,
    }),
    [s, 0, c],
  );
  sheet(
    2,
    m,
    (u, v) => ({
      p: [HINGE + c * FACE.wing * u, tall - FACE.tall * v, PLANE + s * FACE.wing * u],
      f: [FACE.wide - FACE.wing + FACE.wing * u, FACE.tall * v],
      hung: 0,
    }),
    [-s, 0, c],
  );
  const [x, y, wide, high] = CLOTH;
  for (const from of [COUNTER.left, COUNTER.right])
    sheet(
      1,
      1,
      (u, v) => ({
        p: [from + wide * u, COUNTER.top - high * v, COUNTER.out],
        f: [x + wide * u, y + high * v],
        hung: 0,
      }),
      [0, 0, 1],
    );
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(up, 3))
    .setAttribute("face", new THREE.Float32BufferAttribute(face, 3))
    .setIndex(index);
};
export interface Hung {
  x: number;
  y: number;
  z: number;
  turn: number;
  crew: number;
}
/** The drawn cloths of all rib stands in one draw, from one packed sheet. */
export const cloths = async (scene: THREE.Object3D) => {
  const sheet = await unpack(SHEET, { colorSpace: THREE.SRGBColorSpace }),
    { wide, tall } = sheetOf(table.crews.length),
    corner = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2),
    shape = front().setAttribute("corner", corner);
  const stuff = patch(
      new THREE.MeshStandardMaterial({ map: sheet, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82 }),
      "rib cloths",
      "attribute vec3 face; attribute vec2 corner; varying vec2 vFace;",
      `vFace = face.xy; vMapUv = (corner + face.xy * ${FACE.dots.toFixed(1)}) / vec2(${wide.toFixed(1)}, ${tall.toFixed(1)});
transformed.z += face.z * 0.022 * sin(position.x * 2.1 + uT * 1.3 + corner.x) * sin(position.y * 1.7 - uT * 0.9 + corner.y);`,
      "varying vec2 vFace;",
      {
        map_fragment: `float foldR = noise2(vFace * vec2(1.1, 2.7) + 3.0) * 0.6 + noise2(vFace * vec2(3.7, 1.3)) * 0.4; diffuseColor.rgb *= 0.86 + 0.22 * foldR; if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42), 0.45) * 0.6;`,
        emissivemap_fragment: `totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.76, 0.48) * uNight * (0.10 + 0.55 * exp(-1.1 * vFace.y) + 0.5 * exp(-1.0 * abs(${FACE.tall.toFixed(2)} - vFace.y)));`,
      },
    ),
    mesh = Object.assign(new THREE.InstancedMesh(shape, stuff, MOST), {
      name: "rib cloths",
      castShadow: true,
      receiveShadow: true,
      visible: false,
      count: 0,
    }),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3(1, 1, 1);
  scene.add(mesh);
  return {
    show: (all: readonly Hung[]): void => {
      all.slice(0, MOST).forEach((h, k) => {
        mesh.setMatrixAt(
          k,
          place.compose(at.set(h.x, h.z, -h.y), turn.setFromAxisAngle(up, h.turn + Math.PI / 2), size),
        );
        corner.setXY(k, ...cornerOf(h.crew));
      });
      Object.assign(mesh, { count: Math.min(MOST, all.length), visible: all.length > 0 });
      mesh.instanceMatrix.needsUpdate = true;
      corner.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
};
/** Where the flags stand on the scaffold: metres along the front, and how high. */
export const POLES = { along: [-HINGE, -2.415, 2.415, HINGE], ahead: 1.89, up: FACE.foot + FACE.tall + 0.75 } as const;
