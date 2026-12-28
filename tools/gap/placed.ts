export type Triple = [number, number, number];

export const placed = ([x, y, z]: Triple, degrees: number): Triple => {
  const turn = (degrees * Math.PI) / 180,
    c = Math.cos(turn),
    s = Math.sin(turn);
  return [x * c - z * s, y, x * s + z * c];
};
