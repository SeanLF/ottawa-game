export const fineSlot = <T>(
  visible: boolean,
  paint: number,
  geometry: number,
  near: ReadonlyMap<number, T>,
): T | undefined => (visible && paint >= 0 ? near.get(geometry) : undefined);

export const finePaint = (paint: number, shift: 16 | 8 | 0): number => {
  const code = paint < 0 ? -paint - 1 : paint;
  return (((code >> shift) & 255) / 255) ** 2;
};

export const fineBrake = (mark: number): number => Math.min(1, Math.max(0, Math.floor(mark + 0.02)));

const failed = [0b0000, 0b0001, 0b0010, 0b0100, 0b1000, 0b0011, 0b1100, 0b1111];
export const fineLamps = (mark: number): number => {
  if (mark < -0.5) return 0;
  const fault = mark < 2 ? Math.round(Math.max(0, mark % 1) * 10) : 0;
  return 0b1111 ^ (failed[fault] ?? 0);
};
