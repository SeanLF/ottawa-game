export const leaving = {
  brake: null as string | null,
  gas: true,
  then: null as (() => void) | null,
  ask: (_force = false, _then?: () => void): boolean => false,
};
