import { mist } from "./mist.ts";
import { stars } from "./stars";
import { nearShadowSize, shadowSize, twoShadows } from "./shadows";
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
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { sunWay } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import { uSky } from "../core/values.ts";
import { phone, phoneMax, quality } from "../detail/settings";
import { type Light, strip } from "../sky/light";
import { mirror } from "./mirror.ts";
import told from "./scans/told.json" with { type: "json" };
import { evenly, loaded, picture } from "./sets";

const colour = () =>
  uniform(new THREE.Color()).setGroup(renderGroup) as unknown as THREE.UniformNode<"vec3", THREE.Color>;
export const air = {
  top: colour(),
  haze: colour(),
  sun: colour(),
  way: uniform(sunWay).setGroup(renderGroup),
  disc: uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup),
  moon: uniform(new THREE.Vector3(0, -1, 0.01)).setGroup(renderGroup),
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
  GLOW = 0.85,
  SOFT = 0.1,
  SHADE = 1.5,
  MOON = 0.021,
  SUNNY = 0.011,
  NOON = vec3(1.5, 1.95, 1.6),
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
      .mul(mix(1.6, 0.95, thick))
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
const above = (d: V3, more: V3 = vec3(0)): V3 => {
  const glow = d.dot(air.way).max(0),
    clear = mix(air.haze, air.top, d.y.max(0).pow(0.55)).add(
      vec3(air.sun).mul(glow.pow(24).mul(0.18)).mul(air.night.oneMinus()),
    ),
    seen = mix(photo("noon", d), photo("evening", d), air.late).mul(air.bright),
    blue = seen.b.sub(seen.r).div(seen.b.max(0.001)).clamp(0, 1).mul(air.late.oneMinus()),
    pale = mix(seen, vec3(evenly(seen)), 0.26)
      .mul(d.y.max(0).mul(0.75).add(1.25))
      .mul(mix(vec3(1), NOON, blue));
  const open = dusk(d, mix(clear, pale, air.day) as unknown as V3).add(more) as unknown as V3,
    murk = air.mist.mul(1.35).sub(d.y.max(0).mul(0.4)).clamp(0, 1);
  return mix(deck(d, open).add(bow(d)), air.haze.mul(FOGGED), murk) as unknown as V3;
};
const discs = (d: V3): V3 => {
  const across = vec3(0, 1, 0).cross(air.moon).normalize(),
    high = air.moon.cross(across),
    at = vec2(d.dot(across), d.dot(high)).div(MOON),
    far = at.length(),
    out = far.pow(2).oneMinus().max(0).sqrt(),
    face = across.mul(at.x).add(high.mul(at.y)).sub(air.moon.mul(out)),
    lit = smoothstep(-0.03, 0.12, face.dot(air.disc)),
    seas = smoothstep(-0.1, 0.35, mx_fractal_noise_float(face.mul(1.6), 3))
      .mul(0.35)
      .oneMinus(),
    moon = vec3(1, 0.96, 0.87)
      .mul(seas)
      .mul(lit.mul(0.62).add(air.night.mul(0.008)))
      .mul(smoothstep(0.94, 1, far).oneMinus())
      .mul(step(0, d.dot(air.moon)))
      .mul(air.day.mul(0.55).oneMinus()),
    off = d.sub(air.disc).length(),
    sun = vec3(air.sun)
      .mul(
        smoothstep(SUNNY * 0.85, SUNNY, off)
          .oneMinus()
          .mul(9)
          .add(off.div(0.05).pow(2).negate().exp().mul(0.6)),
      )
      .mul(air.night.oneMinus())
      .mul(air.day.oneMinus());
  return moon.add(sun).mul(smoothstep(-0.004, 0.012, d.y)) as unknown as V3;
};
const dusk = (d: V3, open: V3): V3 => {
  const low = smoothstep(-0.13, 0.02, air.disc.y).mul(smoothstep(0.06, 0.34, air.disc.y).oneMinus()),
    toward = d.dot(air.disc).mul(0.5).add(0.5).clamp(0, 1),
    flat = d.y.max(0).mul(-3.2).exp(),
    colour = mix(vec3(0.62, 0.2, 0.27), vec3(1.25, 0.46, 0.13), toward.pow(6).mul(flat)),
    much = low.mul(flat).mul(mix(0.3, 0.85, toward.pow(3)));
  return mix(open, colour.mul(evenly(open).mul(0.9).add(0.12)), much) as unknown as V3;
};
const MOVED = 0.02,
  WAIT = 3000,
  FLASH = 5;
