/** What is added to the kind of a path on a bridge that was not there in the 1890s. The shader leaves such a path out then, as the bridge is left out: else it hangs in the air. */
export const LATER = 16;
/** The kind of a path as its shader reads it. Only a path with a height of its own lies on a bridge; one on the ground stays, whatever leads over it. */
export const laidAs = (kind: number, onBridge: boolean, later: boolean): number =>
  onBridge && later ? kind + LATER : kind;
