import { lineAt } from './geom.js';

/** @typedef {import('./geom.js').Line} Line */
/** @typedef {{ d: number, side: number, dir: 1 | -1 }} Pose */
/** @typedef {{ part: string, turn: number, ahead: number }} Section */
/**
 * @typedef {object} Part
 * @property {number[]} ends
 * @property {number[]} doors
 * @property {number[][]} seats
 * @property {number[][]} straps
 * @property {number[][]} bays
 * @property {number[] | null} driver
 * @property {number[]} boards
 * @property {number[]} room
 */
/**
 * @typedef {object} Spec
 * @property {number} long
 * @property {number} wide
 * @property {number} floor
 * @property {number} leaf
 * @property {number} joint
 * @property {{ low: number, rise: number, from: number, over: number }} sheer
 * @property {Section[]} sections
 * @property {Record<string, Part>} parts
 */
/** @typedef {{ x: number, z: number, yaw: number, part: string, bend: number }} Frame */

export const SPEED = 9;
export const SIDE = 1.8;
export const END = 20;
export const RAIL = 0.34;
const CREEP = 3.4;
const FEEL = 1.5;
const AXLE = 2;

/**
 * @param {number} length
 * @param {number} u
 * @returns {Pose}
 */
export function poseAt(length, u) {
  const lap = length * 2;
  const at = ((u % lap) + lap) % lap;
  const far = (at - length + END) / (END * 2);
  if (far > 0 && far < 1)
    return {
      d: length - END + CREEP * Math.sin(Math.PI * far),
      side: SIDE * Math.cos(Math.PI * far),
      dir: far < 0.5 ? 1 : -1,
    };
  const near = (((at + END) % lap) + lap) % lap;
  if (near < END * 2) {
    const q = near / (END * 2);
    return { d: END - CREEP * Math.sin(Math.PI * q), side: -SIDE * Math.cos(Math.PI * q), dir: q < 0.5 ? -1 : 1 };
  }
  return at < length ? { d: at, side: SIDE, dir: 1 } : { d: lap - at, side: -SIDE, dir: -1 };
}

/**
 * @param {Line} line
 * @param {Pose} pose
 * @param {number} ahead
 */
export function railAt(line, { d, side }, ahead) {
  const [a, b] = [lineAt(line, d + ahead - FEEL, {}), lineAt(line, d + ahead + FEEL, {})];
  const far = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const [dx, dz] = [(b.x - a.x) / far, (b.z - a.z) / far];
  return { x: (a.x + b.x) / 2 - dz * side, z: (a.z + b.z) / 2 + dx * side, dx, dz };
}

/**
 * @param {Line} line
 * @param {Pose} pose
 * @param {Spec} spec
 * @returns {Frame[]}
 */
export function framesOf(line, pose, { sections, parts }) {
  const core = (sections.length - 1) / 2;
  const [low, high] = parts[sections[core].part].ends;
  const [back, front] = [railAt(line, pose, low), railAt(line, pose, high)];
  const yaw = Math.atan2(front.x - back.x, front.z - back.z);
  /** @type {Frame[]} */
  const out = [];
  out[core] = { x: (back.x + front.x) / 2, z: (back.z + front.z) / 2, yaw, part: sections[core].part, bend: 0 };
  for (const way of [1, -1]) {
    let [x, z] = [out[core].x + Math.sin(yaw) * high * way, out[core].z + Math.cos(yaw) * high * way];
    for (let i = core - way; sections[i]; i -= way) {
      const { part, ahead } = sections[i];
      const [near, far] = parts[part].ends;
      const goal = railAt(line, pose, ahead + (sections[i - way] ? far : AXLE) * way);
      const turn = Math.atan2(goal.x - x, goal.z - z);
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      out[i] = { x: x - s * near, z: z - c * near, yaw: turn, part, bend: 0 };
      x = out[i].x + s * far;
      z = out[i].z + c * far;
    }
  }
  for (let i = 0; i < out.length - 1; i++) {
    const [a, b] = [out[i], out[i + 1]].map((f, k) => f.yaw + (sections[i + k].turn ? Math.PI : 0));
    out[i].bend = Math.atan2(Math.sin(a - b), Math.cos(a - b)) / 2;
  }
  return out;
}

/**
 * @param {Frame} frame
 * @param {number[]} spot
 */
export function placeIn({ x, z, yaw }, [px, py, pz, turn = 0]) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x + px * c + pz * s, y: RAIL + py, z: z + pz * c - px * s, yaw: yaw + (turn * Math.PI) / 180 };
}

/**
 * @param {Frame} frame
 * @param {number} x
 * @param {number} z
 */
export function within(frame, x, z) {
  const [s, c] = [Math.sin(frame.yaw), Math.cos(frame.yaw)];
  const [dx, dz] = [x - frame.x, z - frame.z];
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
