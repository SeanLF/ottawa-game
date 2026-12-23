import { within } from '../../core/spring.js';

const LOCKED = 0.0023;
const DRAGGED = 0.0052;
const TOUCHED = 0.0068;
const THUMB = 62;

export function makeInput(el, { inPlay, onUnlock }) {
  const look = { yaw: 0, pitch: 0, zoom: 1 };
  const input = { stick: null, base: null, touch: false, looked: 0, mouse: false };
  const fingers = new Map();
  let refused = !el.requestPointerLock;
  let freeing = false;

  const swivel = (dx, dy, rate) => {
    look.yaw -= dx * rate;
    look.pitch += dy * rate * 0.8;
    input.looked += Math.abs(dx) + Math.abs(dy);
  };
  const locked = () => document.pointerLockElement === el;
  const grab = () => {
    if (refused || locked()) return;
    Promise.resolve(el.requestPointerLock()).catch(() => {
      refused = true;
    });
  };
  document.addEventListener('pointerlockerror', () => {
    refused = true;
  });
  document.addEventListener('pointerlockchange', () => {
    if (locked()) return;
    if (!freeing && inPlay()) onUnlock();
    freeing = false;
  });

  const looking = () => [...fingers.values()].filter((f) => f.use === 'look');
  const spread = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
  el.addEventListener('pointerdown', (e) => {
    if (!inPlay()) return;
    const touch = e.pointerType === 'touch';
    input.touch = touch;
    if (!touch) grab();
    const moves = touch && e.clientX < innerWidth * 0.45 && !input.base;
    fingers.set(e.pointerId, { use: moves ? 'move' : 'look', x: e.clientX, y: e.clientY });
    if (moves) {
      input.base = { x: e.clientX, y: e.clientY };
      input.stick = [0, 0];
    }
  });
  addEventListener('pointermove', (e) => {
    if (!inPlay()) return;
    if (locked()) {
      input.mouse = true;
      swivel(e.movementX, e.movementY, LOCKED);
      return;
    }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    const pair = looking();
    const before = pair.length === 2 && spread(pair);
    f.x = e.clientX;
    f.y = e.clientY;
    if (f.use === 'move') {
      const far = Math.hypot(f.x - input.base.x, f.y - input.base.y);
      const k = 1 / Math.max(THUMB, far);
      input.stick = [(f.x - input.base.x) * k, (f.y - input.base.y) * k];
      input.pushed = far > THUMB * 1.7;
    } else if (before) look.zoom *= within(0.8, 1.25, before / Math.max(20, spread(pair)));
    else swivel(dx, dy, e.pointerType === 'touch' ? TOUCHED : DRAGGED);
  });
  const lift = (e) => {
    const f = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (f?.use !== 'move') return;
    input.stick = input.base = null;
    input.pushed = false;
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
  el.addEventListener(
    'wheel',
    (e) => {
      if (!inPlay()) return;
      e.preventDefault();
      look.zoom *= Math.exp(within(-80, 80, e.deltaY) * 0.0016);
    },
    { passive: false },
  );

  return Object.assign(input, {
    look() {
      const taken = { ...look };
      Object.assign(look, { yaw: 0, pitch: 0, zoom: 1 });
      return taken;
    },
    free() {
      fingers.clear();
      input.stick = input.base = null;
      if (!locked()) return;
      freeing = true;
      document.exitPointerLock();
    },
  });
}
