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
export const hurls = (far: number, size: number): number => {
  const push = MOST * (1 - far / (REACH * Math.sqrt(size)));
  return push < LEAST ? 0 : push;
};
