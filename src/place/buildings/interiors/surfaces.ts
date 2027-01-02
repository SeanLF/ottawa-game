import { attribute, bumpMap, texture, uniform, uv } from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import type { World } from "../../../base/drawing/shader-nodes/weather-shader.ts";
import { coat, metal, painted, stoneSkin } from "../../rendering/city-materials.ts";
import type { Look, Stage } from "./blueprint.ts";
import type { Stuff } from "./fittings.ts";
import { type Drawn, drawn } from "./procedural-textures.ts";
import { ROLES, type Role, type SurfaceRow, surfaceRow } from "./surface-rows.ts";

const TONE: Partial<Record<Role, keyof Omit<Look, "warm" | "carpet">>> = {
  stone: "stone",
  vault: "vault",
  trim: "trim",
  marble: "floor",
  wood: "wood",
  metal: "metal",
  cloth: "cloth",
  moss: "moss",
  ruby: "ruby",
  glow: "lamp",
};
const SIDES = 64;
const sheet = (() => {
  let seed = 1337;
  const data = new Uint8Array(SIDES * SIDES * 4);
  for (let k = 0; k < data.length; k += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[k] = seed >>> 24;
  }
  const t = new THREE.DataTexture(data, SIDES, SIDES);
  Object.assign(t, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    needsUpdate: true,
  });
  return t;
})();
const world = (): World => ({ noise: sheet, land: null, night: now.night });
const baseOf = (tone: string) => attribute<"vec3">("color", "vec3").mul(uniform(new THREE.Color(tone)));

const pictureOf = (role: Role, sample: SurfaceRow, tint: string, kind: Drawn, ground: string): THREE.NodeMaterial => {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
    base = baseOf(tint),
    seen = texture(drawn(kind, ground), uv().div(uniform(sample.size))),
    fine = texture(sheet, uv().div(0.35)).a;
  m.name = `inside ${role}`;
  m.colorNode = base.mul(seen.rgb);
  m.roughnessNode = uniform(sample.rough);
  m.metalnessNode = uniform(sample.metal);
  if (sample.strength > 0)
    m.normalNode = bumpMap(fine, uniform(sample.strength * 0.004)) as unknown as THREE.Node<"vec3">;
  return m;
};

const sharedOf = (role: Role, sample: SurfaceRow, tint: string): THREE.NodeMaterial => {
  const w = world(),
    base = baseOf(tint);
  if (sample.shared === "metal") return metal(w, base, sample.rough, sample.metal);
  if (sample.shared === "cloth" || sample.shared === "painted") return painted(w, base, sample.rough, "thing");
  if (sample.shared === "stone") {
    const m = stoneSkin(w, "stone", base, sample.rough, "thing");
    m.name = `inside ${role}`;
    return m;
  }
  const m = coat(
    w,
    { set: "boards", wide: sample.size, bump: sample.strength, hue: role === "trim" ? 0.45 : 0.55 },
    base,
    "thing",
  );
  m.name = `inside ${role}`;
  return m;
};

interface Choice {
  role: Role;
  sample: SurfaceRow;
  tint: string;
  clad?: Stage["clad"];
  look?: Look;
  leaves?: boolean;
}
const pictureFor = ({ role, sample, tint, clad, look, leaves }: Choice): THREE.Material => {
  if (role === "vault" && clad?.vault === "plaster") {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    m.name = "inside vault";
    m.colorNode = baseOf(tint);
    m.roughnessNode = uniform(sample.rough);
    m.metalnessNode = uniform(sample.metal);
    return m;
  }
  let kind = sample.picture as Drawn,
    ground = "#ffffff";
  if (role === "vault" && clad?.vault) kind = clad.vault as Drawn;
  if (role === "carpet") {
    kind = (clad?.carpet ?? (leaves ? "carpet" : "pile")) as Drawn;
    ground = !clad?.carpet && look ? (look.carpet ?? look.cloth) : "#ffffff";
  }
  return pictureOf(role, sample, tint, kind, ground);
};

const materialOf = (
  role: Role,
  clad: Stage["clad"],
  look: Look | undefined,
  leaves: boolean | undefined,
): THREE.Material | undefined => {
  if (role === "glow" || role === "glass")
    return new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (role === "frost")
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
      roughness: 0.2,
    });
  const sample = surfaceRow(role),
    key = TONE[role],
    tint = look && key ? look[key] : "#ffffff";
  if (sample.shared) return sharedOf(role, sample, tint);
  return pictureFor({ role, sample, tint, clad, look, leaves });
};

export const dressed = (clad?: Stage["clad"], look?: Look, leaves?: boolean): Record<Stuff, THREE.Material> => {
  const made: Partial<Record<Role, THREE.Material>> = {};
  for (const role of ROLES)
    Object.defineProperty(made, role, {
      configurable: true,
      enumerable: true,
      get: () => {
        const value = materialOf(role, clad, look, leaves);
        Object.defineProperty(made, role, { value, enumerable: true });
        return value;
      },
    });
  return made as Record<Stuff, THREE.Material>;
};
