import { twoShadows } from "./shadows";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  asin,
  atan,
  float,
  mix,
  positionLocal,
  renderGroup,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { sunWay } from "../core/core";
import { quality } from "../detail/settings";
import { type Light, strip } from "../sky/light";
import { mirror } from "./light";
import told from "./scans/told.json";
import { evenly, loaded, picture } from "./sets";

const colour = () =>
  uniform(new THREE.Color()).setGroup(renderGroup) as unknown as THREE.UniformNode<"vec3", THREE.Color>;
export const air = {
  top: colour(),
  haze: colour(),
  sun: colour(),
  way: uniform(sunWay).setGroup(renderGroup),
  bright: uniform(1).setGroup(renderGroup),
  late: uniform(0).setGroup(renderGroup),
  day: uniform(1).setGroup(renderGroup),
  night: uniform(0).setGroup(renderGroup),
  turn: uniform(0).setGroup(renderGroup),
};
const CLEAR = 0.42,
  FULL = 3.1,
  SUN = 11,
  EXPOSED = 0.57,
  ROUND = Math.PI * 2;
export interface Mood {
  sun: number;
  bright: number;
  day: number;
  late: number;
  exposure: number;
}
const between = (from: number, to: number, v: number): number => THREE.MathUtils.smoothstep(v, from, to);
export const moodOf = ({ power, mirror: seen, night, exposure }: Light): Mood => ({
  sun: night > 0.95 ? power * 0.12 : (power / FULL) * SUN,
  bright: (seen / CLEAR) ** 1.5,
  day: between(0.1, 0.3, seen),
  late: 1 - between(0.33, 0.42, seen),
  exposure: EXPOSED * exposure * (1 + 1.4 * night),
});
const photo = (name: keyof typeof told.skies, d: Node<"vec3">) => {
  const row = told.skies[name],
    map = Object.assign(picture(`sky-${name}`, true), {
      wrapT: THREE.ClampToEdgeWrapping,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
    }),
    across = atan(d.z, d.x).div(ROUND).add(row.turn).sub(air.turn),
    up = float(0.5)
      .sub(asin(d.y.clamp(float(-0.02), float(1))).div(Math.PI))
      .div(row.share),
    c = texture(map, vec2(across, up.oneMinus())).level(float(0)).rgb;
  return c.div(c.oneMinus().max(0.02));
};
const above = (d: Node<"vec3">): Node<"vec3"> => {
  const glow = d.dot(air.way).max(0),
    clear = mix(air.haze, air.top, d.y.max(0).pow(0.55)).add(
      vec3(air.sun).mul(glow.pow(24).mul(0.18)).mul(air.night.oneMinus()),
    ),
    star = d
      .mul(190)
      .floor()
      .dot(vec3(12.99, 78.23, 37.72))
      .sin()
      .mul(43758.55)
      .fract(),
    stars = smoothstep(0.9985, 1, star).mul(air.night).mul(d.y.max(0)).mul(0.5),
    seen = mix(photo("noon", d), photo("evening", d), air.late).mul(air.bright),
    pale = mix(seen, vec3(evenly(seen)), 0.2).mul(1.25);
  return mix(clear.add(stars), pale, air.day) as unknown as Node<"vec3">;
};
const MOVED = 0.02,
  WAIT = 3000;
export const sky = (real: THREE.WebGPURenderer) => {
  const ready = loaded(),
    maker = new THREE.PMREMGenerator(real),
    ball = new THREE.Scene(),
    seen = above(positionLocal.normalize());
  (ball as unknown as { backgroundNode: unknown }).backgroundNode = seen;
  const target = maker.fromScene(ball, 0, 0.3, 10, { size: 128 });
  mirror.map = target.texture;
  let last = -WAIT,
    was = "",
    now = "first";
  void ready.then(() => {
    was = "";
  });
  return (scene: THREE.Scene) => {
    const sun = new THREE.DirectionalLight(0xffffff, 3.4),
      fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1),
      fog = new THREE.Fog(0xffffff, 260, 1050),
      { shadows } = quality();
    Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 520 });
    Object.assign(sun.shadow, { bias: -0.0003, normalBias: 0.06, radius: 1.6, autoUpdate: false, needsUpdate: true });
    sun.shadow.mapSize.set(shadows, shadows);
    sun.castShadow = true;
    twoShadows(sun);
    scene.fog = fog;
    (scene as unknown as { backgroundNode: unknown }).backgroundNode = seen;
    scene.add(sun, sun.target, fill);
    return {
      sun,
      exposure: 1,
      reflect: (): void => {},
      tick: (): void => {
        if (now === was || performance.now() - last < WAIT) return;
        last = performance.now();
        was = now;
        maker.fromScene(ball, 0, 0.3, 10, { size: 128, renderTarget: target });
      },
      apply(l: Light, milky: number): void {
        const mood = moodOf(l),
          [r, g, b] = l.haze,
          far = 0.9;
        sunWay.set(...l.way);
        air.top.value.setRGB(...l.top);
        air.haze.value.setRGB(...l.haze);
        air.sun.value.setRGB(...l.sun);
        air.night.value = l.night;
        air.bright.value = mood.bright;
        air.day.value = mood.day * (1 - milky);
        air.late.value = mood.late;
        air.turn.value = Math.atan2(l.way[2], l.way[0]) / ROUND;
        fog.color.setRGB(r * far, g * far, b * far);
        fog.near = 260 - 150 * milky;
        fog.far = 1050 - 330 * milky;
        sun.color.setRGB(...l.sun);
        sun.intensity = mood.sun * (1 - 0.8 * milky);
        fill.color.setRGB(1.25 * l.sky[0], 1.45 * l.sky[1], 2 * l.sky[2]);
        fill.groundColor.setRGB(5 * l.ground[0], 5 * l.ground[1], 5 * l.ground[2]);
        fill.intensity = Math.max(mood.bright, 0.1);
        now = [...l.way, mood.bright, mood.day, milky].map((v) => Math.round(v / MOVED)).join();
        document.documentElement.style.setProperty("--strip", strip(l));
      },
    };
  };
};
