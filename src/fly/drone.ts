import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { figure } from "../player/figure";
import { about } from "../rides/board";
import { tinted } from "../rides/parts";
import type { Flyer } from "./flight.ts";
import { aloft, eased, solid } from "./parts";

const R = 0.6,
  PLANK = 0.1,
  THICK = 0.045,
  OUT = 0.98,
  DUCT = 0.36,
  TALL = 0.13,
  FEET = 0.24,
  WOOD = [0xb07a45, 0xa36d3a, 0xbb8650, 0x9c6735],
  BRASS = 0xb98a35,
  CANVAS = 0xd9c9a3,
  DARK = 0x2b2622,
  CORNERS = [1, 3, 5, 7].map((k) => (k * Math.PI) / 4);
const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, tone: number) => {
  const way = b.clone().sub(a);
  return tinted(
    new THREE.CylinderGeometry(r, r, way.length(), 10)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
      .translate(...a.clone().add(b).multiplyScalar(0.5).toArray()),
    tone,
  );
};
const planks = (): THREE.BufferGeometry[] =>
  Array.from({ length: Math.round((2 * R) / PLANK) }, (_, k) => {
    const z = -R + (k + 0.5) * PLANK,
      edge = (at: number) => Math.sqrt(Math.max(0.0004, R * R - at * at)),
      a = z - PLANK / 2 + 0.003,
      b = z + PLANK / 2 - 0.003,
      line = new THREE.Shape([
        new THREE.Vector2(-edge(a), a),
        new THREE.Vector2(edge(a), a),
        new THREE.Vector2(edge(z), z),
        new THREE.Vector2(edge(b), b),
        new THREE.Vector2(-edge(b), b),
        new THREE.Vector2(-edge(z), z),
      ]);
    return tinted(
      new THREE.ExtrudeGeometry(line, { depth: THICK, bevelEnabled: false }).rotateX(Math.PI / 2),
      WOOD[(k * 7) % WOOD.length],
    );
  });
const ring = (r: number, wide: number, y: number, tone: number) =>
  tinted(new THREE.TorusGeometry(r, wide, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0), tone);
const ducts = (): THREE.BufferGeometry[] =>
  CORNERS.flatMap((a) => {
    const x = Math.cos(a) * OUT,
      z = Math.sin(a) * OUT;
    return [
      tinted(new THREE.CylinderGeometry(DUCT, DUCT * 0.95, TALL, 40, 1, true), CANVAS),
      ring(DUCT, 0.013, TALL / 2, WOOD[0]),
      ring(DUCT * 0.95, 0.013, -TALL / 2, WOOD[1]),
    ].map((g) => g.translate(x, -0.03, z));
  });
const metal = (): THREE.BufferGeometry[] => [
  ring(R + 0.004, 0.014, -THICK / 2, BRASS),
  ...CORNERS.flatMap((a) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      at = (r: number, y: number) => new THREE.Vector3(c * r, y, s * r);
    return [
      rod(at(R - 0.1, -0.07), at(OUT + DUCT * 0.95, -0.07), 0.013, BRASS),
      tinted(new THREE.CylinderGeometry(0.04, 0.05, 0.09, 16).translate(c * OUT, -0.035, s * OUT), BRASS),
      rod(at(R - 0.16, -0.05), at(R - 0.02, -FEET), 0.012, BRASS),
      tinted(
        new THREE.SphereGeometry(0.026, 12, 8).scale(1, 0.6, 1).translate(c * (R - 0.02), -FEET, s * (R - 0.02)),
        DARK,
      ),
    ];
  }),
];
/** Three wooden blades and the blur they make. */
const rotor = (floor: THREE.IUniform<number>) => {
  const whole = new THREE.Group(),
    blades = solid(
      mergeGeometries(
        [0, 1, 2].map((k) =>
          tinted(
            new THREE.BoxGeometry(DUCT * 0.86, 0.008, 0.05)
              .rotateX(0.3)
              .translate(DUCT * 0.46, 0, 0)
              .rotateY((k * Math.PI * 2) / 3),
            WOOD[2],
          ),
        ),
      ),
      floor,
    ),
    blur = new THREE.Mesh(
      new THREE.CircleGeometry(DUCT * 0.92, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x8a6a45,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
  whole.add(blades, blur);
  return { whole, blades };
};
/** A round wooden deck that four rotors in canvas rings carry. He stands on it as on the board. */
export const drone = async (scene: THREE.Scene, row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 },
    {
      id,
      bones,
      frames,
      board: { first, leans, rushes },
    } = await about(),
    me = await figure(id, bones, frames, floor, id, false, true, false, "ride"),
    all = new THREE.Group(),
    rotors = CORNERS.map(() => rotor(floor));
  all.add(
    me.whole,
    solid(mergeGeometries([...planks(), ...ducts()]), floor, { roughness: 0.75 }),
    solid(mergeGeometries(metal()), floor, { roughness: 0.35, metalness: 0.6 }),
  );
  rotors.forEach(({ whole }, k) => {
    whole.position.set(Math.cos(CORNERS[k]) * OUT, 0, Math.sin(CORNERS[k]) * OUT);
    all.add(whole);
  });
  all.name = "drone";
  all.visible = false;
  scene.add(all);
  let rush = 0,
    tip = 0,
    was = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    const t = uni.uT.value;
    if (dt) {
      rush += (Math.max(-1, Math.min(1, (p.ahead - was) / dt / 12)) - rush) * eased(5, dt);
      was = p.ahead;
    }
    tip += (-Math.max(-0.16, Math.min(0.3, p.ahead / 100 + rush * 0.12)) - tip) * eased(4, dt);
    floor.value = p.under(p.x, p.y);
    aloft(all, p, tip, p.lean, Math.sin(t * 2.3) * row.hover);
    rotors.forEach(({ blades }, k) => {
      blades.rotation.y += (k % 2 ? 1 : -1) * 47 * dt;
    });
    const lean = Math.max(0, Math.min(leans - 1, ((p.lean / row.bank + 1) / 2) * (leans - 1))),
      push = Math.max(0, Math.min(rushes - 1.001, ((rush + 1) / 2) * (rushes - 1))),
      low = Math.floor(push);
    me.play([first + low * leans, leans, 0, 0], lean, [first + (low + 1) * leans, leans, 0, 0], lean, push - low);
  };
};