export const sky = (real: THREE.WebGPURenderer, noise: THREE.Texture) => {
  const ready = loaded(),
    maker = new THREE.PMREMGenerator(real),
    ball = new THREE.Scene(),
    way = positionLocal.normalize() as unknown as V3,
    seen = above(way),
    shown = above(way, discs(way));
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
      shadows = shadowSize(quality().shadows, phone, phoneMax.shadows);
    Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 520 });
    Object.assign(sun.shadow, { bias: -0.0003, normalBias: 0.06, radius: 1.6, autoUpdate: false, needsUpdate: true });
    sun.shadow.mapSize.set(shadows, shadows);
    sun.castShadow = true;
    twoShadows(sun, shadowSize(nearShadowSize(), phone, phoneMax.shadows));
    scene.fog = fog;
    mist(scene, fog, noise, air.mist as unknown as Node<"float">);
    (scene as unknown as { backgroundNode: unknown }).backgroundNode = shown;
    scene.add(sun, sun.target, fill);
    const shine = stars(scene);
    let lit: Light | null = null;
    return {
      sun,
      exposure: 1,
      reflect: (): void => {},
      tick: (): void => {
        fill.intensity = glow + now.flash.value * FLASH;
        if (lit) shine(lit);
        if (asked === was || performance.now() - last < WAIT) return;
        last = performance.now();
        was = asked;
        maker.fromScene(ball, 0, 0.3, 10, { size: 128, renderTarget: target });
      },
      apply(l: Light, milky: number): void {
        const mood = moodOf(l),
          [r, g, b] = l.haze,
          { x: wet, y: mist, z: cloud } = uSky.value,
          lift = 1 + GLOW * mist * (1 - l.night);
        sunWay.set(...l.way);
        air.disc.value.set(...l.disc);
        air.moon.value.set(...l.moon);
        lit = l;
        air.top.value.setRGB(...l.top);
        air.haze.value.setRGB(r * lift, g * lift, b * lift);
        air.sun.value.setRGB(...l.sun);
        air.night.value = l.night;
        air.bright.value = mood.bright;
        air.day.value = mood.day * (1 - milky);
        air.late.value = mood.late;
        air.cloud.value = cloud;
        air.mist.value = mist;
        air.bow.value = Math.min(1, wet * 5) * Math.max(0, 1 - cloud * 1.3) * (1 - l.night);
        air.turn.value = Math.atan2(l.way[2], l.way[0]) / ROUND;
        fog.color.setRGB(r * lift * FOGGED, g * lift * FOGGED, b * lift * FOGGED);
        fog.near = 260 - 150 * milky;
        fog.far = 1050 - 330 * milky;
        sun.color.setRGB(...l.sun);
        sun.intensity = mood.sun * (1 - 0.8 * milky);
        fill.color.setRGB(
          (1.25 + 0.25 * cloud) * l.sky[0],
          (1.45 + 0.05 * cloud) * l.sky[1],
          (1.6 - 0.02 * cloud) * l.sky[2],
        );
        fill.groundColor.setRGB(5 * l.ground[0], 5 * l.ground[1], 5 * l.ground[2]);
        glow = Math.max(mood.bright, 0.1) * (1 + (SHADE + SOFT * cloud) * (1 - l.night));
        fill.intensity = glow;
        asked = [...l.way, mood.bright, mood.day, milky, wet, mist, cloud].map((v) => Math.round(v / MOVED)).join();
        document.documentElement.style.setProperty("--strip", strip(l));
      },
    };
  };
};
