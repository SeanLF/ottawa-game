import { makeCamera } from '../../core/camera.js';

export function followWith({ cam, calm, clear, ground }) {
  const camera = makeCamera({ calm, clear, ground });
  return {
    get yaw() {
      return camera.yaw;
    },
    get pitch() {
      return camera.pitch;
    },
    get reach() {
      return camera.reach;
    },
    cut: camera.cut,
    update(dt, body, kind, look) {
      const { at, aim, fov } = camera.update(dt, body, kind, look);
      cam.position.set(at.x, at.y, at.z);
      cam.lookAt(aim.x, aim.y, aim.z);
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
    },
  };
}
