export type Ground = (x: number, y: number, near: number) => number;
const calmer = (back: number, front: number): number =>
  back * front <= 0
    ? Math.abs(back) < 0.35 && Math.abs(front) < 0.35
      ? (back + front) / 2
      : 0
    : Math.abs(back) < Math.abs(front)
      ? back
      : front;
export const upright = (ground: Ground, x: number, y: number, z: number, step = 0.7): [number, number, number] => {
  const slope = (dx: number, dy: number): number =>
      calmer((z - ground(x - dx, y - dy, z)) / step, (ground(x + dx, y + dy, z) - z) / step),
    a = slope(step, 0),
    b = slope(0, step),
    l = Math.hypot(a, b, 1);
  return [-a / l, 1 / l, b / l];
};
const BEND = 0.16;
const bend = (off: number, size: number): number => off / (1 + (off / (size * BEND)) ** 4);
export const lay = (ground: Ground, flat: Float32Array, side: number, size: number): Float32Array => {
  let now = new Float32Array(side * side);
  for (let k = 0; k < now.length; k += 1) {
    const z = flat[k * 3 + 2];
    now[k] = bend(ground(flat[k * 3], flat[k * 3 + 1], z) - z, size);
  }
  for (let turn = 0; turn < 10; turn += 1) {
    const next = new Float32Array(now.length);
    for (let j = 0; j < side; j += 1)
      for (let i = 0; i < side; i += 1) {
        const at = (a: number, b: number): number =>
          now[Math.max(0, Math.min(side - 1, b)) * side + Math.max(0, Math.min(side - 1, a))];
        next[j * side + i] = (at(i, j) * 4 + at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 8;
      }
    now = next;
  }
  return now;
};
