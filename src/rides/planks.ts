import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { soft, tinted } from "./parts";

const HICKORY = 0xa8703c,
  TIP = 0x8f2f2a,
  BINDING = 0x34393c,
  BAMBOO = 0xc9a464,
  CORK = 0x8a6a45,
  LEATHER = 0x4a3424,
  LONG = 1.96,
  WIDE = 0.05;
/** How high the sole stands over the snow on a ski. */
export const DECK = 0.03;
/** A wooden ski by the ball of the foot: x ahead, the tip bent up and narrow, the tail straight. */
export const ski = (): THREE.BufferGeometry => {
  const bits = 46,
    side = new THREE.Shape(),
    low = (x: number) => 0.16 * Math.max(0, (x - 0.76) / 0.3) ** 2.1 + 0.012 * Math.max(0, (-0.82 - x) / 0.1) ** 2,
    thick = (x: number) => 0.007 + 0.012 * Math.max(0, 1 - Math.abs(x + 0.05) / 0.9),
    at = (k: number) => 1.05 - (LONG * k) / bits;
  side.moveTo(at(0), low(at(0)));
  for (let k = 1; k <= bits; k += 1) side.lineTo(at(k), low(at(k)));
  for (let k = bits; k >= 0; k -= 1) side.lineTo(at(k), low(at(k)) + thick(at(k)));
  const board = new THREE.ExtrudeGeometry(side, { depth: WIDE, bevelEnabled: false, steps: 1 }).translate(
      0,
      0,
      -WIDE / 2,
    ),
    p = board.getAttribute("position");
  for (let k = 0; k < p.count; k += 1)
    p.setZ(
      k,
      p.getZ(k) *
        (1 - 0.12 * Math.max(0, 1 - Math.abs(p.getX(k)) / 0.7)) *
        Math.sqrt(Math.max(0.02, Math.min(1, (1.055 - p.getX(k)) / 0.16))),
    );
  board.computeVertexNormals();
  const parts = [tinted(board, HICKORY)],
    c = parts[0].getAttribute("color"),
    q = parts[0].getAttribute("position"),
    red = new THREE.Color(TIP);
  for (let k = 0; k < c.count; k += 1)
    if (q.getX(k) > 0.78 || (q.getX(k) > 0.68 && q.getX(k) < 0.73)) c.setXYZ(k, red.r, red.g, red.b);
  parts.push(
    tinted(soft(0.085, 0.014, 0.07, 0.005).translate(0.02, 0.026, 0), BINDING),
    tinted(soft(0.03, 0.03, 0.075, 0.008).translate(0.065, 0.034, 0), BINDING),
    tinted(soft(0.05, 0.006, 0.05, 0.002).translate(-0.19, 0.021, 0), BINDING),
  );
  return mergeGeometries(parts);
};
/** A bamboo pole that hangs from the hand along -y, one metre stands for its whole length up to the basket. */
export const pole = (long: number): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.0085, 0.0065, long, 9).translate(0, -long / 2, 0), BAMBOO),
    tinted(new THREE.CylinderGeometry(0.0145, 0.0125, 0.13, 10).translate(0, 0.012, 0), CORK),
    tinted(new THREE.TorusGeometry(0.036, 0.0035, 6, 18).rotateX(Math.PI / 2).translate(0, -long + 0.075, 0), LEATHER),
    ...[0, 1].map((k) =>
      tinted(
        soft(0.07, 0.004, 0.006, 0.0015)
          .rotateY((k * Math.PI) / 2)
          .translate(0, -long + 0.075, 0),
        LEATHER,
      ),
    ),
    ...[0.3, 0.62, 0.92].map((y) =>
      tinted(new THREE.CylinderGeometry(0.0095, 0.0095, 0.008, 9).translate(0, -y, 0), CORK),
    ),
  ]);
