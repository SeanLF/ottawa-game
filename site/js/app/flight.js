import { MapControls } from 'three/addons/controls/MapControls.js';
import * as THREE from 'three/webgpu';

const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);

export function makeFlight({ cam, el, calm, height }) {
  const ctl = new MapControls(cam, el);
  Object.assign(ctl, {
    enableDamping: true,
    dampingFactor: 0.08,
    maxPolarAngle: 1.47,
    minDistance: 50,
    maxDistance: 42000,
    zoomToCursor: true,
    screenSpacePanning: false,
  });
  const aim = new THREE.Vector3();
  let fly = null;

  return {
    ctl,
    aim,
    get flying() {
      return fly !== null;
    },
    to(position, target, seconds = 3) {
      fly = {
        from: cam.position.clone(),
        fromTarget: ctl.target.clone(),
        position,
        target,
        start: performance.now(),
        ms: calm ? 0 : seconds * 1000,
      };
    },
    jump(position, target) {
      fly = null;
      cam.position.copy(position);
      ctl.target.copy(target);
      ctl.update();
    },
    stop() {
      if (!fly) return;
      ctl.target.copy(aim);
      fly = null;
    },
    cancel() {
      fly = null;
    },
    update(now, dt) {
      if (fly) {
        const u = fly.ms ? Math.min(1, (now - fly.start) / fly.ms) : 1;
        const e = smoother(u);
        const a = fly.from.clone().sub(fly.fromTarget);
        const b = fly.position.clone().sub(fly.target);
        const reach = Math.exp(Math.log(a.length()) * (1 - e) + Math.log(b.length()) * e);
        aim.lerpVectors(fly.fromTarget, fly.target, e);
        cam.position.copy(aim).addScaledVector(a.normalize().lerp(b.normalize(), e).normalize(), reach);
        cam.lookAt(aim);
        ctl.target.copy(aim);
        if (u >= 1) fly = null;
        return;
      }
      ctl.update(dt);
      ctl.target.y = Math.max(Math.min(0, height(ctl.target.x, ctl.target.z)), Math.min(200, ctl.target.y));
      const floor = height(cam.position.x, cam.position.z);
      cam.position.y = Math.max(cam.position.y, floor + (floor < 0 ? 3 : floor > 4 ? 8 : 12));
    },
    get reach() {
      return cam.position.distanceTo(fly ? aim : ctl.target);
    },
  };
}
