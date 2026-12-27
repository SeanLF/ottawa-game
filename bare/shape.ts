export interface Lists {
  position: Float32Array;
  how?: Float32Array;
  who?: Float32Array;
  tell?: Float32Array;
  rest?: Float32Array;
  color?: Float32Array;
  look?: Float32Array;
}
const DREAMT = 1.5,
  LATER = 7.5,
  DYED = -0.5,
  BYTE = 255,
  GAMMA = 2.2;
const BRICKS = [
  [0.33, 0.16, 0.11],
  [0.4, 0.24, 0.17],
  [0.46, 0.41, 0.34],
  [0.36, 0.34, 0.32],
  [0.52, 0.48, 0.41],
  [0.29, 0.19, 0.15],
] as const;
export const shown = ({ who, tell }: Lists, corner: number): boolean => {
  if (who) return who[corner * 4 + 1] - (who[corner * 4 + 1] >= LATER ? 8 : 0) <= DREAMT;
  if (!tell) return true;
  const when = tell[corner * 2 + 1];
  return when < 0.5 || (when >= 1.5 && when < 2.5) || when > 6.5;
};
export const lifted = ({ position, how, rest }: Lists): Float32Array<ArrayBuffer> => {
  const at = Float32Array.from(position);
  if (how) for (let k = 0; k < at.length / 3; k += 1) at[k * 3 + 1] += how[k * 4 + 3];
  if (rest) for (let k = 0; k < at.length / 3; k += 1) if (rest[k * 4 + 1] >= 3.5) at[k * 3 + 1] -= 0.5;
  return at;
};
export const wallTint = (seed: number, paint: number): readonly number[] => {
  if (paint >= DYED) return BRICKS[Math.floor(Math.abs(seed) * 7.31) % BRICKS.length];
  const dye = Math.max(-paint - 1, 0);
  return [Math.floor(dye / 65536), Math.floor((dye % 65536) / 256), dye % 256].map((v) => (v / BYTE) ** GAMMA);
};
export const twoSided = (index: Uint32Array, corners: number): Uint32Array<ArrayBuffer> => {
  const both = new Uint32Array(index.length * 2);
  both.set(index);
  for (let k = 0; k < index.length; k += 3)
    both.set([index[k] + corners, index[k + 2] + corners, index[k + 1] + corners], index.length + k);
  return both;
};
