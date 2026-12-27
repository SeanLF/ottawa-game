export const LATER = 16;
export const laidAs = (kind: number, onBridge: boolean, later: boolean): number =>
  onBridge && later ? kind + LATER : kind;
