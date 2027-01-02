import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  Fn,
  positionGeometry,
  screenSize,
  smoothstep,
  uniform,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import * as THREE from "three/webgpu";
import { me } from "../../base/core/runtime-globals.ts";
import { uOld, uSky } from "../../base/core/shared-uniforms.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { uNeon } from "../buildings/cyberpunk/neon-uniforms.ts";
import { faintest, onSphere, rowsOf } from "../nature/sky/star-rotation.ts";
import { type Light, litOf } from "../nature/sky/sun-light.ts";

const DARK = 0.5,
  tint = new THREE.Color();
const toned = (bv: number): THREE.Color =>
  tint.setHSL(bv < 0.45 ? 0.6 : 0.09, Math.min(1, Math.abs(bv - 0.45) * 0.75), 0.86);
export const stars = (scene: THREE.Scene) => {
  const east = uniform(new THREE.Vector3()),
    up = uniform(new THREE.Vector3()),
    south = uniform(new THREE.Vector3()),
    limit = uniform(4),
    clear = uniform(0);
  let asked = false,
    mesh: THREE.Mesh | null = null,
    table: typeof import("../nature/sky/stars.json") | null = null;
  const look = () => {
    const star = attribute<"vec4">("star", "vec4"),
      way = vec3(star.xyz.dot(east), star.xyz.dot(up), star.xyz.dot(south)),
      over = limit.sub(star.w),
      seen = varying(
        smoothstep(0, 0.6, over)
          .mul(over.mul(0.22).add(0.28).clamp(0, 1))
          .mul(smoothstep(0, 0.3, way.y))
          .mul(now.time.mul(star.x.mul(3).add(5)).add(star.y.mul(90)).sin().mul(0.14).add(0.86)),
      ),
      far = varying(positionGeometry.xy).length(),
      made = new THREE.MeshBasicNodeMaterial({
        name: "stars",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
    made.vertexNode = Fn(() => {
      const at = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(cameraPosition.add(way.mul(100)), 1))).toVar(),
        wide = over.mul(0.4).add(1.4).clamp(1.4, 3.4).mul(screenSize.y.div(900).max(1));
      at.xy.addAssign(positionGeometry.xy.mul(wide).mul(2).div(screenSize).mul(at.w));
      return vec4(at.xy, at.w.mul(0.000001), at.w);
    })();
    made.colorNode = varying(attribute<"vec3">("tone", "vec3"));
    made.opacityNode = seen.mul(clear).mul(smoothstep(0.25, 1, far).oneMinus());
    return made;
  };
  const make = ({ rows }: { rows: number[][] }): THREE.Mesh => {
    const shape = new THREE.InstancedBufferGeometry(),
      sheet = new THREE.PlaneGeometry(2, 2),
      star = rows.flatMap(([right, high, size]) => [...onSphere(right, high), size]),
      tone = rows.flatMap(([, , , bv]) => toned(bv).toArray());
    shape.index = sheet.index;
    shape.setAttribute("position", sheet.attributes.position);
    shape.setAttribute("star", new THREE.InstancedBufferAttribute(new Float32Array(star), 4));
    shape.setAttribute("tone", new THREE.InstancedBufferAttribute(new Float32Array(tone), 3));
    shape.instanceCount = rows.length;
    return Object.assign(new THREE.Mesh(shape, look()), { frustumCulled: false, renderOrder: -5, name: "stars" });
  };
  return (l: Light): void => {
    if (l.night > DARK && !asked) {
      asked = true;
      import("../nature/sky/stars.json")
        .then(({ default: found }) => {
          table = found;
          mesh = make(found);
          scene.add(mesh);
        })
        .catch((e: unknown) => {
          asked = false;
          console.warn("no stars", String(e));
        });
    }
    if (!mesh || !table) return;
    const cover = Math.max(0, 1 - uSky.value.z * 1.3) * Math.max(0, 1 - uSky.value.y * 1.5),
      [a, b, c] = rowsOf(l.stars);
    clear.value = THREE.MathUtils.smoothstep(l.night, DARK, 1) * cover;
    mesh.visible = clear.value > 0.01;
    east.value.set(...a).normalize();
    up.value.set(...b).normalize();
    south.value.set(...c).normalize();
    limit.value = faintest(table.faintest, {
      far: Math.hypot(me.x - table.city[0], me.y - table.city[1]),
      old: uOld.value.x,
      neon: uNeon.value.w,
      moon: l.moon[1] > 0 ? litOf(l) : 0,
    });
  };
};
