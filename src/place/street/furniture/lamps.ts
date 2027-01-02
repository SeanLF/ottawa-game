import { Color, Group, type Object3D, PointLight, SpotLight } from "three";
import { setKelvin } from "three/addons/utils/ColorUtils.js";
import type { Kind, Light } from "../../../base/design/item-kind.ts";
import rules from "./lamps.json" with { type: "json" };

export interface Lit {
  places: Float32Array;
  tones: Float32Array;
  k: number;
  far: number;
  height?: number;
  down?: boolean;
  toward?: Direction;
}
type Direction = [number, number, number];
export type GlowLight = Light & { toward?: Direction };
export interface Fixture {
  at: Direction;
  lumens: number;
  kelvin: number;
  aim?: "down";
}
export const fixtureLight = ({ at, lumens, kelvin, aim }: Fixture): GlowLight => ({
  at,
  lumens,
  kelvin,
  ...(aim && { aim }),
});
export interface Lamp {
  at: [number, number, number];
  colour: [number, number, number];
  power: number;
  reach: number;
}
const spread = (down: boolean): number => (down ? Math.PI : 4 * Math.PI);
export const kindLight = ({ light, glow }: Pick<Kind, "light" | "glow">): Light | null => {
  if (light && "lumens" in light) return light;
  const old = light ?? (glow && { colour: glow[3], strength: glow[2], reach: glow[1], at: [glow[0], 0, 0] as const });
  if (!old) return null;
  const {
      colour,
      strength,
      reach,
      at: [x, y, z],
    } = old,
    aim = "aim" in old ? old.aim : undefined;
  return {
    colour,
    lumens: (strength * rules.legacyIntensity * spread(aim === "down")) / rules.exposure,
    at: [x, y, z || Math.max(rules.legacyMinHeight, reach * rules.legacyHeightRatio)],
    aim,
  };
};
export const lampTone = (light: GlowLight): [number, number, number, number] => {
  const { r, g, b } = "kelvin" in light ? setKelvin(new Color(), light.kelvin) : new Color(light.colour);
  return [r, g, b, light.lumens / spread(light.aim === "down" || light.toward !== undefined)];
};
export const lightParts = (light: GlowLight): GlowLight[] => {
  const {
    long,
    heads,
    at: [out, side, up],
    lumens,
  } = light;
  const places: { at: Direction; toward?: Direction }[] = heads?.length
    ? heads.map((head) => ({ at: head.at, ...(head.toward && { toward: head.toward }) }))
    : long
      ? [-1, 0, 1].map((branch) => ({ at: [out, side + (branch * long) / 3, up] as Direction }))
      : [{ at: [out, side, up] }];
  return places.map((head) => {
    const toward = head.toward ?? light.toward;
    return {
      ...light,
      long: undefined,
      heads: undefined,
      at: head.at,
      ...(toward && { toward }),
      lumens: lumens / places.length,
    };
  });
};
export const litAt = (light: GlowLight, [x, y, z]: readonly [number, number, number], far: number, turn = 0): Lit[] => {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return lightParts(light).map((part) => {
    const [out, side, up] = part.at,
      places = new Float32Array(16);
    places.set([x + c * out - s * side, y + up, z - s * out - c * side, 1], 12);
    return {
      places,
      tones: Float32Array.from(lampTone(part)),
      k: 0,
      far,
      down: part.aim === "down",
      toward: part.toward,
    };
  });
};
export const nearest = (all: readonly Lit[], most = rules.most, far = rules.far): Lit[] =>
  all
    .filter((l) => l.far < far && l.tones[l.k * 4 + 3] > 0)
    .sort((a, b) => a.far - b.far)
    .slice(0, most);
export const lampOf = ({ places, tones, k, height = 0 }: Lit): Lamp => {
  const [x, y, z] = places.subarray(k * 16 + 12, k * 16 + 15),
    [red, green, blue, candela] = tones.subarray(k * 4, k * 4 + 4);
  return {
    at: [x, y + height, z],
    colour: [red, green, blue],
    power: candela * rules.exposure,
    reach: Math.min(rules.longest, Math.sqrt(candela / rules.cutoffLux)),
  };
};
export interface Burner extends Lamp {
  far: number;
  down: boolean;
  toward?: Direction;
}
const postOf = ({ at: [x, y, z], down }: Burner): string =>
  [x, y, z].map((v) => Math.floor(v / rules.post)).join() + (down ? "d" : "");
export const joined = (near: readonly Lit[]): Burner[] => {
  const out: Burner[] = [],
    posts = new Map<string, Burner>();
  for (const one of near) {
    const lamp: Burner = { ...lampOf(one), far: one.far, down: one.down === true, toward: one.toward },
      post = one.far > rules.whole && !one.toward ? postOf(lamp) : null,
      had = post === null ? undefined : posts.get(post);
    if (had) {
      const share = lamp.power / (had.power + lamp.power);
      had.at = had.at.map((v, k) => v + (lamp.at[k] - v) * share) as Direction;
      had.power += lamp.power;
      had.reach = Math.max(had.reach, lamp.reach);
      continue;
    }
    if (post !== null) posts.set(post, lamp);
    out.push(lamp);
  }
  return out;
};
export const fade = (far: number, edge: number): number => {
  const t = Math.max(0, Math.min(1, (edge - far) / (edge * rules.fades)));
  return t * t * (3 - 2 * t);
};
export const lamps = (scene: Object3D) => {
  const round = Array.from({ length: rules.most }, () => new PointLight(0xffffff, 0, 1, 2)),
    shaded = Array.from({ length: rules.most }, () => new SpotLight(0xffffff, 0, 1, rules.cone, rules.soft, 2)),
    lights = [...round, ...shaded],
    street = new Group(),
    powers = new Map<PointLight | SpotLight, number>();
  let edge: number = rules.far;
  street.visible = false;
  const update = street.updateMatrixWorld.bind(street);
  street.updateMatrixWorld = (force) => {
    if (street.visible) update(force);
  };
  for (const light of lights) {
    light.visible = false;
    street.add(light);
  }
  scene.add(street);
  let seen = { night: 0, x: 0, y: 0 };
  const glow = (night: number, x: number, y: number): void => {
    seen = { night, x, y };
    street.visible = night > 0.02;
    for (const light of lights) {
      const power = powers.get(light),
        share = power === undefined ? 0 : fade(Math.hypot(light.position.x - x, light.position.z + y), edge);
      light.visible = share > 0.004 && night > 0.02;
      light.intensity = (power ?? 0) * night * share;
    }
  };
  return {
    lights,
    place: (all: readonly Lit[]): void => {
      const near = joined(nearest(all, Infinity)).slice(0, rules.most),
        used = { round: 0, shaded: 0 };
      edge = near.length < rules.most ? rules.far : near[near.length - 1].far;
      powers.clear();
      for (const one of near) {
        const { at, colour, power, reach } = one,
          light = one.down || one.toward ? shaded[used.shaded++] : round[used.round++];
        light.position.set(...at);
        if (light instanceof SpotLight) {
          const [dx, dy, dz] = one.toward ?? [0, -1, 0];
          light.target.position.set(at[0] + dx, at[1] + dy, at[2] + dz);
          light.target.updateMatrixWorld();
        }
        light.color.setRGB(...colour);
        light.distance = reach;
        powers.set(light, power);
      }
      glow(seen.night, seen.x, seen.y);
    },
    glow,
  };
};
