import {
  attribute,
  cameraPosition,
  faceDirection,
  float,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  roughness,
  smoothstep,
  specularColorBlended,
  step,
  uv,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import type { LeafLook } from "../../base/contracts/leaf-looks.ts";
import { chanceNode } from "../../base/core/hash-noise.ts";
import { plantSnow, treeCover } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { crowned } from "./crown.ts";
import { Leaf } from "./light.ts";
import { ofObject } from "./object-colour.ts";
import { air } from "./sky.ts";
import { evenly } from "./texture-sets.ts";
import * as shapes from "./vertex-animation.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
interface Skin {
  skin: THREE.NodeMaterial;
  alpha: F;
}
const CUT = 0.42,
  seenHere = (): V4 => vec4(ofObject.map(uv())),
  inkHere = () => attribute<"vec3">("color", "vec3");

export const grownLeaf = (): Skin => {
  const ink = inkHere(),
    ever = step(1.01, ink.b),
    seen = seenHere(),
    tone = varying(shapes.treeTone()),
    fall = shapes.live.season.y.mul(1.6).sub(tone.mul(0.5)).clamp(0, 1),
    each = ink.b.sub(ever.mul(1.2)),
    green = mix(vec3(evenly(seen.rgb)), seen.rgb, 0.66)
      .mul(mix(vec3(0.72, 0.78, 0.7), vec3(1.02, 0.94, 0.78), tone.mul(0.5).add(each.mul(0.5))))
      .mul(varying(ink.r).mul(0.8).add(0.2)),
    gold = vec3(evenly(seen.rgb)).mul(mix(vec3(1.7, 0.5, 0.18), vec3(1.9, 1.35, 0.3), tone)),
    own = vec3(mix(green, gold, fall.mul(ever.oneMinus())).mul(crowned())),
    skin = new Leaf({ side: THREE.DoubleSide, roughness: 1, specularIntensity: 0.15, alphaTest: CUT });
  skin.colorNode = vec4(own, seen.a);
  skin.normalNode = normalView.mul(faceDirection);
  skin.thicknessColorNode = own.mul(vec3(1.15, 1.28, 0.7)) as never;
  Object.assign(skin, {
    thicknessDistortionNode: float(0.25),
    thicknessAmbientNode: float(0.12),
    thicknessAttenuationNode: float(0.5),
    thicknessPowerNode: float(3),
    thicknessScaleNode: float(0.75),
  });
  shapes.place(skin, shapes.tree(true));
  return { skin, alpha: seen.a };
};

type Ripe = NonNullable<LeafLook["autumn"]>;
type Direct = Parameters<THREE.PhongLightingModel["direct"]>;
class ThinLight extends THREE.PhongLightingModel {
  readonly through: V3;
  readonly look: LeafLook["light"];
  constructor(through: V3, look: LeafLook["light"]) {
    super(false);
    this.through = through;
    this.look = look;
  }
  override direct(...[data, builder]: Direct): void {
    const { through, ambient, glow, bent } = this.look,
      { lightDirection, lightColor, reflectedLight } = data as unknown as {
        lightDirection: V3;
        lightColor: V3;
        reflectedLight: { directDiffuse: { addAssign: (v: unknown) => void } };
      },
      back = positionViewDirection
        .dot(lightDirection.add(normalView.mul(bent)).normalize().negate())
        .saturate()
        .pow2()
        .mul(glow);
    reflectedLight.directDiffuse.addAssign(this.through.mul(back.add(ambient)).mul(through).mul(lightColor));
    super.direct(data, builder);
  }
}
class ThinLeaf extends THREE.MeshLambertNodeMaterial {
  model: (() => ThinLight) | null = null;
  override setupVariants(): void {
    roughness.assign(1);
    specularColorBlended.assign(vec3(0));
  }
  override setupEnvironment(): never {
    return null as never;
  }
  override setupLightingModel(): never {
    return this.model?.() as never;
  }
}
const ramped = (ramp: Ripe["ramp"], turn: F): V3 =>
  ramp
    .slice(1)
    .reduce<V3>(
      (all, [at, colour], k) => vec3(mix(all, vec3(...colour), smoothstep(ramp[k][0], at, turn))),
      vec3(...ramp[0][1]),
    );
export const thinLeaf = ({ light, shadow, far, green, under, autumn }: LeafLook): Skin => {
  const ink = inkHere(),
    ever = step(1.01, ink.b),
    seen = seenHere(),
    tree = varying(chanceNode(attribute<"vec4">("tree", "vec4").yx.add(5))),
    { x: sky, y: high } = varying(ink),
    each = ink.b.sub(ever.mul(1.2)),
    calm = mix(float(1), float(far.tone), smoothstep(far.from, far.to, shapes.treeAway())),
    tone = varying(each.sub(0.5).mul(calm).add(0.5)),
    lum = float(evenly(seen.rgb)),
    young = sky.mul(green.sky).add(tone.mul(green.tone)).add(tree.sub(0.5).mul(green.tree)).saturate(),
    summer = mix(vec3(lum), seen.rgb, green.vivid)
      .mul(mix(vec3(...green.old), vec3(...green.young), young))
      .mul(tone.mul(0.5).add(0.75))
      .mul(green.bright),
    fall = shapes.live.season.y
      .mul(1.6)
      .sub(varying(shapes.treeTone()).mul(0.5))
      .clamp(0, 1)
      .mul(varying(ever).oneMinus()),
    ripened = ({ turn: by, light: [much, least], ramp }: Ripe): V3 => {
      const ripe = sky.mul(by.sky).add(high.mul(by.high)).add(tone.mul(by.tone)).add(tree.mul(by.tree)).sub(by.late),
        red = vec3(lum.mul(much).add(least)).mul(ramped(ramp, float(ripe.saturate().mul(fall))));
      return vec3(mix(summer, red, fall));
    },
    below = smoothstep(under.from, under.to, positionWorld.sub(cameraPosition).normalize().y),
    coat = autumn
      ? ripened(autumn)
      : plantSnow(summer, treeCover(shapes.live.season.x, sky.mul(0.6).add(tone.mul(0.5)), ever.greaterThan(0.5))),
    shown = vec3(coat.mul(mix(vec3(1), vec3(...under.tint), below))),
    skin = new ThinLeaf({ side: THREE.DoubleSide, alphaTest: CUT });
  skin.colorNode = vec4(shown, seen.a);
  skin.normalNode = normalView.mul(faceDirection);
  skin.aoNode = mix(float(light.inside), float(1), sky);
  skin.receivedShadowPositionNode = positionWorld.add(air.way.mul(tone.mul(shadow[1]).add(shadow[0])));
  skin.model = () => new ThinLight(vec3(shown.mul(vec3(...light.tint))), light);
  shapes.place(skin, shapes.tree(true, true));
  return { skin, alpha: seen.a };
};
