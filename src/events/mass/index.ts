import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { me, onChip, patch, uni } from "../../core/core";
import { sheet as sheetOf } from "../../people/closet";
import { sendRows } from "../../draw/rows";
import plan from "./areas.json";
import { type Bar, barriers } from "./bars";
import { spare, tablet } from "../../detail/settings";
import { aside, BODIES, type Guest, LOW, muchAt, STEP, stepOf, unpacked } from "./look.ts";
import { BODY, COLOUR, HEAD, PAINT, PLACE } from "./people.glsl.ts";

const HOME = "/models/feasts",
  FIGURES = "figures-2",
  PLACES = "places-2",
  STRIDE = 4;
/** From these distances on, in metres, a square is drawn with the next plainer figures; and how far it is drawn at all. */
const PLAINER = spare ? tablet.crowdPlainer : [5, 24, 66],
  WHOLE = spare ? tablet.crowdWhole : 1e9,
  FARTHEST = 1500,
  ROUND = 14,
  STEADY = 1.5;
/** Within `RING` metres each has the finest figure and the whole picture of its person. So many of the nearest that he sees, not farther off than `BESIDE`, are our real people. Who is near is looked up now and then. */
const RING = spare ? tablet.crowdRing : 9,
  REAL = spare ? tablet.crowdReal : 80,
  BESIDE = spare ? tablet.crowdBeside : 7,
  AHEAD = 1.2,
  MOST = 90,
  LOOKS = 0.2,
  /** What he sees at his sides: from so far behind the lens, the cosine of half the angle. */ BACK = 1,
  SIDE = 0.45,
  /** Between two amounts of people nobody notices the step. */ FINER = 48;
