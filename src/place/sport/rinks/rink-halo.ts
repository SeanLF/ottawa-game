import { Group, PointLight } from "three";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { type Glow, mixTint, type Rgb, readTint } from "./light-tints.ts";
import { type Loop, outward, pointOn } from "./loop-paths.ts";
import rules from "./rink-halo.json" with { type: "json" };

export const tintAt = (from: Rgb, to: Rgb, place: number, time: number): Rgb =>
  mixTint(from, to, 0.5 - 0.5 * Math.cos((place - time * 0.025) * Math.PI * 2));
export const halo = (loop: Loop, glow: Glow, level: number) => {
  const from = readTint(glow.from),
    to = readTint(glow.to),
    many = Math.max(4, Math.round(loop.long / rules.apart)),
    group = new Group(),
    lamps: { lamp: PointLight; place: number }[] = [];
  for (let k = 0; k < many; k += 1) {
    const place = (k + 0.5) / many,
      s = place * loop.long,
      [x, y] = pointOn(loop, s),
      [nx, ny] = outward(loop, s),
      lamp = new PointLight(0xffffff, 0, rules.reach, 1.5);
    lamp.position.set(x + nx * rules.out, level + rules.high, -(y + ny * rules.out));
    lamps.push({ lamp, place });
    group.add(lamp);
  }
  return {
    group,
    step: (): void => {
      group.visible = now.night.value > 0.03;
      if (!group.visible) return;
      for (const { lamp, place } of lamps) {
        lamp.color.setRGB(...tintAt(from, to, place, now.time.value));
        lamp.intensity = rules.power * now.night.value;
      }
    },
  };
};
