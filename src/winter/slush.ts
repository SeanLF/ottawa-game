import * as THREE from "three";
import { beside, drives, longer, marked, trimmed, walks } from "../road/roads";
import { heated } from "../traffic/sweeping";
import rules from "./winter.json";
import { SLEIGHS } from "../old/shader";

const { span, points, move, gutter, shoulder, stop, lap, wear, greys, paths, heated: shares } = rules.streets,
  LATE = 1000,
  STRIPS = 2048,
  FADE = 1.3;
export const uRoads = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture },
  uRoadsAt = { value: new THREE.Vector4(0, 0, 0, 0) };
uRoads.value.needsUpdate = true;
export const warm = `
uniform sampler2D uRoads; uniform vec4 uRoadsAt;
float warmCell(ivec2 i) { vec4 w = texelFetch(uRoads, clamp(i, ivec2(0), ivec2(${points - 1})), 0); float many = floor(w.a / 4.0), street = w.r < 0.5 ? 1.0 : 1.0 - smoothstep(0.45, 0.9, abs(w.r - 4.0 - many * 0.5)); return max(smoothstep(1.0, 2.0, w.g), step(1.5, w.a - 4.0 * many) * street); }
float warmAt(vec2 at) {
  vec2 q = (at - uRoadsAt.xy) * uRoadsAt.z; if (uRoadsAt.z == 0.0 || max(abs(q.x), abs(q.y)) > 0.49) return 0.0;
  q = (q + 0.5) * ${points}.0 - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = fract(q); return mix(mix(warmCell(i), warmCell(i + ivec2(1, 0)), f.x), mix(warmCell(i + ivec2(0, 1)), warmCell(i + ivec2(1, 1)), f.x), f.y);
}`;
export const slush = `${warm}
struct Ice { vec3 rgb; float rough; float tread; float fresh; };
${SLEIGHS}
Ice iceOn(vec2 at, vec3 tar, float rim) {
  vec2 q = (at - uRoadsAt.xy) * uRoadsAt.z; float edge = max(abs(q.x), abs(q.y)), here = uRoadsAt.z * (1.0 - smoothstep(0.42, 0.49, edge)) * ${span}.0; vec4 w = textureLod(uRoads, q + 0.5, 0.0) * step(edge, 0.495);
  float kind = texelFetch(uRoads, ivec2(clamp(q + 0.5, 0.0, 0.999) * ${points}.0), 0).a * step(edge, 0.495), pure = (1.0 - smoothstep(0.03, 0.12, abs(kind - w.a))) * (1.0 - smoothstep(0.55, 0.85, fwidth(w.r) / max(1e-4, fwidth(at.x) + fwidth(at.y)))), many = floor(kind / 4.0), swept = smoothstep(60.0, 400.0, w.b), sort = kind < 1.5 ? 2.5 * swept : kind - 4.0 * many, ragged = (noise2(at * 1.3) - 0.5) * 0.3, net = max(step(1.5, kind) * smoothstep(0.42, 0.58, w.b + ragged), swept), busy = net * clamp(sort - 2.0, 0.0, 1.0), foot = smoothstep(0.25, 0.8, w.g), merge = 1.0 - smoothstep(0.1, 0.45, -w.g), u = w.r - 4.0, soft = min(fwidth(w.r), 1.0), laned = net * pure * merge * smoothstep(-0.03, 0.06, u) * (1.0 - smoothstep(many - 0.06, many + 0.03, u)), cross = net * foot;
  float fine = noise2(at * 7.0) * 0.6 + noise2(at * 19.0) * 0.4, mid = noise2(at * 1.7), slow = noise2(at * 0.13), drift = noise2(at * 0.16 + 5.0) * 7.0, streak = noise2(vec2(u * 11.0, drift)) * 0.6 + noise2(vec2(u * 27.0, drift * 1.7 + 7.0)) * 0.4; streak = mix(mid, streak, laned * (1.0 - smoothstep(0.02, 0.12, soft)));
  float own = hash2(vec2(floor(u), many * 3.0 + 1.0)), use = clamp(0.35 + 0.9 * own + (slow - 0.5) * 0.7, 0.3, 1.0), inlane = abs(fract(u) - 0.5), off = abs(inlane - 0.27 + (slow - 0.5) * 0.07), track = 1.0 - smoothstep(0.03 + 0.06 * use, 0.13 + 0.09 * use + soft * 0.7, off + (streak - 0.5) * 0.12); track = mix(track * mix(0.75, 1.0, use), 0.42, smoothstep(0.25, 0.9, soft)) * laned; float ridge = smoothstep(0.36, 0.5, inlane) * laned, oily = (1.0 - smoothstep(0.05, 0.2, inlane)) * laned * use;
  track = max(track, (1.0 - net) * (1.0 - smoothstep(0.12, 0.42, abs(rim - 1.35 + (slow - 0.5) * 0.3))) * 0.7);
  float film = mix(1.0, 0.44 + 0.42 * streak + 0.34 * ridge * (0.5 + streak) - 0.20 * oily, busy) * (1.0 - track * mix(0.62, 0.97, busy)); film = mix(film, mix(0.36 + 0.3 * mid * fine, 0.22 + 0.3 * mid * fine, merge), net * (1.0 - laned) * busy); film = mix(film, 0.10 + 0.3 * mid * fine, cross * min(here, 1.0)); film = mix(mix(0.62, 0.42, busy), film, min(here, 1.0));
  vec3 wet = tar * 0.42, dust = mix(vec3(0.70, 0.74, 0.80), vec3(0.40, 0.41, 0.43), busy) * (0.86 + 0.24 * fine); vec3 rgb = mix(wet, dust, clamp(film, 0.0, 1.0)); float rough = mix(0.30, 0.86, clamp(film * 1.3, 0.0, 1.0));
  float pile = (1.0 - smoothstep(0.35, 1.9, rim + (mid - 0.5) * 1.1)) * mix(0.45, 1.0, busy) * (1.0 - cross * 0.8); vec3 mush = mix(mix(vec3(0.17, 0.15, 0.13), vec3(0.46, 0.44, 0.41), smoothstep(0.25, 0.75, fine * 0.6 + mid * 0.4)), vec3(0.72, 0.76, 0.82), 1.0 - max(busy, 0.15)); rgb = mix(rgb, mush, pile * 0.92); rough = mix(rough, 0.7, pile);
  float fresh = min(1.0, 1.04 * exp(-max(0.0, uT - uRoadsAt.w - w.b + ${LATE}.0) / ${greys}.0)) * step(1.5, w.b); fresh *= 0.94 + 0.12 * (mid - 0.5); vec3 clean = tar * (0.30 + 0.07 * fine) + vec3(0.30) * step(0.93, hash2(floor(at * 26.0))) * (1.0 - smoothstep(0.004, 0.02, fwidth(at.x) + fwidth(at.y))); rgb = mix(rgb, clean, fresh); rough = mix(rough, 0.24, fresh);
  if (oldAt(at) > 0.5) return packedOn(at, rim, u, laned, foot * min(here, 1.0), fine, mid, slow);
  return Ice(rgb, rough, foot * min(here, 1.0), fresh);
}`;
interface Strip {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  nx0: number;
  ny0: number;
  nx1: number;
  ny1: number;
  wide: number;
  when: number;
}
const EDGE = 0.4,
  bare = () => {
    const g = new THREE.BufferGeometry();
    g.boundingSphere = new THREE.Sphere();
    return g;
  };
