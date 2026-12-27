import * as T from "three";

/** The light of a lamp in the air: soft at its edge, gone at its end. It points along z. */
export const flash = (reach: number, angle: number) => {
  const beam = new T.Mesh(
    new T.ConeGeometry(Math.tan(angle) * reach, reach, 32, 1, true).rotateX(-Math.PI / 2).translate(0, 0, reach / 2),
    new T.ShaderMaterial({
      side: T.FrontSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { reach: { value: reach } },
      vertexShader:
        "varying vec3 normalAt; varying vec3 eye; varying float along; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); normalAt = normalMatrix * normal; eye = -p.xyz; along = position.z; gl_Position = projectionMatrix * p; }",
      fragmentShader:
        "uniform float reach; varying vec3 normalAt; varying vec3 eye; varying float along; void main() { float soft = abs(dot(normalize(normalAt), normalize(eye))); float glow = smoothstep(0., 1.3, along) * (1. - smoothstep(reach * .6, reach, along)); gl_FragColor = vec4(1., .84, .57, soft * glow * .44); }",
    }),
  );
  beam.name = "Flashlight beam";
  return beam;
};
