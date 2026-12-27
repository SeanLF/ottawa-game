const FIRST = 0.35,
  NEXT = 0.14,
  LEANS = 0.5;
/** A stick or a cross held to one side goes one step at once, waits, and then goes on step by step. */
export const stepped = (wait: number, lean: number, dt: number): [step: -1 | 0 | 1, wait: number] => {
  if (Math.abs(lean) < LEANS) return [0, 0];
  const way = lean > 0 ? 1 : -1;
  if (wait === 0) return [way, FIRST];
  return wait - dt > 0 ? [0, wait - dt] : [way, NEXT];
};
