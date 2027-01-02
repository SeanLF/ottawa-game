import * as THREE from "three/webgpu";
import { against, shiftOf, signsOf } from "../../base/drawing/shader-nodes/sign-scene.ts";
import { alive } from "./refresh-skipping.ts";

interface Eyes {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
}
type Picture = THREE.TextureNode<"vec4">;
let indoors: Eyes | null = null;
export const inside = (room: Eyes, show: () => void): void => {
  indoors = room;
  try {
    show();
  } finally {
    indoors = null;
  }
};
class After extends THREE.Node<"vec4"> {
  readonly picture: Picture;
  readonly draw: (renderer: THREE.Renderer) => void;

  constructor(picture: Picture, draw: (renderer: THREE.Renderer) => void) {
    super("vec4");
    this.picture = picture;
    this.draw = draw;
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
  }

  override setup(): Picture {
    return this.picture;
  }

  override updateBefore({ renderer }: THREE.NodeFrame): undefined {
    if (renderer) this.draw(renderer);
  }
}
export const after = (
  picture: Picture,
  depth: { value: THREE.Texture },
  scene: THREE.Scene,
  eye: THREE.PerspectiveCamera,
): THREE.Node<"vec4"> => {
  const still = eye.clone();
  let state: THREE.RendererUtils.RendererState | undefined;
  return new After(picture, (renderer) => {
    const signs = signsOf(indoors?.scene ?? scene),
      shown = signs.children.filter((o) => o.visible),
      target = picture.value.renderTarget;
    if (!target || !shown.length) return;
    for (const o of shown) if (o instanceof THREE.Mesh) alive.add(o.material as THREE.Material);
    still.copy(indoors?.camera ?? eye, false);
    Object.assign(still, { coordinateSystem: eye.coordinateSystem, _reversedDepth: eye.reversedDepth });
    still.updateProjectionMatrix();
    against(depth.value, eye, indoors ? [0, 0] : shiftOf(still.projectionMatrix, eye.projectionMatrix));
    state = THREE.RendererUtils.resetRendererState(renderer, state as never);
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(signs, still);
    } finally {
      THREE.RendererUtils.restoreRendererState(renderer, state);
    }
  });
};
