const GAP = 140;
let last = 0;
export const rumble = (strong: number, weak: number, duration: number): void => {
  const now = performance.now();
  if (now - last < GAP) return;
  last = now;
  for (const p of navigator.getGamepads()) p?.vibrationActuator?.playEffect("dual-rumble", { startDelay: 0, duration, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {});
};
