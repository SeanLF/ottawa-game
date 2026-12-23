const unit = (v) => Math.max(-1, Math.min(1, v));

export function makePointer(el, { onDown, onTap }) {
  const pointer = { yaw: 0, pitch: 0, stick: null, held: false, use: 'camera' };
  let at = null;
  const release = () => {
    at = null;
    pointer.held = false;
    pointer.stick = null;
  };
  el.addEventListener('pointerdown', (e) => {
    at = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: 0 };
    pointer.held = true;
    onDown();
  });
  el.addEventListener('pointermove', (e) => {
    if (!at) return;
    const dx = e.clientX - at.x;
    const dy = e.clientY - at.y;
    at.moved += Math.abs(dx) + Math.abs(dy);
    at.x = e.clientX;
    at.y = e.clientY;
    if (pointer.use === 'camera') return;
    if (pointer.use === 'steer' && e.pointerType === 'touch') {
      pointer.stick = [unit((e.clientX - at.x0) / 60), unit((e.clientY - at.y0) / 60)];
      return;
    }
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
