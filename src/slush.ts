import * as THREE from "three";
import { beside, drives, trimmed, walks } from "./roads";
import rules from "./winter.json";

const { span, points, move, gutter, wear, greys, paths } = rules.streets, LATE = 1000, STRIPS = 2048;
export const uRoads = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture }, uRoadsAt = { value: new THREE.Vector4(0, 0, 0, 0) };
uRoads.value.needsUpdate = true;
export const slush = `
uniform sampler2D uRoads; uniform vec4 uRoadsAt;
struct Ice { vec3 rgb; float rough; float tread; };
Ice iceOn(vec2 at, vec3 tar, float rim) {
  vec2 q = (at - uRoadsAt.xy) * uRoadsAt.z; float edge = max(abs(q.x), abs(q.y)), here = uRoadsAt.z * (1.0 - smoothstep(0.42, 0.49, edge)) * ${span}.0; vec4 w = textureLod(uRoads, q + 0.5, 0.0) * step(edge, 0.495);
  float net = smoothstep(1.6, 1.95, w.a), busy = net * clamp(w.a - 2.0, 0.0, 1.0), foot = smoothstep(0.2, 0.9, w.a) * (1.0 - smoothstep(1.05, 1.3, w.a)), laned = net * smoothstep(0.25, 0.5, w.r), u = w.r - 1.0, soft = min(fwidth(w.r), 1.0);
  float fine = noise2(at * 7.0) * 0.6 + noise2(at * 19.0) * 0.4, mid = noise2(at * 1.7), slow = noise2(at * 0.13), streak = noise2(vec2(u * 11.0, w.g * 0.45)) * 0.6 + noise2(vec2(u * 27.0, w.g * 0.9 + 7.0)) * 0.4; streak = mix(mid, streak, laned * (1.0 - smoothstep(0.02, 0.12, soft)));
  float off = abs(abs(fract(u) - 0.5) - 0.275 + (slow - 0.5) * 0.05), track = 1.0 - smoothstep(0.05, 0.17 + soft * 0.7, off + (streak - 0.5) * 0.09); track = mix(track, 0.42, smoothstep(0.25, 0.9, soft)) * laned;
  track = max(track, (1.0 - net) * (1.0 - foot) * (1.0 - smoothstep(0.12, 0.42, abs(rim - 1.35 + (slow - 0.5) * 0.3))) * 0.7);
  float film = mix(1.0, 0.66 + 0.4 * streak, busy) * (1.0 - track * mix(0.62, 0.96, busy)); film = mix(film, 0.22 + 0.3 * mid * fine, net * (1.0 - laned) * busy); film = mix(film, 0.14 + 0.3 * mid * fine, foot * here); film = mix(mix(0.62, 0.5, busy), film, min(here, 1.0));
  vec3 wet = tar * 0.42, dust = mix(vec3(0.70, 0.74, 0.80), vec3(0.40, 0.41, 0.43), busy) * (0.86 + 0.24 * fine); vec3 rgb = mix(wet, dust, clamp(film, 0.0, 1.0)); float rough = mix(0.30, 0.86, clamp(film * 1.3, 0.0, 1.0));
  float pile = (1.0 - smoothstep(0.35, 1.9, rim + (mid - 0.5) * 1.1)) * mix(0.45, 1.0, busy) * (1.0 - foot * 0.8); vec3 mush = mix(mix(vec3(0.17, 0.15, 0.13), vec3(0.46, 0.44, 0.41), smoothstep(0.25, 0.75, fine * 0.6 + mid * 0.4)), vec3(0.72, 0.76, 0.82), 1.0 - max(busy, 0.15)); rgb = mix(rgb, mush, pile * 0.92); rough = mix(rough, 0.7, pile);
  float fresh = exp(-max(0.0, uT - uRoadsAt.w - w.b + ${LATE}.0) / ${greys}.0) * step(1.0, w.b); fresh *= 0.94 + 0.12 * (mid - 0.5); vec3 clean = tar * (0.30 + 0.07 * fine) + vec3(0.30) * step(0.93, hash2(floor(at * 26.0))) * (1.0 - smoothstep(0.004, 0.02, fwidth(at.x) + fwidth(at.y))); rgb = mix(rgb, clean, fresh); rough = mix(rough, 0.24, fresh);
  return Ice(rgb, rough, foot * min(here, 1.0));
}`;
interface Strip { x0: number; y0: number; x1: number; y1: number; nx0: number; ny0: number; nx1: number; ny1: number; wide: number; when: number }
const flat = (blend: boolean) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: blend ? THREE.CustomBlending : THREE.NoBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { at: uRoadsAt }, vertexShader: "attribute vec4 say; varying vec4 v; uniform vec4 at; void main() { v = say; gl_Position = vec4((position.xy - at.xy) * at.z * 2.0, 0.0, 1.0); }", fragmentShader: "varying vec4 v; void main() { gl_FragColor = v; }" });
export const streets = async (renderer: THREE.WebGLRenderer) => {
  const [net, feet] = await Promise.all([drives(), walks()]), target = new THREE.WebGLRenderTarget(points, points, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }), eye = new THREE.Camera(), scene = new THREE.Scene();
  const boxes = (list: number[][], from: number) => { const out = new Float32Array(list.length * 4); list.forEach((w, i) => { let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9]; for (let k = from; k < w.length; k += 2) { a = Math.min(a, w[k]); b = Math.min(b, w[k + 1]); c = Math.max(c, w[k]); d = Math.max(d, w[k + 1]); } out.set([a, b, c, d], i * 4); }); return out; };
  const roadBox = boxes(net.ways, 9), footBox = boxes(feet, 4), order = net.ways.map((_, k) => k).sort((a, b) => net.ways[b][7] - net.ways[a][7] || net.ways[a][6] - net.ways[b][6]), arms = new Map<number, { n: number; busy: number; x: number; y: number }>();
  for (const w of net.ways) if (w[6] >= 0) for (const [node, k] of [[w[0], 9], [w[1], w.length - 2]]) { const had = arms.get(node) ?? { n: 0, busy: 0, x: w[k], y: w[k + 1] }; had.n += 1; had.busy = Math.max(had.busy, wear[w[6]]); arms.set(node, had); }
  const near = (box: Float32Array, k: number, x: number, y: number) => box[k * 4] < x + span / 2 && box[k * 4 + 2] > x - span / 2 && box[k * 4 + 1] < y + span / 2 && box[k * 4 + 3] > y - span / 2;
  const draw = (x: number, y: number) => {
    const at: number[] = [], say: number[] = [], index: number[] = [];
    const ribbon = (line: number[], half: number, left: number, right: number, how: number) => { const a = beside(line, -half), b = beside(line, half), o = at.length / 2; let s = 0; for (let k = 0; k < line.length; k += 2) { if (k) s += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]); at.push(a[k], a[k + 1], b[k], b[k + 1]); say.push(left, s, 0, how, right, s, 0, how); if (k) { const q = o + k; index.push(q - 2, q - 1, q, q - 1, q + 1, q); } } };
    for (const [node, a] of arms) if (net.trim[node] && a.n > 2 && Math.abs(a.x - x) < span / 2 + 20 && Math.abs(a.y - y) < span / 2 + 20) { const o = at.length / 2, r = net.trim[node] + 1; at.push(a.x, a.y); say.push(0, 0, 0, 2 + a.busy); for (let k = 0; k < 20; k += 1) { at.push(a.x + Math.cos(k * Math.PI / 10) * r, a.y + Math.sin(k * Math.PI / 10) * r); say.push(0, 0, 0, 2 + a.busy); index.push(o, o + 1 + k, o + 1 + (k + 1) % 20); } }
    for (const k of order) { const w = net.ways[k], [a, b, f, back, wide, , rank] = w; if (rank < 0 || !near(roadBox, k, x, y)) continue; const total = (f + back) * wide, half = total / 2 + gutter; ribbon(trimmed(w.slice(9), Math.max(0, net.trim[a] - 1), Math.max(0, net.trim[b] - 1)), half, 1 - gutter / wide, 1 + f + back + gutter / wide, 2 + wear[rank]); }
    feet.forEach((w, k) => { const broad = paths[String(w[0]) as keyof typeof paths]; if (broad && near(footBox, k, x, y)) ribbon(w.slice(4), broad / 2, 0, 0, 1); });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 2)).setAttribute("say", new THREE.Float32BufferAttribute(say, 4)).setIndex(index);
    return g;
  };
  const base = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.BufferGeometry(), flat(false)), trail = new THREE.Mesh(new THREE.BufferGeometry(), flat(true)), corner = new THREE.BufferAttribute(new Float32Array(STRIPS * 8), 2).setUsage(THREE.DynamicDrawUsage), stamp = new THREE.BufferAttribute(new Float32Array(STRIPS * 16), 4).setUsage(THREE.DynamicDrawUsage);
  trail.geometry.setAttribute("position", corner).setAttribute("say", stamp).setIndex(Array.from({ length: STRIPS }, (_, k) => [0, 1, 2, 1, 3, 2].map((q) => k * 4 + q)).flat());
  base.frustumCulled = trail.frustumCulled = false;
  trail.renderOrder = 1;
  scene.add(base, trail);
  const strips: Strip[] = [], last = new WeakMap<object, { x: number; y: number; nx: number; ny: number }>();
  let fresh = 0, drawn = -1e9, middle: [number, number] | null = null;
  const stamped = (list: Strip[]) => { list.forEach((s, k) => { const h = s.wide / 2, t = s.when - uRoadsAt.value.w + LATE; [[s.x0, s.y0, s.nx0, s.ny0, -h], [s.x0, s.y0, s.nx0, s.ny0, h], [s.x1, s.y1, s.nx1, s.ny1, -h], [s.x1, s.y1, s.nx1, s.ny1, h]].forEach(([x, y, nx, ny, d], q) => { corner.setXY(k * 4 + q, x + nx * d, y + ny * d); stamp.setXYZW(k * 4 + q, 0, 0, t, 0); }); }); trail.geometry.setDrawRange(0, list.length * 6); trail.visible = list.length > 0; corner.needsUpdate = stamp.needsUpdate = true; };
  const render = (whole: boolean) => { const was = renderer.getRenderTarget(), auto = renderer.autoClear; base.visible = whole; renderer.autoClear = whole; renderer.setRenderTarget(target); if (whole) { const tone = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(tone, alpha); renderer.autoClear = false; } renderer.render(scene, eye); renderer.setRenderTarget(was); renderer.autoClear = auto; };
  return {
    net, feet,
    sweep: (who: object, x: number, y: number, dx: number, dy: number, wide: number, when: number) => {
      const from = last.get(who), nx = -dy, ny = dx;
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
        base.geometry = draw(...middle);
        stamped(strips);
        render(true);
        uRoads.value = target.texture;
      } else if (fresh && t - drawn > 0.2) { stamped(strips.slice(-fresh)); render(false); } else return;
      fresh = 0;
      drawn = t;
    },
  };
};
