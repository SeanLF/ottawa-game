import * as T from "three";
import { fauna } from "../../wild/draw";
import { eased, type Held, poseOf, type Stance } from "../../wild/pose.ts";
import type { Mood } from "./rules.ts";

const STANCE: Record<Mood, Stance> = { waiting: "stand", eating: "graze", following: "walk", browsing: "up", fleeing: "hiss" };
/** The same Canada goose as on the lawns of the city, one of her. `gait` is 0 while she stands. */
export const birdModel = async (scene: T.Scene) => {
  const root = new T.Group(), draws = await fauna(root);
  let held: Held = { ...poseOf("goose", "stand"), yaw: 0, sit: 0, open: 0 }, flap = 0;
  root.name = "Goose";
  scene.add(root);
  return {
    root,
    show: ({ x, y, z, level }: { x: number; y: number; z: number; level: number | null }, face: number, clock: number, gait: number, mood: Mood, honks: boolean, dt: number) => {
      const runs = mood === "fleeing", pose = poseOf("goose", honks ? "up" : mood === "waiting" && gait ? "walk" : STANCE[mood]), peck = mood === "eating" ? 0.12 * Math.sin(clock * 11) : 0;
      held = eased(held, { turns: [pose.turns[0], pose.turns[1] + peck, pose.turns[2]], pitch: pose.pitch, tail: pose.tail, yaw: mood === "browsing" ? Math.sin(clock * 2.8) * 0.9 : 0, sit: 0, open: runs ? 0.85 : honks ? 0.3 : 0 }, 9, dt);
      flap += dt * (runs ? 24 : 9);
      draws.one({ ...held, kind: "goose", coat: "goose", x, y, z, face, size: 1, tint: 1.25, phase: gait * 2.2, stride: gait ? 1 : 0, flap, beat: runs ? 0.7 : 0.2, roll: 0, aloft: level !== null });
    },
    end: () => { draws.end(); root.removeFromParent(); },
  };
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
