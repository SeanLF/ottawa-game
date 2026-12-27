const SLACK = 24;
export const fingers = () => {
  const at = new Map<number, { x: number; y: number }>();
  let base = 0,
    pinching = false;
  const grip = () => {
    const all = [...at.values()],
      n = all.length || 1,
      [a, b] = all;
    return {
      x: all.reduce((s, p) => s + p.x, 0) / n,
      y: all.reduce((s, p) => s + p.y, 0) / n,
      wide: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    };
  };
  const settle = () => {
    base = grip().wide;
    pinching = false;
  };
  return {
    down: (e: PointerEvent) => {
      if (e.isPrimary) at.clear();
      at.set(e.pointerId, { x: e.clientX, y: e.clientY });
      settle();
      return at.size;
    },
    up: (e: PointerEvent) => {
      at.delete(e.pointerId);
      settle();
    },
    move: (e: PointerEvent) => {
      const was = grip();
      if (at.has(e.pointerId)) at.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = grip();
      pinching ||= at.size > 1 && Math.abs(now.wide - base) > SLACK;
      return { dx: now.x - was.x, dy: now.y - was.y, wider: pinching ? now.wide - was.wide : 0 };
    },
  };
};
