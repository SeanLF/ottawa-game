type Pad = Pick<Gamepad, "index" | "axes" | "buttons">;
const DEAD = 0.15,
  SOFT = 0.3;
const used = ({ axes, buttons }: Pad): boolean =>
  buttons.some((b) => b.pressed || b.value > SOFT) || axes.slice(0, 4).some((v) => Math.abs(v) > DEAD);
/** The controller in somebody's hands: the one that is used now, and else the one that was used last. The one we follow keeps its turn while it is in use. */
export const holderOf = <P extends Pad>(pads: readonly P[], was: Pick<Pad, "index"> | null): P | null => {
  const same = pads.find((p) => p.index === was?.index);
  return (same && used(same) ? same : pads.find(used)) ?? same ?? pads[0] ?? null;
};
