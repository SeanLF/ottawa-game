import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Mood } from "./rules.ts";

export const birdModel = async () => {
  const { scene } = await new GLTFLoader().loadAsync("/models/folk/goose-1.glb");
  scene.name = "Goose";
  const part = (name: string) => {
    const found = scene.getObjectByName(name);
    if (!found) throw new Error(`goose-1.glb is missing ${name}`);
    return found;
  };
  const body = part("body"), neck = part("neck"), left = part("wingL"), right = part("wingR"), footL = part("footL"), footR = part("footR");
  neck.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial) || o.material.color.g < 0.6) return;
    o.scale.y *= 1.35;
    o.position.y -= 0.012;
    o.material.emissive.set(0xffe9cd);
    o.material.emissiveIntensity = 0.24;
  });
  const animate = (clock: number, gait: number, mood: Mood, honk: boolean, dt: number) => {
    const run = mood === "fleeing", stride = Math.sin(gait), moving = gait !== 0;
    body.rotation.z = stride * (run ? 0.15 : 0.09);
    body.position.y = 0.35 + (moving ? Math.abs(stride) * 0.035 : 0);
    footL.rotation.x = stride * 0.62;
    footR.rotation.x = -footL.rotation.x;
    const head = mood === "eating" ? 1.35 + Math.sin(clock * 19) * 0.13 : honk ? 0.38 : run ? 0.73 : 0.01;
    neck.rotation.x = T.MathUtils.damp(neck.rotation.x, head, 12, dt);
    neck.rotation.y = mood === "browsing" ? Math.sin(clock * 2.8) * 0.58 : 0;
    const wing = run ? 1.12 + Math.sin(gait * 2) * 0.22 : 0;
    left.rotation.y = T.MathUtils.damp(left.rotation.y, wing, 12, dt);
    right.rotation.y = -left.rotation.y;
  };
  return { scene, animate };
};

export const tray = () => {
  const group = new T.Group();
  group.name = "Fries";
  const box = (w: number, h: number, d: number, color: number, emissive = 0) => new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.35, roughness: 0.8 }));
  group.add(box(0.43, 0.035, 0.31, 0x594138, 0x402715));
  const carton = box(0.22, 0.055, 0.19, 0x924138);
  carton.position.y = 0.04;
  group.add(carton);
  for (let k = 0; k < 14; k += 1) {
    const fry = box(0.021, 0.022, 0.13, 0xffcd78, 0xd0882d);
    fry.position.set((k % 6 - 2.5) * 0.029, 0.078 + Math.floor(k / 6) * 0.015, Math.sin(k * 7) * 0.03);
    fry.rotation.y = Math.sin(k * 9) * 0.55;
    group.add(fry);
  }
  return group;
};

export const flash = (reach: number, angle: number) => {
  const beam = new T.Mesh(
    new T.ConeGeometry(Math.tan(angle) * reach, reach, 32, 1, true).rotateX(-Math.PI / 2).translate(0, 0, reach / 2),
    new T.ShaderMaterial({
      side: T.FrontSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
      uniforms: { reach: { value: reach } },
      vertexShader: "varying vec3 normalAt; varying vec3 eye; varying float along; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); normalAt = normalMatrix * normal; eye = -p.xyz; along = position.z; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform float reach; varying vec3 normalAt; varying vec3 eye; varying float along; void main() { float soft = abs(dot(normalize(normalAt), normalize(eye))); float glow = smoothstep(0., 1.3, along) * (1. - smoothstep(reach * .6, reach, along)); gl_FragColor = vec4(1., .84, .57, soft * glow * .44); }",
    }),
  );
  beam.name = "Flashlight beam";
  return beam;
};

export const dispose = (object: T.Object3D) => {
  object.removeFromParent();
  object.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } });
};
