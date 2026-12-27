import { shows } from "../cities/city";
import { neonStrength, neonWave } from "../neon/shader";
import * as THREE from "three";
import { attribute, float } from "three/tsl";
import { billboard, each, pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";
import { hung } from "./bulbs.ts";
import { me } from "../core/core";
import { named, open } from "../events/on.ts";
import { world } from "../core/world";
import { past } from "../core/past";
import { reel, type Season, seen } from "./film.ts";
import table from "./hill.json" with { type: "json" };
import { scenes } from "./scenes.ts";
import trees from "./trees.json" with { type: "json" };

const TRIES = new URLSearchParams(location.search).has("beam"),
  skips = (): number => (TRIES ? Number(new URLSearchParams(location.search).get("beam")) : 0);
const { wide, high, deep, foot, dots, front, mid } = table,
  EVERY = 2,
  BULBS = 120,
  SEASONS = Object.entries(table.shows) as [Season, (typeof table.shows)[Season]][],
  f = (v: number): string => v.toFixed(4);
const DYES = [
  [1, 0.03, 0.02],
  [0.02, 0.75, 0.08],
  [0.05, 0.16, 1],
  [1, 0.42, 0.04],
  [0.75, 0.08, 0.9],
  [0.55, 0.78, 1],
];
const thrown = (film: THREE.Texture, glass: boolean): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -6,
    uniforms: { uFilm: { value: film }, uOn: { value: 0 } },
    vertexShader:
      "varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D uFilm; uniform float uOn; varying vec3 vAt;
void main() {
  const vec3 FRONT = vec3(${f(front[0])}, 0.0, ${f(-front[1])}); vec3 off = vAt - vec3(${f(mid[0])}, ${f(foot)}, ${f(-mid[1])}); float before = dot(off, FRONT), side = dot(off, vec3(${f(-front[1])}, 0.0, ${f(-front[0])}));
  if (before < ${f(-deep)} || off.y < 0.0) discard;
  vec3 up = normalize(cross(dFdx(vAt), dFdy(vAt))); float faces = smoothstep(0.05, 0.75, abs(dot(up, normalize(FRONT + vec3(0.0, -0.12, 0.0)))));
  if (dot(up, cameraPosition - vAt) * dot(up, FRONT) < 0.0) discard;
  gl_FragColor = vec4(texture2D(uFilm, vec2(side / ${f(wide)} + 0.5, off.y / ${f(high)})).rgb * faces * uOn * ${glass ? "0.24" : "0.64"}, 1.0);
#include <colorspace_fragment>
}`,
  });
const strung = (): THREE.Mesh => {
  const { at, dye } = hung(trees, BULBS, DYES),
    seat = attribute<"vec3">("seat", "vec3"),
    own = attribute<"vec4">("dye", "vec4");
  const bulbs = new THREE.Mesh(pieces(at.length / 3, { seat: each(at, 3), dye: each(dye, 4) }));
  Object.assign(
    bulbs,
    billboard("bulbs", {
      place: seat,
      size: float(0.16),
      tint: own.rgb.mul(now.time.mul(own.a.add(1)).add(own.a.mul(40)).sin().mul(0.25).add(0.75)),
    }),
    { name: "hill lights" },
  );
  return bulbs;
};
export const lights = (
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  shown: (file: string) => THREE.Object3D | null,
) => {
  let film: THREE.WebGLRenderTarget | null = null,
    stone: THREE.ShaderMaterial | null = null,
    glass: THREE.ShaderMaterial | null = null,
    since = -1,
    frame = 0,
    was: Season | null = null,
    bulbs: THREE.Mesh | null = null,
    last = 0;
  const over = new Map<THREE.Object3D, THREE.Group>(),
    sheet = new THREE.PlaneGeometry(2, 2),
    flat = new THREE.Camera(),
    made = new Map<string, { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; ready: boolean }>();
  const slide = (name: string) => {
    const old = made.get(name);
    if (old) return old;
    const mesh = new THREE.Mesh(
        sheet,
        new THREE.ShaderMaterial({
          transparent: true,
          depthTest: false,
          depthWrite: false,
          uniforms: { uT: { value: 0 }, uMix: { value: 1 } },
          vertexShader:
            "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
          fragmentShader: `uniform float uT; uniform float uMix; varying vec2 vAt;\n${scenes[name]}\nvoid main() { gl_FragColor = vec4(max(vec3(0.0), scene(vec2(vAt.x * ${f(wide / 2)}, (vAt.y * 0.5 + 0.5) * ${f(high)}), uT)), uMix); }`,
        }),
      ),
      one = { mesh, ready: false };
    mesh.frustumCulled = false;
    made.set(name, one);
    renderer.compileAsync(mesh, flat).then(
      () => {
        one.ready = true;
      },
      (e: unknown) => {
        console.warn("no scene", name, String(e));
      },
    );
    return one;
  };
  const paints = (season: Season, t: number): void => {
    const { now, next, over: come, age, fresh } = reel(season, t),
      a = slide(now),
      b = slide(next),
      target = film as THREE.WebGLRenderTarget,
      before = renderer.getRenderTarget(),
      clears = renderer.autoClear;
    renderer.setRenderTarget(target);
    renderer.autoClear = false;
    renderer.clear();
    for (const [one, clock, much] of [
      [a, age, 1],
      [b, fresh, come],
    ] as const)
      if (one.ready && much > 0) {
        one.mesh.material.uniforms.uT.value = clock;
        one.mesh.material.uniforms.uMix.value = much;
        renderer.render(one.mesh, flat);
      }
    renderer.autoClear = clears;
    renderer.setRenderTarget(before);
  };
  const covers = (thing: THREE.Object3D): THREE.Group => {
    const old = over.get(thing);
    if (old) return old;
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.name = "light show";
    thing.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const { name } = o.material as THREE.Material;
      if (/^(room|iron)/.test(name)) return;
      const m = new THREE.Mesh(o.geometry, /^glass/.test(name) ? glass! : stone!);
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      m.matrixWorld.copy(o.matrixWorld);
      m.matrixWorldAutoUpdate = false;
      m.renderOrder = 3;
      group.add(m);
    });
    scene.add(group);
    over.set(thing, group);
    return group;
  };
  const off = (): void => {
    for (const g of over.values()) g.visible = false;
    if (bulbs) bulbs.visible = false;
    since = -1;
    was = null;
  };
  return (t: number): void => {
    const { month, hour, style } = world.get(),
      m = Math.round(month),
      here =
        !past(mid[0], mid[1]) &&
        (neonWave() ? neonStrength(mid[0], mid[1], "w") < 0.5 : !shows(style, "neon")) &&
        me.indoors === null &&
        seen(me.x, me.y, me.lift),
      season = here
        ? (SEASONS.find(([, { id }]) => {
            const e = named.find((o) => o.id === id);
            return e?.months.includes(m) && open(e, hour);
          })?.[0] ?? null)
        : null;
    if (season === null) {
      if (was) off();
      return;
    }
    if (!film) {
      film = new THREE.WebGLRenderTarget(dots[0], dots[1], {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      stone = thrown(film.texture, false);
      glass = thrown(film.texture, true);
    }
    if (was !== season) {
      was = season;
      since = t;
    }
    if (!slide(reel(season, skips()).now).ready) since = t;
    frame += 1;
    if (frame % EVERY === 0 || t - last > 0.5) {
      last = t;
      paints(season, t - since + skips());
    }
    const things = new Set(table.marks.map(shown).filter((o): o is THREE.Object3D => o !== null));
    for (const thing of things) covers(thing).visible = true;
    for (const [thing, g] of over) if (!things.has(thing)) g.visible = false;
    for (const one of [stone, glass]) one!.uniforms.uOn.value = Math.min(1, (t - since) / 2);
    if ("trees" in table.shows[season]) {
      if (!bulbs) {
        bulbs = strung();
        scene.add(bulbs);
      }
      bulbs.visible = true;
    } else if (bulbs) bulbs.visible = false;
  };
};
