import { abs, attribute, float, varying, vec3 } from "three/tsl";
import { spots, type World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { MARKS } from "../street/furniture/finish.ts";
import { calm, painted } from "./city-materials.ts";
import type { Stuff } from "./light.ts";
import { sawn } from "./timber.ts";
import { across } from "./wear.ts";

const CODES = { wood: 1, dyed: 2, cloth: 3, leaf: 4, glass: 5, glow: 6, flood: 14, raw: 12, snow: 13 };
export const thingSkin = (world: World): Stuff => {
  const dye = attribute<"vec4">("dye", "vec4"),
    tone = attribute<"vec4">("tone", "vec4"),
    whole = dye.a.mul(255).round(),
    code = varying(whole.div(16).add(0.02).floor()),
    mark = varying(whole.mod(16)),
    is = (k: number) => abs(code.sub(k)).lessThan(0.5),
    made = (k: number) => abs(mark.sub(k)).lessThan(0.5).and(is(0)),
    plain = varying(dye.rgb.pow(2.2)),
    tint = varying(tone.rgb),
    painting = is(CODES.wood).or(is(CODES.dyed)).or(is(CODES.cloth)),
    wooden = is(CODES.wood).or(is(CODES.raw)),
    [steel, iron, bronze, stone] = [MARKS.steel, MARKS.iron, MARKS.bronze, MARKS.stone].map(made),
    timber = sawn(world.noise),
    fine = spots(world.noise, 0.6, across()).a.sub(0.5),
    grit = spots(world.noise, 0.17, across()).a.sub(0.5),
    dressed = painting.select(plain.mul(tint), plain),
    aged = bronze.select(
      dressed.mul(vec3(1.22, 1.04, 0.86)).mul(fine.mul(0.22).add(1)),
      stone.select(
        dressed.mul(grit.mul(0.7).add(fine.mul(0.35)).add(1)),
        is(CODES.leaf).select(dressed.mul(grit.mul(0.8).add(1)), dressed),
      ),
    );
  const m = painted(world, wooden.select(calm(dressed, 0.72).mul(timber.shade), aged), 0.5, "thing");
  m.name = "things";
  m.opacityNode = is(CODES.snow).select(float(0), float(1));
  m.alphaTest = 0.5;
  m.metalnessNode = steel.select(float(0.8), bronze.select(float(0.6), iron.select(float(0.35), float(0))));
  m.roughnessNode = is(CODES.cloth)
    .or(stone)
    .select(
      float(0.92),
      is(CODES.glass).select(
        float(0.08),
        wooden.select(
          timber.rough,
          is(CODES.leaf).select(
            float(0.8),
            fine
              .mul(0.3)
              .add(steel.select(float(0.38), bronze.select(float(0.42), iron.select(float(0.55), float(0.46))))),
          ),
        ),
      ),
    );
  m.emissiveNode = is(CODES.glow)
    .select(plain.mul(vec3(2.6, 1.75, 0.95)).mul(world.night.mul(2.2)), vec3(0))
    .add(is(CODES.flood).select(plain.mul(vec3(1.8, 1.85, 2)).mul(world.night.mul(3)), vec3(0)));
  return m;
};
