import { shows } from "../cities/city";
import { neonStrength, neonWave } from "../neon/values";
import * as THREE from "three/webgpu";
import type { WebGLRenderer } from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cross,
  dFdx,
  dFdy,
  float,
  Fn,
  normalize,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { billboard, each, pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";
import { grown, hung, type Standing } from "./bulbs.ts";
import { me } from "../core/core";
import { named, open } from "../events/on.ts";
import { world } from "../core/world";
import { past } from "../core/past";
import { reel, type Season, seen } from "./film.ts";
import table from "./hill.json" with { type: "json" };
import { sceneOf } from "./show.ts";
import trees from "./trees.json" with { type: "json" };

const TRIES = new URLSearchParams(location.search).has("beam"),
  skips = (): number => (TRIES ? Number(new URLSearchParams(location.search).get("beam")) : 0);
const { wide, high, deep, foot, dots, front, mid } = table,
  EVERY = 2,
  BULBS = 120,
  SEASONS = Object.entries(table.shows) as [Season, (typeof table.shows)[Season]][];
const DYES = [
  [1, 0.03, 0.02],
  [0.02, 0.75, 0.08],
  [0.05, 0.16, 1],
  [1, 0.42, 0.04],
  [0.75, 0.08, 0.9],
  [0.55, 0.78, 1],
];
const thrown = (film: THREE.Texture, glass: boolean, on: Node<"float">) => {
  const FRONT = vec3(front[0], 0, -front[1]),
    off = positionWorld.sub(vec3(mid[0], foot, -mid[1])),
    before = off.dot(FRONT),
    side = off.dot(vec3(-front[1], 0, -front[0])),
    up = cross(dFdx(positionWorld), dFdy(positionWorld)).normalize(),
    faces = smoothstep(0.05, 0.75, up.dot(normalize(FRONT.add(vec3(0, -0.12, 0)))).abs()),
    shown = before.greaterThan(-deep).and(off.y.greaterThan(0)),
    facing = up.dot(cameraPosition.sub(positionWorld)).mul(up.dot(FRONT)).greaterThan(0),
    material = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -6,
    }),
    color = texture(film, vec2(side.div(wide).add(0.5), off.y.div(high)))
      .rgb.mul(faces)
      .mul(on)
      .mul(glass ? 0.24 : 0.64);
  material.colorNode = color.mul(shown.and(facing).select(float(1), float(0)));
  return material;
};
interface Slide {
  mesh: THREE.Mesh;
  ready: boolean;
  uT: { value: number };
  uMix: { value: number };
}
export const strung = (rows: readonly (readonly number[])[]): THREE.Mesh => {
  const { at, dye } = hung(rows, BULBS, DYES),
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
  renderer: WebGLRenderer,
  shown: (file: string) => THREE.Object3D | null,
  land: Standing,
) => {
  let film: THREE.WebGLRenderTarget | null = null,
    stone: THREE.MeshBasicNodeMaterial | null = null,
    glass: THREE.MeshBasicNodeMaterial | null = null,
    since = -1,
    frame = 0,
    was: Season | null = null,
    bulbs: THREE.Mesh | null = null,
    wearing = "",
    looked = -9,
    last = 0;
  const over = new Map<THREE.Object3D, THREE.Group>(),
    sheet = new THREE.PlaneGeometry(2, 2),
    flat = new THREE.Camera(),
    lit = uniform(0),
    made = new Map<string, Slide>();
  const slide = (name: string): Slide => {
    const old = made.get(name);
    if (old) return old;
    const uT = uniform(0),
      uMix = uniform(1),
      material = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
      mesh = new THREE.Mesh(sheet, material),
      one: Slide = { mesh, ready: false, uT, uMix };
    material.fragmentNode = Fn(() => {
      const p = vec2(uv().x.sub(0.5).mul(wide), uv().y.mul(high)),
        at = sceneOf[name](p, uT);
      return vec4(at.max(vec3(0)), uMix);
    })();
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
        one.uT.value = clock;
        one.uMix.value = much;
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
  const dress = (): void => {
    const rows = grown(trees, land),
      now = rows.map((row) => row[5]).join();
    if (now === wearing) return;
    wearing = now;
    if (bulbs) {
      scene.remove(bulbs);
      bulbs.geometry.dispose();
      (bulbs.material as THREE.Material).dispose();
    }
    bulbs = rows.length ? strung(rows) : null;
    if (bulbs) scene.add(bulbs);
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
      stone = thrown(film.texture, false, lit);
      glass = thrown(film.texture, true, lit);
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
    lit.value = Math.min(1, (t - since) / 2);
    if ("trees" in table.shows[season]) {
      if (t < looked || t - looked > 1) {
        looked = t;
        dress();
      }
      if (bulbs) bulbs.visible = true;
    } else if (bulbs) bulbs.visible = false;
  };
};
