import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../core/core";
import type { Person } from "../people/folk";
import { rod, soft, tinted } from "../rides/parts";

const MOST = 8,
  WIDE = 0.52,
  HIGH = 0.95,
  BEND = 0.16,
  BLACK = 0x16181a,
  GREY = 0x3a3e42,
  /** Before his left side, and so high over the ground. */ HELD = new THREE.Vector3(0.1, 1.08, 0.42);
/** A shield of clear plastic with a black rim, bent a little towards him, and a plain bar across it to hold it by. */
const shape = (): { rim: THREE.BufferGeometry; pane: THREE.BufferGeometry } => {
  const bent = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const at = g.getAttribute("position");
    for (let k = 0; k < at.count; k += 1) at.setZ(k, at.getZ(k) - BEND * (at.getX(k) / (WIDE / 2)) ** 2 * 0.5);
    g.computeVertexNormals();
    return g;
  };
  const x = WIDE / 2,
    y = HIGH / 2,
    back = -BEND / 2,
    side = (s: number) => rod([s * x, -y, back], [s * x, y, back], 0.014, BLACK),
    across = (h: number) =>
      bent(tinted(new THREE.BoxGeometry(WIDE, 0.028, 0.028, 8, 1, 1).translate(0, h, 0), BLACK).toNonIndexed());
  const parts = [
    side(-1),
    side(1),
    across(-y),
    across(y),
    tinted(soft(0.3, 0.05, 0.03, 0.01).translate(0, 0.02, -0.05), GREY),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  return { rim: mergeGeometries(parts), pane: bent(new THREE.PlaneGeometry(WIDE, HIGH, 8, 1)) };
};
/** The shields in the hands of those who carry one. */
export const shields = (scene: THREE.Scene): ((all: readonly Person[]) => void) => {
  const { rim, pane } = shape(),
    many = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
      const mesh = new THREE.InstancedMesh(g, m, MOST);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false });
      scene.add(mesh);
      return mesh;
    };
  const both = [
    many(
      rim,
      patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), "sidearm", "", "", "", {
        color_fragment: "ploughed = 1.0;",
      }),
      "shield rims",
    ),
    many(
      pane,
      new THREE.MeshStandardMaterial({
        color: 0xb9c6cc,
        roughness: 0.15,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      "shields",
    ),
  ];
  const body = new THREE.Matrix4(),
    one = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3();
  return (all) => {
    const n = Math.min(MOST, all.length);
    for (let k = 0; k < n; k += 1) {
      const p = all[k];
      body
        .compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size))
        .multiply(one.makeTranslation(HELD));
      for (const mesh of both) mesh.setMatrixAt(k, body);
    }
    for (const mesh of both) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
};
