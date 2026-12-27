/** Who may be thrown at all: grown people nobody spares, and nobody at the War Memorial. */
export const mayBeHit = ({
  child,
  spared,
  pram,
  grave,
}: {
  child: boolean;
  spared: boolean;
  pram: boolean;
  grave: boolean;
}): boolean => !child && !spared && !pram && !grave;
const REACH = 11,
  MOST = 13,
  LEAST = 2.5;
/** How fast something that bursts throws somebody at that distance, in m/s; 0 is too far away. `size` is 1 for a small plane. */
export const hurls = (far: number, size: number): number => {
  const push = MOST * (1 - far / (REACH * Math.sqrt(size)));
  return push < LEAST ? 0 : push;
};
