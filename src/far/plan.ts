import * as THREE from "three";
import { GROUND, SIDE, type Square, UNIT } from "./squares";

/** Half the width of each map window in metres, and how far he may walk before it is drawn anew. */
export const HALVES = [1024, 4096, 16384];
const SIZE = 2048, COARSE = 1024, STRIDES = [128, 512, 2048], RESTS = [0.1, 0.6, 2.5], WORDS = 2;
const plain = (vertexShader: string, fragmentShader: string, most: boolean): THREE.RawShaderMaterial => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: `precision highp float; uniform mat4 modelMatrix; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; uniform float range;\n${vertexShader}`, fragmentShader: `precision highp float; uniform float range; out vec4 paint;\n${fragmentShader}`, uniforms: { range: { value: 1 } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  ...(most ? { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : { blending: THREE.NoBlending }),
});
/** The one height map of the region, 16 m a step, as metres above LEVEL: a half float is finest near zero. */
export const REGION = { x: -26624, y: -24576, w: 53248, h: 45056 }, LEVEL = 80;
const channel = `vec4 on(float k) { return vec4(k < 0.5, k > 0.5 && k < 1.5, k > 1.5 && k < 2.5, k > 2.5); }`;
const stroke = plain(`
in vec2 position; in vec4 line; in vec2 kind; out vec2 at; flat out vec4 ends; flat out vec2 what;
void main() {
  vec2 a = (modelMatrix * vec4(line.xy, 0.0, 1.0)).xy, b = (modelMatrix * vec4(line.zw, 0.0, 1.0)).xy, v = b - a; float l = length(v), r = kind.x / 40.0 + range; v = l > 0.001 ? v / l : vec2(1.0, 0.0);
  at = mix(a, b, step(0.0, position.x)) + v * position.x * r + vec2(-v.y, v.x) * position.y * r; ends = vec4(a, b); what = vec2(kind.x / 40.0, kind.y); gl_Position = projectionMatrix * viewMatrix * vec4(at, 0.0, 1.0);
}`, `
in vec2 at; flat in vec4 ends; flat in vec2 what; ${channel}
void main() { vec2 v = ends.zw - ends.xy, p = at - ends.xy; float t = clamp(dot(p, v) / max(dot(v, v), 0.0001), 0.0, 1.0); paint = on(what.y) * clamp(0.5 + (what.x - length(p - v * t)) / (2.0 * range), 0.0, 1.0); }`, true);
const full = plain("in vec4 spot; flat out float what; void main() { what = spot.z; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(spot.xy, 0.0, 1.0); }", `flat in float what; ${channel} void main() { paint = on(what); }`, true);
const cover = plain("in vec2 spot; in vec4 tone; flat out vec4 what; void main() { what = tone; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(spot, 0.0, 1.0); }", "flat in vec4 what; void main() { paint = what; }", false);
const dot = plain("in vec2 position; in vec4 tree; flat out float high; void main() { high = 0.50 + tree.z * 0.0012; vec2 at = (modelMatrix * vec4(tree.xy, 0.0, 1.0)).xy + position * max(3.0, range * 0.26); gl_Position = projectionMatrix * viewMatrix * vec4(at, 0.0, 1.0); }", "flat in float high; void main() { paint = vec4(high, 0.0, 0.0, 0.0); }", true);
const ground = plain("in vec2 position; out vec2 at; uniform vec4 place; void main() { at = position * 0.5 + 0.5; gl_Position = vec4(place.xy + place.zw * at, 0.0, 1.0); }", "precision highp sampler2D; in vec2 at; uniform sampler2D from; uniform vec4 part; void main() { paint = vec4(texture(from, part.xy + part.zw * at).r - 80.0, 0.0, 0.0, 1.0); }", false);
Object.assign(ground.uniforms, { from: { value: null }, place: { value: new THREE.Vector4() }, part: { value: new THREE.Vector4(0, 0, 1, 1) } });
/** Trees seen by the lidar, one cell of 8 m each, where the page has no finer picture of them. */
const wood = (crowns: Uint8Array): THREE.RawShaderMaterial => {
  const n = Math.sqrt(crowns.length), map = new THREE.DataTexture(crowns, n, n, THREE.RedFormat), m = plain("in vec2 position; out vec2 at; void main() { at = position * 0.5 + 0.5; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4((at * 4096.0 + 2048.0) * 8.0, 0.0, 1.0); }", "precision highp sampler2D; in vec2 at; uniform sampler2D from; void main() { float h = texture(from, at).r * 25.5; paint = vec4(h > 1.2 ? 0.5 + h * 0.012 : 0.0, 0.0, 0.0, 0.0); }", true);
  Object.assign(map, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true });
  m.uniforms.from = { value: map };
  return m;
};
const quad = new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], WORDS), corners = [0, 1, 2, 0, 2, 3];
const shape = (parts: [name: string, data: Uint16Array | Uint8Array, stride: number, views: [name: string, size: number, at: number][], unit: boolean][], many: boolean): THREE.InstancedBufferGeometry | THREE.BufferGeometry => {
  const g = many ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  if (many) { g.setAttribute("position", quad); g.setIndex(corners); }
  for (const [, data, stride, views, unit] of parts) {
    const all = many ? new THREE.InstancedInterleavedBuffer(data, stride) : new THREE.InterleavedBuffer(data, stride);
    for (const [name, size, at] of views) g.setAttribute(name, new THREE.InterleavedBufferAttribute(all, size, at, unit));
  }
  if (!many) g.setDrawRange(0, parts[0][1].length / parts[0][2]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
};
interface Drawn { square: Square; marks: THREE.Mesh; hard: THREE.Mesh; land: THREE.Mesh; trees: THREE.Mesh; wood: THREE.Mesh | null }
/** The chip draws streets, paths, water and land around him into three maps of growing width. Streets and water are kept as the distance to their edge, so that an edge stays sharp under his feet. */
export const plan = (renderer: THREE.WebGLRenderer, wide: { half: number; map: THREE.Texture }) => {
  const target = (size: number): THREE.WebGLArrayRenderTarget => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, HALVES.length, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
    renderer.initRenderTarget(t);
    return t;
  };
  const edges = target(SIZE), land = target(COARSE), eye = new THREE.OrthographicCamera(), hardly = new THREE.Scene(), softly = new THREE.Scene(), drawn = new Map<Square, Drawn>(), clear = new THREE.Color();
  const high = new THREE.WebGLRenderTarget(REGION.w / 16, REGION.h / 16, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", quad).setIndex(corners), ground), flat = new THREE.Scene().add(sheet);
  sheet.frustumCulled = false;
  sheet.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  /** Pastes heights into the map; what has not come yet keeps the coarse heights. */
  const paste = (from: THREE.Texture, x: number, y: number, w: number, h: number): void => {
    const was = renderer.getRenderTarget(), auto = renderer.autoClear;
    ground.uniforms.from.value = from;
    ground.uniforms.place.value.set((2 * (x - REGION.x)) / REGION.w - 1, (2 * (y - REGION.y)) / REGION.h - 1, (2 * w) / REGION.w, (2 * h) / REGION.h);
    renderer.autoClear = false;
    renderer.setRenderTarget(high);
    renderer.render(flat, eye);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
  };
  ground.uniforms.part.value.set(REGION.x / (2 * wide.half) + 0.5, REGION.y / (2 * wide.half) + 0.5, REGION.w / (2 * wide.half), REGION.h / (2 * wide.half));
  paste(wide.map, REGION.x, REGION.y, REGION.w, REGION.h);
  ground.uniforms.part.value.set(0, 0, 1, 1);
  const middles = HALVES.map(() => new THREE.Vector2(1e9, 1e9)), stale = HALVES.map(() => true), uniforms = { high: { value: high.texture }, plans: { value: edges.texture }, lands: { value: land.texture }, uWin: { value: HALVES.map((h) => new THREE.Vector3(1e9, 1e9, h)) } };
  hardly.matrixWorldAutoUpdate = softly.matrixWorldAutoUpdate = false;
  const put = (scene: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, { x, y }: Square, order: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, 0);
    mesh.scale.setScalar(1 / UNIT);
    mesh.updateMatrixWorld(true);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const touch = (s: Square): void => { HALVES.forEach((h, k) => { if (Math.abs(s.x + SIDE - middles[k].x) < h + SIDE && Math.abs(s.y + SIDE - middles[k].y) < h + SIDE) stale[k] = true; }); };
  const add = (s: Square): void => {
    drawn.set(s, {
      square: s,
      marks: put(hardly, shape([["line", s.lines, 6, [["line", 4, 0], ["kind", 2, 4]], false]], true), stroke, s, 1), hard: put(hardly, shape([["spot", s.hard, 4, [["spot", 4, 0]], false]], false), full, s, 2),
      land: put(softly, shape([["spot", s.land, 2, [["spot", 2, 0]], false], ["tone", s.tones, 4, [["tone", 4, 0]], true]], false), cover, s, 1), trees: put(softly, shape([["tree", s.trees, 4, [["tree", 4, 0]], false]], true), dot, s, 2),
      wood: s.crowns.length ? put(softly, sheet.geometry, wood(s.crowns), s, 3) : null,
    });
    const tile = new THREE.DataTexture(s.high, GROUND, GROUND, THREE.RedFormat, THREE.FloatType);
    tile.needsUpdate = true;
    paste(tile, s.x + SIDE / 2, s.y + SIDE / 2, SIDE, SIDE);
    tile.dispose();
    touch(s);
  };
  const drop = (s: Square): void => {
    const d = drawn.get(s);
    if (!d) return;
    for (const m of [d.marks, d.hard, d.land, d.trees]) { m.removeFromParent(); m.geometry.dispose(); }
    if (d.wood) { d.wood.removeFromParent(); const m = d.wood.material as THREE.RawShaderMaterial; m.uniforms.from.value.dispose(); m.dispose(); }
    drawn.delete(s);
  };
  const draw = (k: number): void => {
    const { x, y } = middles[k], h = HALVES[k], was = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(), range = (4 * 2 * h) / SIZE;
    renderer.getClearColor(clear);
    Object.assign(eye, { left: x - h, right: x + h, bottom: y - h, top: y + h, near: -1, far: 1 });
    eye.updateProjectionMatrix();
    for (const { square: s, marks, hard, land: soil, trees, wood: crowns } of drawn.values()) {
      const near = Math.abs(s.x + SIDE - x) < h + SIDE / 2 + 64 && Math.abs(s.y + SIDE - y) < h + SIDE / 2 + 64;
      (marks.geometry as THREE.InstancedBufferGeometry).instanceCount = [s.lines.length / 6, s.streets, s.major][k];
      marks.visible = near && [s.lines.length, s.streets, s.major][k] > 0;
      hard.visible = near && s.hard.length > 0;
      soil.visible = near && s.land.length > 0;
      (trees.geometry as THREE.InstancedBufferGeometry).instanceCount = s.trees.length / 4;
      if (crowns) crowns.visible = near;
      trees.visible = near && k < 2 && s.trees.length > 0;
    }
    for (const m of [stroke, full, cover, dot]) m.uniforms.range.value = range;
    renderer.autoClear = true;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(edges, k);
    renderer.render(hardly, eye);
    renderer.setRenderTarget(land, k);
    renderer.render(softly, eye);
    renderer.setRenderTarget(was);
    renderer.setClearColor(clear, alpha);
    renderer.autoClear = auto;
    uniforms.uWin.value[k].set(x, y, h);
  };
  const last = HALVES.map(() => -1e9);
  /** At most one map is drawn in a frame, the finest first; while squares keep coming, the wide ones wait and take several at once. */
  const step = (x: number, y: number, now: number): void => {
    middles.forEach((m, k) => { const s = STRIDES[k], a = Math.round(x / s) * s, b = Math.round(y / s) * s; if (Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) > s) { m.set(a, b); stale[k] = true; last[k] = -1e9; } });
    const k = stale.findIndex((old, n) => old && now - last[n] > RESTS[n]);
    if (k < 0) return;
    last[k] = now;
    stale[k] = false;
    draw(k);
  };
  return { uniforms, add, drop, step, settled: () => !stale[0] };
};
