import * as THREE from "three";
import { patch } from "../core/core";
import { shatters } from "../crash/panes.glsl";
import { rooms } from "../design/rooms.glsl.ts";
import { sky } from "../buildings/facade.glsl.ts";
import { solid } from "../parts/skin";

/** In Solarpunk the house sinks away while the timber house of the same place grows. home: its middle and its base. */
const HEAD = "attribute vec3 home;",
  GO =
    "float gone1 = dreamAt(home.xy); transformed.y = mix(position.y, home.z - 3.0, gone1); if (gone1 > 0.98) transformed = vec3(0.0, -900.0, 0.0);";
const walls = () => {
  const m = solid(),
    before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("vec3 transformed = position;", `vec3 transformed = position;\n${GO}`);
  };
  m.customProgramCacheKey = () => "housewall";
  m.side = THREE.FrontSide;
  return m;
};
const glass = () =>
  patch(
    new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0 }),
    "houseglass",
    `${HEAD} attribute vec4 room; varying vec4 vRoom;`,
    `vRoom = room; ${GO}`,
    `varying vec4 vRoom; ${shatters} ${rooms} ${sky}`,
    {
      color_fragment: "diffuseColor.rgb = vec3(0.02, 0.024, 0.027);",
      emissivemap_fragment: `{ vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, alongV = normalize(cross(upV, normal) + vec3(1e-4, 0.0, 0.0)), eyeV = -normalize(vViewPosition);
  vec3 ray = vec3(dot(eyeV, alongV), dot(eyeV, upV), min(dot(eyeV, normal), -0.02)), mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); float px = max(fwidth(vRoom.x), 0.0005) + 0.002, one = vRoom.w, two = fract(one * 17.0); bool shop1 = vRoom.z > -0.5;
  vec3 atW = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, inside1; float oldW = oldAt(vec2(atW.x, -atW.z)), fres = 0.07 + 0.70 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0);
  if (shop1 && oldW > 0.5) { inside1 = shopRoom(vRoom.z, vRoom.xy, ray, 3.7, floor(one * 7.0) + vRoom.z, px, oldW) * mix(1.0, mix(0.10, 1.35, openNow(24.0, one)), uNight); fres *= 0.8; }
  else if (shop1) { inside1 = shopRoom(vRoom.z, vRoom.xy, ray, 3.9, floor(one * 7.0) + vRoom.z, px, oldW); inside1 = mix(inside1 * 0.62, inside1 * vec3(1.25, 0.95, 0.62) * 1.5 * mix(0.08, 1.0, openNow(vRoom.z, 0.5)), uNight); }
  else { float lit = step(1.0 - 0.62 * (vRoom.z < -1.5 ? uLit[0] : uLit[1]), one), up = vRoom.y, cloth = step(0.35, two) * smoothstep(0.0, 0.015, up - 1.0 + 0.55 * fract(one * 7.0)); fres += 0.05;
    inside1 = mix(vec3(0.030, 0.028, 0.026), vec3(0.115, 0.105, 0.09), smoothstep(0.1, 1.0, up)); inside1 = mix(inside1, vec3(0.30, 0.285, 0.25), cloth); inside1 = mix(inside1 * 0.8, (inside1 * 2.2 + vec3(0.10, 0.085, 0.06)) * vec3(1.25, 0.86, 0.50) * lit * 1.4 + inside1 * 0.02, uNight); mirror.xy += (vec2(two, fract(one * 41.0)) - 0.5) * 0.05; }
  vec3 burst = vec3(0.0); if (uBroken > 0.5) { atP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; alongP = (vec4(alongV, 0.0) * viewMatrix).xyz; burst = shatter(vec2(0.0)); fres *= 1.0 - burst.x; inside1 *= 1.0 - 0.55 * burst.x; mirror.xy += vec2(1.0, 0.7) * burst.z * 0.5; roughnessFactor = mix(roughnessFactor, 0.95, burst.x); }
  totalEmissiveRadiance = burst.y * vec3(0.50, 0.56, 0.57) * mix(1.0, 0.12, uNight) + (shop1 && oldW > 0.5 ? inside1 : flameLit(shop1 ? inside1 : neonPane(inside1, fract(one * 13.7), neonHere(vec2(atW.x, -atW.z)).x), oldW)) * (1.0 - fres) + skyIn(normalize(mirror), one * 97.0) * fres * 0.85; }`,
    },
  );
const cast = () =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "housedepth", HEAD, GO, "", {});
export const skins = { walls: walls(), glass: glass(), cast: cast() };
