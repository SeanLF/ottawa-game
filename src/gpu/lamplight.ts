import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import ClusteredLightsNode from "three/addons/tsl/lighting/ClusteredLightsNode.js";
import type { Node, NodeBuilder } from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  directPointLight,
  diffuseContribution,
  dot,
  getDistanceAttenuation,
  int,
  luminance,
  normalView,
  positionView,
  smoothstep,
  vec3,
} from "three/tsl";

export type LampVariant = "a" | "b" | "c";

type V3 = Node<"vec3">;
type F = Node<"float">;
type I = Node<"int">;
type Lit = {
  directDiffuse: V3;
  directSpecular: V3;
};
type Builder = NodeBuilder & {
  context: { reflectedLight: Lit };
  lightsNode: { setupDirectLight(builder: unknown, node: unknown, data: unknown): void };
};
type Clustered = {
  maxLightsPerCluster: number;
  _lightsCount: I;
  _initGrid(renderer: unknown): void;
  _getTile(i: unknown): I;
  _getLightData(index: unknown): {
    color: V3;
    decay: F;
    viewPosition: V3;
    distance: F;
    spotDirection: V3;
    spotOffset: F;
  };
};
type Lamp = { node: Clustered; builder: Builder };

const eachLamp = (
  { node }: Lamp,
  body: (lamp: ReturnType<Clustered["_getLightData"]>, vector: V3, direction: V3, spot: F) => void,
) => {
  Loop(node.maxLightsPerCluster, ({ i }) => {
    const lightIndex = node._getTile(i);
    If(lightIndex.equal(int(0)), () => {
      Break();
    });
    const lamp = node._getLightData(lightIndex.sub(1));
    const lightVector = lamp.viewPosition.sub(positionView);
    const spot = smoothstep(0, 1, dot(lightVector.normalize(), lamp.spotDirection).sub(lamp.spotOffset)).toVar();
    const inRange = lamp.distance
      .equal(0)
      .or(dot(lightVector, lightVector).lessThanEqual(lamp.distance.mul(lamp.distance)));
    If(inRange.and(spot.greaterThan(0)), () => {
      body(lamp, lightVector, lightVector.normalize(), spot);
    });
  });
};

const variantA = ({ node, builder }: Lamp) => {
  Fn(() => {
    If(node._lightsCount.greaterThan(0), () => {
      eachLamp({ node, builder }, (lamp, lightVector, _direction, spot) => {
        builder.lightsNode.setupDirectLight(
          builder,
          node,
          directPointLight({
            color: lamp.color.mul(spot),
            lightVector,
            cutoffDistance: lamp.distance,
            decayExponent: lamp.decay,
          } as unknown as Parameters<typeof directPointLight>[0]),
        );
      });
    });
  }, "void")();
};

const variantB = ({ node, builder }: Lamp) => {
  Fn(() => {
    const sum = vec3(0).toVar();
    eachLamp({ node, builder }, (lamp, vector, direction, spot) => {
      const attenuation = getDistanceAttenuation({
        lightDistance: vector.length(),
        cutoffDistance: lamp.distance,
        decayExponent: lamp.decay,
      });
      const dotNL = normalView.dot(direction).clamp();
      sum.addAssign(lamp.color.mul(spot).mul(attenuation).mul(dotNL));
    });
    builder.context.reflectedLight.directDiffuse.addAssign(sum.mul(diffuseContribution).mul(1 / Math.PI));
  }, "void")();
};

const variantC = ({ node, builder }: Lamp) => {
  Fn(() => {
    const sum = vec3(0).toVar();
    const toward = vec3(0).toVar();
    eachLamp({ node, builder }, (lamp, vector, direction, spot) => {
      const attenuation = getDistanceAttenuation({
        lightDistance: vector.length(),
        cutoffDistance: lamp.distance,
        decayExponent: lamp.decay,
      });
      const dotNL = normalView.dot(direction).clamp();
      const arrived = lamp.color.mul(spot).mul(attenuation).mul(dotNL);
      sum.addAssign(arrived);
      toward.addAssign(direction.mul(luminance(arrived)));
    });
    const mean = toward.div(toward.length().max(1e-6));
    const facing = normalView.dot(mean).clamp();
    builder.lightsNode.setupDirectLight(builder, node, {
      lightDirection: mean,
      lightColor: sum.div(facing.max(1e-4)),
    });
  }, "void")();
};

class LampLightsNode extends ClusteredLightsNode {
  variant: LampVariant;
  constructor(variant: LampVariant, ...args: ConstructorParameters<typeof ClusteredLightsNode>) {
    super(...args);
    this.variant = variant;
  }
  override setupLights(builder: NodeBuilder, lightNodes: never) {
    const internals = this as unknown as Clustered;
    const shaped = builder as Builder;
    internals._initGrid(shaped.renderer);
    const lightingModel = shaped.context.reflectedLight;
    lightingModel.directDiffuse.toStack();
    lightingModel.directSpecular.toStack();
    super.setupLights(builder, lightNodes);
    const lamp = { node: internals, builder: shaped };
    if (this.variant === "a") variantA(lamp);
    else if (this.variant === "b") variantB(lamp);
    else variantC(lamp);
  }
}

export class LampLighting extends ClusteredLighting {
  variant: LampVariant;
  constructor(variant: LampVariant, ...args: ConstructorParameters<typeof ClusteredLighting>) {
    super(...args);
    this.variant = variant;
  }
  override createNode(lights = []) {
    return new LampLightsNode(
      this.variant,
      this.maxLights,
      this.tileSize,
      this.zSlices,
      this.maxLightsPerCluster,
    ).setLights(lights);
  }
}
