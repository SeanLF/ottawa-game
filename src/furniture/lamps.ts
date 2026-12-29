import { Color, PointLight, SpotLight, type Object3D } from "three";
import type { Light } from "../design/item-kind.ts";
import rules from "./lamps.json" with { type: "json" };

export interface Lit {
  places: Float32Array;
  tones: Float32Array;
  k: number;
  far: number;
  high?: number;
  down?: boolean;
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
  return {
    places,
    tones: Float32Array.of(r, g, b, light.strength),
    k: 0,
    far,
    high: light.at[2] || undefined,
    down: light.aim === "down",
  };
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
  const round = Array.from({ length: rules.most }, () => new PointLight(0xffffff, 0, 1, 2)),
    shaded = Array.from({ length: rules.most }, () => new SpotLight(0xffffff, 0, 1, rules.cone, rules.soft, 2)),
    lights = [...round, ...shaded],
    powers = new Map<PointLight | SpotLight, number>();
  let edge: number = rules.far;
  for (const light of lights) {
    light.visible = false;
    scene.add(light);
  }
  for (const light of shaded) scene.add(light.target);
  return {
    lights,
    place: (all: readonly Lit[]): void => {
      const near = nearest(all),
        used = { round: 0, shaded: 0 };
      edge = near.length < rules.most ? rules.far : near[near.length - 1].far;
      powers.clear();
      for (const one of near) {
        const { at, colour, power, reach } = lampOf(one),
          light = one.down ? shaded[used.shaded++] : round[used.round++];
        light.position.set(...at);
        if (light instanceof SpotLight) {
          light.target.position.set(at[0], at[1] - 1, at[2]);
          light.target.updateMatrixWorld();
        }
        light.color.setRGB(...colour);
        light.distance = reach;
        powers.set(light, power);
      }
    },
    glow: (night: number, x: number, y: number): void => {
      for (const light of lights) {
        const power = powers.get(light),
          seen = power === undefined ? 0 : fade(Math.hypot(light.position.x - x, light.position.z + y), edge);
        light.visible = seen > 0.004 && night > 0.02;
        light.intensity = (power ?? 0) * night * seen;
      }
    },
  };
};
