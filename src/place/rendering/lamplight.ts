import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import ClusteredLightsNode from "three/addons/tsl/lighting/ClusteredLightsNode.js";
import {
  BRDF_GGX,
  dot,
  Fn,
  getDistanceAttenuation,
  If,
  int,
  luminance,
  normalView,
  positionView,
  roughness,
  smoothstep,
  specularColorBlended,
  specularF90,
  vec3,
} from "three/tsl";
import { LightsNode, type Node, type NodeBuilder, type NodeFrame } from "three/webgpu";

type V3 = Node<"vec3">;
type F = Node<"float">;
type I = Node<"int">;
type I4 = Node<"ivec4"> & { element(i: number): I };
type Lit = {
  directDiffuse: V3;
  directSpecular: V3;
};
type Builder = NodeBuilder & {
  context: { reflectedLight: Lit };
  lightsNode: { setupDirectLight(builder: unknown, node: unknown, data: unknown): void };
};
type Clustered = {
  _compute: { count: number } | null;
  maxLightsPerCluster: number;
  _chunksPerCluster: number;
  _screenClusterIndex: I;
  _lightIndexes: { element(index: unknown): { toVar(): I4 } };
  _initGrid(renderer: unknown): void;
  _getLightData(index: unknown): {
    color: V3;
    decay: F;
    viewPosition: V3;
    distance: F;
    spotDirection: V3;
    spotOffset: F;
  };
};

class LampLightsNode extends ClusteredLightsNode {
  #empty: Clustered["_compute"] = null;
  #size = 0;
  override updateBefore(frame: NodeFrame): undefined {
    const grid = this as unknown as Clustered,
      dark = this.clusteredLights.length === 0;
    if (dark && grid._compute && grid._compute === this.#empty && grid._compute.count === this.#size) return;
    super.updateBefore(frame);
    this.#empty = dark ? grid._compute : null;
    this.#size = grid._compute?.count ?? 0;
  }
  override setupLights(builder: NodeBuilder, lightNodes: never) {
    const node = this as unknown as Clustered;
    const shaped = builder as Builder;
    node._initGrid(shaped.renderer);
    const lightingModel = shaped.context.reflectedLight;
    lightingModel.directDiffuse.toStack();
    lightingModel.directSpecular.toStack();
    LightsNode.prototype.setupLights.call(this, builder, lightNodes);
    Fn(() => {
      const sum = vec3(0).toVar();
      const toward = vec3(0).toVar();
      const glint = vec3(0).toVar();
      const addLamp = (index: I) => {
        const lamp = node._getLightData(index.sub(1));
        const vector = lamp.viewPosition.sub(positionView);
        const spot = smoothstep(0, 1, dot(vector.normalize(), lamp.spotDirection).sub(lamp.spotOffset)).toVar();
        const inRange = lamp.distance.equal(0).or(dot(vector, vector).lessThanEqual(lamp.distance.mul(lamp.distance)));
        If(inRange.and(spot.greaterThan(0)), () => {
          const direction = vector.normalize();
          const attenuation = getDistanceAttenuation({
            lightDistance: vector.length(),
            cutoffDistance: lamp.distance,
            decayExponent: lamp.decay,
          });
          const dotNL = normalView.dot(direction).clamp();
          const arrived = lamp.color.mul(spot).mul(attenuation).mul(dotNL);
          sum.addAssign(arrived);
          toward.addAssign(direction.mul(luminance(arrived)));
          const shine = BRDF_GGX({
            lightDirection: direction,
            f0: specularColorBlended,
            f90: specularF90,
            roughness,
          }) as unknown as V3;
          glint.addAssign(arrived.mul(shine));
        });
      };
      const groups = node.maxLightsPerCluster / 4;
      const addGroup = (group: number) => {
        const chunk = node._lightIndexes
          .element(node._screenClusterIndex.mul(int(node._chunksPerCluster)).add(int(group)))
          .toVar();
        If(chunk.element(0).greaterThan(0), () => {
          for (let slot = 0; slot < 4; slot += 1) {
            const index = chunk.element(slot);
            If(index.greaterThan(0), () => {
              addLamp(index);
            });
          }
          if (group + 1 < groups) addGroup(group + 1);
        });
      };
      addGroup(0);
      const mean = toward.div(toward.length().max(1e-6));
      const facing = normalView.dot(mean).clamp();
      const before = lightingModel.directSpecular.toVar();
      shaped.lightsNode.setupDirectLight(shaped, node, {
        lightDirection: mean,
        lightColor: sum.div(facing.max(1e-4)),
      });
      lightingModel.directSpecular.assign(before.add(glint));
    }, "void")();
  }
}

export class LampLighting extends ClusteredLighting {
  constructor(maxLights = 1024) {
    super(maxLights, 32, 24, 32);
  }
  override createNode(lights = []) {
    return new LampLightsNode(this.maxLights, this.tileSize, this.zSlices, this.maxLightsPerCluster).setLights(lights);
  }
}