/** Somebody of the crowd near enough to be one of our people: where he stands now, and what he looks like. */
export interface Close extends Guest {
  seed: number;
  body: string;
  x: number;
  y: number;
  z: number;
}
interface Square {
  x: number;
  y: number;
  z: number;
  area: number;
  at: number;
  many: number[];
  level: number;
  far: number;
  part: number;
}
interface Shape {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  who: THREE.InstancedBufferAttribute;
}
const NAMES = {
  position: "position",
  _one: "one",
  _two: "two",
  _claps: "claps",
  _both: "both",
  _films: "films",
  _flat: "bent",
  _spot: "spot",
  _rest: "rest",
  _dye: "dye",
} as const;
/** The sea of red on Canada Day: tens of thousands on the squares, streets and lawns of areas.json. Where each of them stands and how he looks lies in one table; everything he does is done by the chip. */
export const mass = async (scene: THREE.Object3D, camera: THREE.PerspectiveCamera) => {
  const [table, figures, sheet] = await Promise.all([
    fetch(`${HOME}/${PLACES}.bin`).then((r) => {
      if (!r.ok) throw new Error(`${PLACES} ${r.status}`);
      return r.arrayBuffer();
    }),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${HOME}/${FIGURES}.glb`),
    new THREE.TextureLoader().loadAsync(`${HOME}/${FIGURES}.webp`),
  ]);
  Object.assign(sheet, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 });
  const long = new DataView(table).getUint32(0, true),
    { from, cells, bars } = JSON.parse(new TextDecoder().decode(new Uint8Array(table, 4, long))) as {
      from: [number, number];
      cells: number[][];
      bars: Bar[];
    },
    rows = new Uint16Array(table, 4 + long),
    total = rows.length / STRIDE;
  const squares: Square[] = cells.map(([x, y, z, area, at, ...many]) => ({
      x,
      y,
      z,
      area,
      at,
      many,
      level: -1,
      far: 0,
      part: 1,
    })),
    whole = BODIES.map((_, b) => squares.reduce((n, s) => n + s.many[b], 0));
  const own = {
    uFrom: { value: new THREE.Vector2(...from) },
    uHim: { value: new THREE.Vector4() },
    uShow: { value: new THREE.Vector3() },
    uCheer: { value: 0 },
    uWhole: { value: WHOLE },
  };
  const paint = (map: THREE.Texture, ...how: string[]): THREE.Material => {
      const m = patch(
        new THREE.MeshStandardMaterial({ roughness: 0.86, side: THREE.DoubleSide }),
        `crowd ${how.join(" ")}`,
        HEAD,
        BODY,
        PAINT,
        { map_fragment: COLOUR },
        { ...own, uSheet: { value: map } },
      );
      m.defines = { ...m.defines, ...Object.fromEntries(how.map((d) => [d, ""])) };
      return m;
    },
    fine = paint(sheet, "FINE"),
    plain = paint(sheet),
    finest = (await Promise.all(BODIES.map((id) => sheetOf(id)))).map((own) => paint(own, "FINE", "CLOSE"));
  const group = new THREE.Group(),
    add = (geometry: THREE.InstancedBufferGeometry, material: THREE.Material, most: number, name: string): Shape => {
      const who = new THREE.InstancedBufferAttribute(new Uint16Array(most * STRIDE), STRIDE).setUsage(
          THREE.DynamicDrawUsage,
        ),
        mesh = Object.assign(new THREE.Mesh(geometry.setAttribute("who", who), material), {
          frustumCulled: false,
          visible: false,
          name,
        });
      geometry.instanceCount = 0;
      group.add(mesh);
      return { mesh, who };
    };
  const [nearest, ...shapes] = [0, 1, 2, 3, 4].map((level) =>
    BODIES.map((_, b) => {
      const made = figures.scene.getObjectByName(`${b}-${level}`) as THREE.Mesh,
        geometry = new THREE.InstancedBufferGeometry();
      for (const [had, name] of Object.entries(NAMES)) geometry.setAttribute(name, made.geometry.getAttribute(had));
      geometry.setAttribute("normal", made.geometry.getAttribute("_flat"));
      const shape = add(
        geometry.setIndex(made.geometry.getIndex()),
        level === 0 ? finest[b] : level < 3 ? fine : plain,
        level === 0 ? MOST : whole[b],
        `crowd ${level}`,
      );
      shape.mesh.receiveShadow = true;
      return shape;
    }),
  );
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    spots = add(
      new THREE.InstancedBufferGeometry()
        .setAttribute("position", flat.getAttribute("position"))
        .setIndex(flat.getIndex()),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        defines: { SHADE: "" },
        uniforms: { ...own, uNight: uni.uNight },
        vertexShader: `varying vec2 p; varying float far2; ${PLACE}\nvoid main() { float ground; bool real; vec2 at = placeOf(ground, real); p = position.xz * 2.0; far2 = smoothstep(18.0, 70.0, distance(cameraPosition, vec3(at.x, ground, -at.y))); float wide = 1.15 + 0.75 * far2; gl_Position = real ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at.x + position.x * wide - 0.12, ground + 0.03, -at.y + position.z * wide - 0.14, 1.0); }`,
        /** From far off nobody sees the ground between people who stand close, only the dark between them and the red that shines on it. */
        fragmentShader:
          "uniform float uNight; varying vec2 p; varying float far2; void main() { gl_FragColor = vec4(vec3(0.045, 0.008, 0.007) * far2 * (1.0 - uNight), (0.5 + 0.35 * far2) * (1.0 - 0.5 * uNight) * (1.0 - smoothstep(0.25, 1.0, length(p)))); }",
      }),
      total,
      "crowd shade",
    );
  spots.mesh.renderOrder = 3;
  group.add(barriers(bars));
  group.visible = false;
  await onChip()
    ?.compileAsync(group, camera, scene as THREE.Scene)
    .catch(() => null);
  scene.add(group);
  const view = new THREE.Frustum(),
    eye = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), ROUND),
    shares = plan.areas.map(() => 0),
    people = new Map<number, Close>();
  let looked = -LOOKS,
    close: { k: number; x: number; y: number; far: number }[] = [],
    seen: Square[] = [],
    drawn = 0,
    ring = 0;
  const send = ({ mesh, who }: Shape, many: number): void => {
    mesh.geometry.instanceCount = many;
    mesh.visible = many > 0;
    if (many) sendRows(who, many);
  };
  const shown = (s: Square, b: number): number => Math.ceil(s.many[b] * shares[s.area]),
    drawnOf = (s: Square, b: number): number => Math.ceil(shown(s, b) * s.part);
  /** Which squares he can see, and how plain; the lists are written again only when that changes. */
  const looks = (fresh: boolean): boolean => {
    let changed = fresh;
    view.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of squares) {
      ball.center.set(s.x, s.z + 1, -s.y);
      s.far = ball.center.distanceTo(camera.position);
      const near = Math.max(0, s.far - ROUND),
        wanted =
          s.far > FARTHEST || !shares[s.area] || !view.intersectsSphere(ball)
            ? -1
            : PLAINER.filter((d) => near > d).length,
        level =
          wanted < 0 ||
          s.level < 0 ||
          wanted === s.level ||
          Math.abs(near - PLAINER[Math.min(wanted, s.level)]) > STEADY
            ? wanted
            : s.level;
      const part = level < 0 ? s.part : stepOf(near, WHOLE, s.part);
      if (level !== s.level || part !== s.part) {
        s.level = level;
        s.part = part;
        changed = true;
      }
    }
    return changed;
  };
  const writes = (): void => {
    seen = squares.filter((s) => s.level >= 0).sort((a, b) => a.far - b.far);
    drawn = 0;
    const counts = shapes.map((all) => all.map(() => 0));
    let shades = 0;
    for (const s of seen) {
      let at = s.at;
      for (let b = 0; b < BODIES.length; b += 1) {
        const many = drawnOf(s, b),
          mine = rows.subarray(at * STRIDE, (at + many) * STRIDE);
        shapes[s.level][b].who.array.set(mine, counts[s.level][b] * STRIDE);
        counts[s.level][b] += many;
        spots.who.array.set(mine, shades * STRIDE);
        shades += many;
        at += s.many[b];
      }
    }
    drawn = shades;
    shapes.forEach((all, level) => {
      all.forEach((shape, b) => {
        send(shape, counts[level][b]);
      });
    });
    send(spots, shades);
  };
  /** Writes the list of the finest figures, and tells how far round him our real people stand. */
  const nears = (): number => {
    close = [];
    for (const s of squares) {
      if (Math.hypot(s.x - me.x, s.y - me.y) > RING + AHEAD + ROUND || !shares[s.area]) continue;
      let at = s.at;
      for (let b = 0; b < BODIES.length; b += 1) {
        for (let k = at; k < at + shown(s, b); k += 1) {
          const x = from[0] + rows[k * STRIDE] * STEP,
            y = from[1] + rows[k * STRIDE + 1] * STEP,
            far = Math.hypot(x - me.x, y - me.y);
          if (far < RING + AHEAD) {
            close.push({ k, x, y, far });
            if (!people.has(k))
              people.set(k, {
                ...unpacked(rows[k * STRIDE + 3]),
                seed: k % 4096,
                body: BODIES[b],
                x,
                y,
                z: LOW + rows[k * STRIDE + 2] / 100,
              });
          }
        }
        at += s.many[b];
      }
    }
    close.sort((a, b) => a.far - b.far);
    if (people.size > MOST * BODIES.length) {
      const kept = new Set(close.map(({ k }) => k));
      for (const k of people.keys()) if (!kept.has(k)) people.delete(k);
    }
    const counts = nearest.map(() => 0);
    for (const { k, far } of close) {
      if (far < ring - AHEAD) continue;
      const b = BODIES.indexOf(people.get(k)!.body as (typeof BODIES)[number]);
      if (counts[b] < MOST) {
        nearest[b].who.array.set(rows.subarray(k * STRIDE, (k + 1) * STRIDE), counts[b] * STRIDE);
        counts[b] += 1;
      }
    }
    nearest.forEach((shape, b) => {
      send(shape, counts[b]);
    });
    return Math.min(BESIDE, close.filter(({ x, y }) => ahead(x, y))[REAL]?.far ?? BESIDE);
  };
  /** Whoever stands behind the lens is not drawn at all. */
  const ahead = (x: number, y: number): boolean => {
    const c = Math.cos(me.look),
      s = Math.sin(me.look),
      dx = x - camera.position.x + c * BACK,
      dy = y + camera.position.z + s * BACK;
    return dx * c + dy * s > SIDE * Math.hypot(dx, dy);
  };
  const none: readonly Close[] = [],
    real: Close[] = [];
  return {
    bars,
    /** Whether anybody of it is there now. */
    stands: (): boolean => group.visible,
    /** Once a frame. `above`: over which place there is something to see, and for how many seconds. It gives those who are to be drawn as our people, without `folk` nobody. */
    step: (
      now: number,
      hour: number,
      due: boolean,
      above: { x: number; y: number; t: number } | null,
      folk: boolean,
    ): readonly Close[] => {
      let fresh = false;
      plan.areas.forEach(({ hours }, k) => {
        const share = due ? Math.round(muchAt(hours, hour) * FINER) / FINER : 0;
        if (share !== shares[k]) {
          shares[k] = share;
          fresh = true;
        }
      });
      group.visible = shares.some((v) => v > 0);
      if (!group.visible) return none;
      if (looks(fresh)) writes();
      const on = folk && me.lift < 3,
        him = own.uHim.value;
      if (on && (now - looked > LOOKS || now < looked || fresh)) {
        looked = now;
        ring = nears();
      }
      if (!on) for (const { mesh } of nearest) mesh.visible = false;
      him.set(me.x, me.y, on ? RING : 0, on ? ring : 0);
      own.uShow.value.set(above?.x ?? 0, above?.y ?? 0, above?.t ?? 0);
      own.uCheer.value += ((above ? 0.75 : 0.34) - own.uCheer.value) * 0.02;
      real.length = 0;
      if (!on) return none;
      const lens = { x: camera.position.x, y: -camera.position.z };
      for (const { k, x, y } of close) {
        if (Math.hypot(x - me.x, y - me.y) >= ring || !ahead(x, y)) continue;
        const p = people.get(k)!,
          put = aside(x, y, me),
          [px, py] = Math.abs(camera.position.y - p.z - 1.6) < 1.6 ? aside(...put, lens) : put;
        p.x = px;
        p.y = py;
        real.push(p);
      }
      return real;
    },
    /** For looking at it: how many are drawn just now, and how many of them are our people. */
    count: () => ({ drawn, real: real.length, total }),
  };
};
