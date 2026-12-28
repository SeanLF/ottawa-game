import { twoShadows } from "./shadows";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  asin,
  atan,
  float,
  mix,
  mx_fractal_noise_float,
  positionLocal,
  renderGroup,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { sunWay } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import { uSky } from "../winter/season.ts";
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
  cloud: uniform(0).setGroup(renderGroup),
  mist: uniform(0).setGroup(renderGroup),
  bow: uniform(0).setGroup(renderGroup),
};
const CLEAR = 0.42,
  FULL = 3.1,
  SUN = 11,
  EXPOSED = 0.57,
  FOGGED = 0.9,
  ROUND = Math.PI * 2;
export interface Mood {
  sun: number;
  bright: number;
  day: number;
  late: number;
  exposure: number;
}
const between = (from: number, to: number, v: number): number => THREE.MathUtils.smoothstep(v, from, to);
const low = (up: number): number => 1 - between(0.05, 0.6, up);
export const moodOf = ({ power, mirror: seen, night, exposure, way }: Light): Mood => ({
  sun: night > 0.95 ? power * 0.12 : (power / FULL) * SUN * (1 - 0.5 * low(way[1])),
  bright: (seen / CLEAR) ** 1.5,
  day: between(0.1, 0.3, seen),
  late: 1 - between(0.33, 0.42, seen),
  exposure: EXPOSED * exposure * (1 + 2.2 * night) * (1 + 0.75 * low(way[1]) * (1 - night)),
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
type F = Node<"float">;
type V3 = Node<"vec3">;
const deck = (d: V3, under: V3): V3 => {
  const flat = d.xz.div(d.y.max(0).add(0.16)),
    drift = now.time.mul(0.006),
    big = mx_fractal_noise_float(vec3(flat.add(vec2(drift, drift.mul(0.6))), now.time.mul(0.004)), 4, 2.1, 0.52, 0.5),
    thick = big.add(0.5).clamp(0, 1),
    base = mix(air.haze, air.top, 0.3),
    grey = mix(vec3(evenly(base)), base, 0.35)
      .mul(mix(1.15, 0.5, thick))
      .add(now.flash.mul(thick).mul(vec3(0.5, 0.6, 0.85))),
    cover = smoothstep(0, 0.3, thick.sub(1).add(air.cloud.mul(1.3)));
  return mix(under, grey, cover) as unknown as V3;
};
const band = (at: F, from: number, to: number, turned: boolean): V3 => {
  const t = at.sub(from).div(to - from),
    hue = turned ? t.oneMinus() : t,
    near = (middle: number) => smoothstep(0, 0.42, hue.sub(middle).abs()).oneMinus(),
    edge = smoothstep(0, 0.25, t).mul(smoothstep(0.75, 1, t).oneMinus());
  return vec3(near(0.8).add(near(0.05).mul(0.35)), near(0.5), near(0.18)).mul(edge) as unknown as V3;
};
const bow = (d: V3): V3 => {
  const off = d
    .dot(air.way.negate())
    .clamp(-1, 1)
    .acos()
    .mul(180 / Math.PI) as unknown as F;
  return band(off, 40, 42.6, false)
    .add(band(off, 50, 54, true).mul(0.35))
    .mul(air.bow)
    .mul(smoothstep(-0.02, 0.06, d.y))
    .mul(evenly(air.haze).mul(0.5).add(0.05)) as unknown as V3;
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
  const open = mix(clear.add(stars), pale, air.day) as unknown as V3,
    murk = air.mist.mul(1.35).sub(d.y.max(0).mul(0.4)).clamp(0, 1);
  return mix(deck(d, open).add(bow(d)), air.haze.mul(FOGGED), murk) as unknown as V3;
};
const MOVED = 0.02,
  WAIT = 3000,
  FLASH = 5;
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
    asked = "first",
    glow = 0;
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
        fill.intensity = glow + now.flash.value * FLASH;
        if (asked === was || performance.now() - last < WAIT) return;
        last = performance.now();
        was = asked;
        maker.fromScene(ball, 0, 0.3, 10, { size: 128, renderTarget: target });
      },
      apply(l: Light, milky: number): void {
        const mood = moodOf(l),
          [r, g, b] = l.haze,
          { x: wet, y: mist, z: cloud } = uSky.value;
        sunWay.set(...l.way);
        air.top.value.setRGB(...l.top);
        air.haze.value.setRGB(...l.haze);
        air.sun.value.setRGB(...l.sun);
        air.night.value = l.night;
        air.bright.value = mood.bright;
        air.day.value = mood.day * (1 - milky);
        air.late.value = mood.late;
        air.cloud.value = cloud;
        air.mist.value = mist;
        air.bow.value = Math.min(1, wet * 5) * Math.max(0, 1 - cloud * 1.3) * (1 - l.night);
        air.turn.value = Math.atan2(l.way[2], l.way[0]) / ROUND;
        fog.color.setRGB(r * FOGGED, g * FOGGED, b * FOGGED);
        fog.near = 260 - 150 * milky;
        fog.far = 1050 - 330 * milky;
        sun.color.setRGB(...l.sun);
        sun.intensity = mood.sun * (1 - 0.8 * milky);
        fill.color.setRGB(1.25 * l.sky[0], 1.45 * l.sky[1], 2 * l.sky[2]);
        fill.groundColor.setRGB(5 * l.ground[0], 5 * l.ground[1], 5 * l.ground[2]);
        glow = Math.max(mood.bright, 0.1);
        fill.intensity = glow;
        asked = [...l.way, mood.bright, mood.day, milky, wet, mist, cloud].map((v) => Math.round(v / MOVED)).join();
        document.documentElement.style.setProperty("--strip", strip(l));
      },
    };
  };
};
