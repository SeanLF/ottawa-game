import * as T from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  float,
  normalViewGeometry,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  varying,
  vec3,
} from "three/tsl";

export const flash = (reach: number, angle: number) => {
  const material = new MeshBasicNodeMaterial({
      side: T.FrontSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    along = varying(positionGeometry.z) as unknown as Parameters<typeof smoothstep>[2],
    soft = normalViewGeometry.normalize().dot(positionViewDirection).abs(),
    glow = smoothstep(0, 1.3, along).mul(smoothstep(reach * 0.6, reach, along).oneMinus());
  material.colorNode = vec3(1, 0.84, 0.57);
  material.opacityNode = soft.mul(glow).mul(float(0.44));
  const beam = new T.Mesh(
    new T.ConeGeometry(Math.tan(angle) * reach, reach, 32, 1, true).rotateX(-Math.PI / 2).translate(0, 0, reach / 2),
    material,
  );
  beam.name = "Flashlight beam";
  return beam;
};
