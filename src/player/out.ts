export const leaving = {
  brake: null as string | null,
  then: null as (() => void) | null,
  ask: (_force = false, _then?: () => void): boolean => false,
};
