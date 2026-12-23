export function makePointer(el, { onDown, onTap }) {
  const pointer = { yaw: 0, pitch: 0, use: 'camera' };
  let at = null;
  const release = () => {
    at = null;
  };
  el.addEventListener('pointerdown', (e) => {
    at = { x: e.clientX, y: e.clientY, moved: 0 };
    onDown();
  });
  el.addEventListener('pointermove', (e) => {
    if (!at) return;
    const dx = e.clientX - at.x;
    const dy = e.clientY - at.y;
    at.moved += Math.abs(dx) + Math.abs(dy);
    at.x = e.clientX;
    at.y = e.clientY;
    if (pointer.use !== 'look') return;
    pointer.yaw -= dx * 0.005;
    pointer.pitch = Math.max(-0.5, Math.min(0.9, pointer.pitch + dy * 0.003));
  });
  el.addEventListener('pointerup', (e) => {
    if (at && at.moved < 6 && pointer.use === 'camera') onTap(e);
    release();
  });
  el.addEventListener('pointercancel', release);
  el.addEventListener('wheel', onDown, { passive: true });
  pointer.centre = () => {
    pointer.yaw = pointer.pitch = 0;
  };
  return pointer;
}