const flat = (blend: boolean) =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: blend ? THREE.CustomBlending : THREE.NoBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { at: uRoadsAt },
    vertexShader:
      "attribute vec4 say; varying vec4 v; uniform vec4 at; void main() { v = say; gl_Position = vec4((position.xy - at.xy) * at.z * 2.0, 0.0, 1.0); }",
    fragmentShader: "varying vec4 v; void main() { gl_FragColor = v; }",
  });
export const streets = async (renderer: THREE.WebGLRenderer) => {
  const [net, feet] = await Promise.all([drives(), walks()]),
    target = new THREE.WebGLRenderTarget(points, points, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearFilter,
      generateMipmaps: false,
    }),
    eye = new THREE.Camera(),
    scene = new THREE.Scene();
  const boxes = (list: number[][], from: number) => {
    const out = new Float32Array(list.length * 4);
    list.forEach((w, i) => {
      let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9];
      for (let k = from; k < w.length; k += 2) {
        a = Math.min(a, w[k]);
        b = Math.min(b, w[k + 1]);
        c = Math.max(c, w[k]);
        d = Math.max(d, w[k + 1]);
      }
      out.set([a, b, c, d], i * 4);
    });
    return out;
  };
  const roadBox = boxes(net.ways, 9),
    footBox = boxes(feet, 4),
    order = net.ways
      .map((_, k) => k)
      .sort((a, b) => net.ways[b][7] - net.ways[a][7] || net.ways[a][6] - net.ways[b][6]),
    arms = new Map<number, { n: number; busy: number; x: number; y: number; like: string; same: boolean }>();
  for (const w of net.ways)
    if (w[6] >= 0)
      for (const [node, k] of [
        [w[0], 9],
        [w[1], w.length - 2],
      ]) {
        const had = arms.get(node) ?? {
          n: 0,
          busy: 0,
          x: w[k],
          y: w[k + 1],
          like: `${w[2] + w[3]} ${w[4]}`,
          same: true,
        };
        had.n += 1;
        had.same &&= had.like === `${w[2] + w[3]} ${w[4]}`;
        had.busy = Math.max(had.busy, wear[w[6]]);
        arms.set(node, had);
      }
  const near = (box: Float32Array, k: number, x: number, y: number) =>
    box[k * 4] < x + span / 2 &&
    box[k * 4 + 2] > x - span / 2 &&
    box[k * 4 + 1] < y + span / 2 &&
    box[k * 4 + 3] > y - span / 2;
  const heap = () => {
    const at: number[] = [],
      say: number[] = [],
      index: number[] = [];
    return {
      at,
      say,
      index,
      made: () =>
        bare()
          .setAttribute("position", new THREE.Float32BufferAttribute(at, 2))
          .setAttribute("say", new THREE.Float32BufferAttribute(say, 4))
          .setIndex(index),
    };
  };
  const ribbon = (
    { at, say, index }: ReturnType<typeof heap>,
    line: number[],
    across: { off: number; u: number; b: number; road?: number }[],
    how: number,
    worn: (s: number) => number = () => 0,
    full: (s: number) => number = () => 1,
  ) => {
    const rows = across.map((c) => beside(line, c.off)),
      many = across.length;
    let s = 0;
    for (let k = 0; k < line.length; k += 2) {
      const o = at.length / 2;
      if (k) s += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
      across.forEach((c, q) => {
        at.push(rows[q][k], rows[q][k + 1]);
        say.push(c.u, c.b + worn(s), (c.road ?? 0) * full(s), how);
        if (k && q) index.push(o + q - 1 - many, o + q - many, o + q - 1, o + q - many, o + q, o + q - 1);
      });
    }
  };
  /** Channel b holds the seconds of a sweep (2 and more) and, below that, how surely this is road: 1 on it, falling to 0 over the last `FADE` metres. All roads are drawn together by their maximum, so only the outer edge fades, not the seams between them. */
  const share = (n: number) => Math.max(0, Math.min(1, n));
  const draw = (x: number, y: number) => {
    const hard = heap(),
      soft = heap();
    const surely = (line: number[], half: number) => {
      const { cut, long } = marked(line, [FADE, -FADE]);
      ribbon(
        soft,
        cut,
        [
          [-half, 0],
          [FADE - half, 1],
          [half - FADE, 1],
          [half, 0],
        ].map(([off, road]) => ({ off, u: 0, b: -8, road })),
        0,
        undefined,
        (s) => share(Math.min(s, long - s) / FADE),
      );
    };
    const road = (k: number, more: number) => {
        const [a, b, f, back, wide, , rank, , , ...line] = net.ways[k],
          n = f + back,
          half = (n * wide) / 2 + more,
          ends = [a, b].map((e) => {
            const o = arms.get(e);
            return !o || o.n < 2 ? 0 : net.trim[e] > 0 && o.n > 2 ? 1 : o.same ? 0 : -1;
          }),
          outer = more === shoulder,
          inside = [a, b].map((e, q) => (ends[q] === 1 ? net.trim[e] - 1 : 0)),
          back2 = outer ? [0, 0] : inside,
          lead = outer ? inside : [0, 0],
          all = longer(
            trimmed(line, back2[0], back2[1]),
            ...([a, b].map((e, q) => (ends[q] !== 1 && (arms.get(e)?.n ?? 0) > 1 ? lap : 0)) as [number, number]),
          ),
          { cut, long } = marked(all, [lead[0], lead[0] + stop, -lead[1], -lead[1] - stop]);
        if (outer) surely(all, half);
        ribbon(
          hard,
          cut,
          [
            { off: -half, u: 4 - more / wide, b: 0 },
            { off: half, u: 4 + n + more / wide, b: 0 },
          ],
          n * 4 + 2 + wear[rank],
          (s) => ends[0] * share(1 - (s - lead[0]) / stop) + ends[1] * share(1 - (long - s - lead[1]) / stop),
        );
      },
      mine = order.filter((k) => net.ways[k][6] >= 0 && near(roadBox, k, x, y));
    for (const k of mine) road(k, shoulder);
    for (const [node, a] of arms)
      if (net.trim[node] && a.n > 2 && Math.abs(a.x - x) < span / 2 + 20 && Math.abs(a.y - y) < span / 2 + 20) {
        const o = hard.at.length / 2,
          r = net.trim[node] + 1,
          one = [0, 1, 0, 2 + a.busy];
        hard.at.push(a.x, a.y);
        hard.say.push(...one);
        for (let k = 0; k < 20; k += 1) {
          hard.at.push(a.x + Math.cos((k * Math.PI) / 10) * r, a.y + Math.sin((k * Math.PI) / 10) * r);
          hard.say.push(...one);
          hard.index.push(o, o + 1 + k, o + 1 + ((k + 1) % 20));
        }
        const m = soft.at.length / 2;
        soft.at.push(a.x, a.y);
        soft.say.push(0, -8, 1, 0);
        for (const [reach, road] of [
          [Math.max(0.1, r - FADE), 1],
          [r, 0],
        ])
          for (let k = 0; k < 20; k += 1) {
            soft.at.push(a.x + Math.cos((k * Math.PI) / 10) * reach, a.y + Math.sin((k * Math.PI) / 10) * reach);
            soft.say.push(0, -8, road, 0);
          }
        for (let k = 0; k < 20; k += 1) {
          const n = (k + 1) % 20;
          soft.index.push(m, m + 1 + k, m + 1 + n, m + 1 + k, m + 21 + k, m + 21 + n, m + 1 + k, m + 21 + n, m + 1 + n);
        }
      }
    for (const k of mine) road(k, gutter);
    feet.forEach((w, k) => {
      const broad = paths[String(w[0]) as keyof typeof paths];
      if (broad && near(footBox, k, x, y))
        ribbon(
          soft,
          w.slice(4),
          [
            [-broad / 2 - EDGE, 0],
            [-broad / 2 + EDGE, 1],
            [broad / 2 - EDGE, 1],
            [broad / 2 + EDGE, 0],
          ].map(([off, b]) => ({ off, u: 0, b: b * (heated(shares[String(w[0]) as keyof typeof shares], k) ? 2 : 1) })),
          0,
        );
    });
    return [hard.made(), soft.made()];
  };
  const base = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.BufferGeometry(), flat(false)),
    tread = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.BufferGeometry(), flat(true)),
    trail = new THREE.Mesh(bare(), flat(true)),
    corner = new THREE.BufferAttribute(new Float32Array(STRIPS * 16), 2).setUsage(THREE.DynamicDrawUsage),
    stamp = new THREE.BufferAttribute(new Float32Array(STRIPS * 32), 4).setUsage(THREE.DynamicDrawUsage);
  trail.geometry
    .setAttribute("position", corner)
    .setAttribute("say", stamp)
    .setIndex(
      Array.from({ length: STRIPS }, (_, k) =>
        [0, 1, 2].flatMap((c) => [0, 1, 4, 1, 5, 4].map((q) => k * 8 + c + q)),
      ).flat(),
    );
  base.frustumCulled = tread.frustumCulled = trail.frustumCulled = false;
  tread.renderOrder = 1;
  trail.renderOrder = 2;
  scene.add(base, tread, trail);
  const strips: Strip[] = [],
    last = new WeakMap<object, { x: number; y: number; nx: number; ny: number }>();
  let fresh = 0,
    drawn = -1e9,
    middle: [number, number] | null = null;
  const stamped = (list: Strip[]) => {
    list.forEach((p, k) => {
      const h = p.wide / 2,
        t = p.when - uRoadsAt.value.w + LATE;
      for (const [end, x, y, nx, ny] of [
        [0, p.x0, p.y0, p.nx0, p.ny0],
        [4, p.x1, p.y1, p.nx1, p.ny1],
      ])
        [-h - EDGE, -h + EDGE, h - EDGE, h + EDGE].forEach((d, q) => {
          const o = k * 8 + end + q;
          corner.setXY(o, x + nx * d, y + ny * d);
          stamp.setXYZW(o, 0, -8, q % 3 ? t : 2, 0);
        });
    });
    trail.geometry.setDrawRange(0, list.length * 18);
    trail.visible = list.length > 0;
    corner.needsUpdate = stamp.needsUpdate = true;
  };
  const render = (whole: boolean) => {
    const was = renderer.getRenderTarget(),
      auto = renderer.autoClear;
    base.visible = tread.visible = whole;
    renderer.autoClear = whole;
    renderer.setRenderTarget(target);
    if (whole) {
      const tone = renderer.getClearColor(new THREE.Color()),
        alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.setClearColor(tone, alpha);
      renderer.autoClear = false;
    }
    renderer.render(scene, eye);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
  };
  return {
    net,
    feet,
    sweep: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => {
      const from = last.get(who),
        nx = -dy,
        ny = dx;
      if (from && Math.hypot(x - from.x, y - from.y) < 1.5) return;
      last.set(who, { x, y, nx, ny });
      if (!from || Math.hypot(x - from.x, y - from.y) > 12) return;
      strips.push({ x0: from.x, y0: from.y, x1: x, y1: y, nx0: from.nx, ny0: from.ny, nx1: nx, ny1: ny, wide, when });
      fresh += 1;
      if (strips.length > STRIPS) strips.shift();
    },
    step: (x: number, y: number, t: number) => {
      if (!middle || Math.max(Math.abs(x - middle[0]), Math.abs(y - middle[1])) > move || t - uRoadsAt.value.w > LATE) {
        middle = [Math.round(x / move) * move, Math.round(y / move) * move];
        uRoadsAt.value.set(...middle, 1 / span, t);
        while (strips.length && t - strips[0].when > greys * 4) strips.shift();
        base.geometry.dispose();
        tread.geometry.dispose();
        [base.geometry, tread.geometry] = draw(...middle);
        stamped(strips);
        render(true);
        uRoads.value = target.texture;
      } else if (fresh && t - drawn > 0.2) {
        stamped(strips.slice(-fresh));
        render(false);
      } else return;
      fresh = 0;
      drawn = t;
    },
  };
};
