import * as THREE from "three/webgpu";
import { mix, positionLocal, uniform, vec3 } from "three/tsl";
import { sunWay } from "../core/core";
import { quality } from "../detail/settings";
import { type Light, strip } from "../sky/light";

const colour = () => uniform(new THREE.Color()) as unknown as THREE.UniformNode<"vec3", THREE.Color>;
export const air = { top: colour(), haze: colour(), sun: colour(), way: uniform(sunWay), night: uniform(0) };
export const sky = (scene: THREE.Scene) => {
  const sun = new THREE.DirectionalLight(0xffffff, 3.4),
    fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25),
    fog = new THREE.Fog(0xffffff, 260, 1050),
    { shadows } = quality(),
    d = positionLocal.normalize(),
    glow = d.dot(air.way).max(0);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 520 });
  Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.12, autoUpdate: false, needsUpdate: true });
  sun.shadow.mapSize.set(shadows, shadows);
  sun.castShadow = true;
  scene.fog = fog;
  (scene as unknown as { backgroundNode: unknown }).backgroundNode = mix(air.haze, air.top, d.y.max(0).pow(0.55)).add(
    vec3(air.sun)
      .mul(glow.pow(24).mul(0.18).add(glow.pow(900).mul(6)))
      .mul(air.night.oneMinus()),
  );
  scene.add(sun, sun.target, fill);
  return {
    sun,
    exposure: 1,
    reflect: (): void => {},
    tick: (): void => {},
    apply(l: Light, milky: number): void {
      sunWay.set(...l.way);
      air.top.value.setRGB(...l.top);
      air.haze.value.setRGB(...l.haze);
      air.sun.value.setRGB(...l.sun);
      air.night.value = l.night;
      fog.color.setRGB(...l.haze);
      fog.near = 260 - 150 * milky;
      fog.far = 1050 - 330 * milky;
      sun.color.setRGB(...l.sun);
      sun.intensity = l.power;
      fill.color.setRGB(...l.sky);
      fill.groundColor.setRGB(...l.ground);
      fill.intensity = l.fill;
      document.documentElement.style.setProperty("--strip", strip(l));
    },
  };
};
