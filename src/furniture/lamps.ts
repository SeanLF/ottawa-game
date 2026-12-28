import { Color, PointLight, type Object3D } from "three";
import type { Light } from "../design/item-kind.ts";
import rules from "./lamps.json" with { type: "json" };

export interface Lit {
  places: Float32Array;
  tones: Float32Array;
  k: number;
  far: number;
  high?: number;
}
export interface Lamp {
  at: [number, number, number];
  colour: [number, number, number];
  power: number;
  reach: number;
}
export const litAt = (light: Light, [x, y, z]: readonly [number, number, number], far: number): Lit => {
  const places = new Float32Array(16),
    { r, g, b } = new Color(light.colour);
  places[0] = places[5] = places[10] = light.reach * 2;
  places.set([x, y, z, 1], 12);
  return { places, tones: Float32Array.of(r, g, b, light.strength), k: 0, far, high: light.at[2] || undefined };
};
export const nearest = (all: readonly Lit[], most = rules.most, far = rules.far): Lit[] =>
  all
    .filter((l) => l.far < far && l.tones[l.k * 4 + 3] > 0)
    .sort((a, b) => a.far - b.far)
    .slice(0, most);
export const lampOf = ({ places, tones, k, high: up }: Lit): Lamp => {
  const [a, b, c] = places.subarray(k * 16, k * 16 + 3),
    [x, y, z] = places.subarray(k * 16 + 12, k * 16 + 15),
    [red, green, blue, power] = tones.subarray(k * 4, k * 4 + 4),
    wide = Math.hypot(a, b, c) / 2,
    high = up ?? Math.max(rules.lowest, wide * rules.high);
  return {
    at: [x, y + high, z],
    colour: [red, green, blue],
    power: power * rules.power * (high / (8 * rules.high)) ** 2,
    reach: wide * rules.reach,
  };
};
export const fade = (far: number, edge: number): number => {
  const t = Math.max(0, Math.min(1, (edge - far) / (edge * rules.fades)));
  return t * t * (3 - 2 * t);
};
export const lamps = (scene: Object3D) => {
  const lights = Array.from({ length: rules.most }, () => new PointLight(0xffffff, 0, 1, 2)),
    powers = new Float32Array(rules.most);
  let count = 0,
    edge: number = rules.far;
  for (const light of lights) {
    light.visible = false;
    scene.add(light);
  }
  return {
    lights,
    place: (all: readonly Lit[]): void => {
      const near = nearest(all);
      count = near.length;
      edge = count < rules.most ? rules.far : near[count - 1].far;
      near.forEach((one, n) => {
        const { at, colour, power, reach } = lampOf(one),
          light = lights[n];
        light.position.set(...at);
        light.color.setRGB(...colour);
        light.distance = reach;
        powers[n] = power;
      });
    },
    glow: (night: number, x: number, y: number): void => {
      lights.forEach((light, n) => {
        const seen = n < count ? fade(Math.hypot(light.position.x - x, light.position.z + y), edge) : 0;
        light.visible = seen > 0.004 && night > 0.02;
        light.intensity = powers[n] * night * seen;
      });
    },
  };
};
