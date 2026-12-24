import * as THREE from "three";
import { draw, type Sign, styleOf } from "../signs";
import { on, type Plan, type Plate, type Point, type Room, type Segment } from "./plan";

type Spot = [x: number, y: number, z: number];
type Tint = [r: number, g: number, b: number];
const HEAD = 2.85, SKY = 2.6;
const FLOORS: Record<string, Tint> = { clothes: [0.62, 0.5, 0.38], food: [0.34, 0.31, 0.29], market: [0.72, 0.71, 0.68], beauty: [0.86, 0.83, 0.8], health: [0.78, 0.79, 0.78], tech: [0.8, 0.8, 0.79], home: [0.55, 0.42, 0.3], sport: [0.42, 0.43, 0.45], big: [0.8, 0.76, 0.7] };
const WALLS: Tint[] = [[0.93, 0.91, 0.87], [0.86, 0.82, 0.76], [0.78, 0.8, 0.79], [0.9, 0.86, 0.84], [0.72, 0.68, 0.62], [0.88, 0.89, 0.88]];
const DARK: Tint = [0.035, 0.036, 0.038];

class Shell {
  at: number[] = []; uv: number[] = []; ink: number[] = []; index: number[] = [];
  quad(p: [Spot, Spot, Spot, Spot], uv: [number, number][], tint: Tint, shade = [1, 1, 1, 1]) {
    const o = this.at.length / 3;
    p.forEach(([x, y, z], k) => { this.at.push(x, z, -y); this.uv.push(...uv[k]); this.ink.push(tint[0] * shade[k], tint[1] * shade[k], tint[2] * shade[k]); });
    this.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  wall([ax, ay, bx, by]: Segment, z0: number, z1: number, tint: Tint, soft = true) {
    const l = Math.hypot(bx - ax, by - ay), rows = soft && z1 - z0 > 1.6 ? [z0, z0 + 0.5, z1 - 0.6, z1] : [z0, z1], dim = soft ? (z1 - z0 > 1.6 ? [0.62, 0.95, 1, 0.8] : [0.9, 0.9]) : [1, 1];
    for (let k = 1; k < rows.length; k += 1) this.quad([[ax, ay, rows[k - 1]], [bx, by, rows[k - 1]], [bx, by, rows[k]], [ax, ay, rows[k]]], [[0, rows[k - 1]], [l, rows[k - 1]], [l, rows[k]], [0, rows[k]]], tint, [dim[k - 1], dim[k - 1], dim[k], dim[k]]);
  }
  plate(p: Plate, z: number, up: boolean, tint: Tint) {
    const v = (r: Point[]) => r.map(([x, y]) => new THREE.Vector2(x, y)), outer = v(p.outer), holes = p.holes.map(v), o = this.at.length / 3;
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
    for (const q of [outer, ...holes].flat()) { this.at.push(q.x, z, -q.y); this.uv.push(q.x, q.y); this.ink.push(...tint); }
    for (const [a, b, c] of faces) this.index.push(...(up ? [o + a, o + b, o + c] : [o + a, o + c, o + b]));
  }
  box([ax, ay, bx, by]: Segment, z0: number, z1: number, thick: number, tint: Tint, from = 0, to = 1, lift = 0) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = (dy / l) * thick / 2, ny = (-dx / l) * thick / 2, a: Point = [ax + dx * from, ay + dy * from], b: Point = [ax + dx * to, ay + dy * to], none: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
    const c = (p: Point, s: number, z: number, more = 0): Spot => [p[0] + nx * s, p[1] + ny * s, z + more];
    this.quad([c(a, 1, z0), c(b, 1, z0, lift), c(b, 1, z1, lift), c(a, 1, z1)], none, tint);
    this.quad([c(b, -1, z0, lift), c(a, -1, z0), c(a, -1, z1), c(b, -1, z1, lift)], none, tint);
    this.quad([c(a, 1, z1), c(b, 1, z1, lift), c(b, -1, z1, lift), c(a, -1, z1)], none, tint);
    this.quad([c(a, -1, z0), c(b, -1, z0, lift), c(b, 1, z0, lift), c(a, 1, z0)], none, tint);
    this.quad([c(a, -1, z0), c(a, 1, z0), c(a, 1, z1), c(a, -1, z1)], none, tint);
    this.quad([c(b, 1, z0, lift), c(b, -1, z0, lift), c(b, -1, z1, lift), c(b, 1, z1, lift)], none, tint);
  }
  mesh(material: THREE.Material, order = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.ink, 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.renderOrder = order;
    return m;
  }
}

const paint = (size: number, metres: number, how: (g: CanvasRenderingContext2D) => void, colour = true) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  how(c.getContext("2d") as CanvasRenderingContext2D);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const fill = (g: CanvasRenderingContext2D, c: string, x = 0, y = 0, w = 9999, h = 9999) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const lots = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const materials = (plan: Plan) => {
  const chance = lots(77), { look } = plan;
  const tile = paint(512, look.floorTile * 4, (g) => {
    fill(g, look.floor);
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) { const v = 232 + chance() * 23; fill(g, `rgba(${v - 6},${v - 12},${v - 20},0.35)`, i * 128, j * 128, 128, 128); }
    for (let k = 0; k < 2600; k += 1) { const v = chance() * 90 + 120; fill(g, `rgba(${v},${v - 8},${v - 16},0.22)`, chance() * 512, chance() * 512, 1 + chance() * 2, 1 + chance() * 2); }
    for (let k = 0; k < 4; k += 1) { fill(g, "rgba(120,110,100,0.55)", k * 128, 0, 1.5, 512); fill(g, "rgba(120,110,100,0.55)", 0, k * 128, 512, 1.5); }
  });
  const wood = paint(512, 1.6, (g) => {
    fill(g, "#fff");
    for (let j = 0; j < 8; j += 1) { const cut = chance() * 512; for (const [x, w] of [[0, cut], [cut, 512 - cut]]) { const v = 205 + chance() * 50; fill(g, `rgb(${v},${v},${v})`, x, j * 64, w, 64); for (let k = 0; k < 26; k += 1) fill(g, `rgba(90,70,50,${0.04 + chance() * 0.07})`, x, j * 64 + chance() * 64, w, 1); fill(g, "rgba(40,30,20,0.5)", x, j * 64, 1.5, 64); } fill(g, "rgba(40,30,20,0.5)", 0, j * 64, 512, 1.5); }
  });
  const lamps = (n: number, w: number) => paint(256, 3, (g) => { fill(g, "#000"); for (let k = 0; k < n; k += 1) fill(g, "#fff", 128 - w / 2 + (k - (n - 1) / 2) * 34, 128 - w / 2, w, w); });
  const grid = paint(256, 1.5, (g) => { const s = g.createLinearGradient(0, 0, 256, 256); s.addColorStop(0, "#cfe2f2"); s.addColorStop(1, "#f3f8fc"); g.fillStyle = s; g.fillRect(0, 0, 256, 256); fill(g, "#4a4f52", 0, 0, 12, 256); fill(g, "#4a4f52", 0, 0, 256, 12); });
  const steps = paint(256, 1, (g) => { fill(g, "#50555a"); for (let k = 0; k < 24; k += 1) fill(g, "#3a3e42", k * 10.7, 0, 4, 256); for (let k = 0; k < 2; k += 1) { fill(g, "#15171a", 0, k * 128, 256, 16); fill(g, "#c9a53a", 0, k * 128 + 16, 256, 4); } });
  const M = THREE.MeshStandardMaterial, both = THREE.DoubleSide;
  return {
    tile: new M({ map: tile, vertexColors: true, roughness: 0.3, envMapIntensity: 0.9 }),
    wood: new M({ map: wood, vertexColors: true, roughness: 0.5 }),
    ceiling: new M({ color: look.ceiling, vertexColors: true, roughness: 0.95, emissive: 0xfff4e2, emissiveMap: lamps(2, 22), emissiveIntensity: 3 }),
    shop: new M({ vertexColors: true, roughness: 0.95, emissive: 0xffedd4, emissiveMap: lamps(1, 34), emissiveIntensity: 4 }),
    wall: new M({ vertexColors: true, roughness: 0.9, side: both }),
    frame: new M({ vertexColors: true, roughness: 0.45, metalness: 0.4 }),
    glass: new M({ color: 0xdfeaea, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0, side: both, depthWrite: false, envMapIntensity: 1.6 }),
    sky: new THREE.MeshBasicMaterial({ map: grid, side: both }),
    steps: new M({ map: steps, vertexColors: true, roughness: 0.5, metalness: 0.5 }),
    moving: steps,
  };
};

const outward = (r: Room, [ax, ay, bx, by]: Segment): Point => {
  const l = Math.hypot(bx - ax, by - ay) || 1, n: Point = [(by - ay) / l, -(bx - ax) / l], mx = (ax + bx) / 2, my = (ay + by) / 2;
  return on(r.floor, mx + n[0] * 0.25, my + n[1] * 0.25) ? [-n[0], -n[1]] : n;
};
const letters = (signs: { seg: Segment; out: Point; at: Point; low: number; high: number; room: number; name: string; kind: string; pale?: boolean }[]) => {
  const { t, ends, tall } = draw(signs.map((s): Sign => [...s.seg, 0, 0, s.name, s.kind])), shell = new Shell();
  signs.forEach((s, k) => {
    const st = styleOf(s.kind, s.name), size = Math.min(0.55, ((s.room - 0.3) / ends[k]) * 64), wide = (ends[k] / 64) * size, rx = -s.out[1], ry = s.out[0], mid = (s.low + s.high) / 2, u0 = (k % 4) / 4, u1 = u0 + ends[k] / 2048, v0 = (Math.floor(k / 4) * 64) / tall, v1 = v0 + 64 / tall, bright = s.pale ? DARK : Math.max(...st.ink) > 0.45 ? st.ink : ([0.95, 0.93, 0.88] as Tint);
    const p = (side: number, z: number): Spot => [s.at[0] + rx * wide * side / 2 + s.out[0] * 0.09, s.at[1] + ry * wide * side / 2 + s.out[1] * 0.09, z];
    shell.quad([p(-1, mid - size / 2), p(1, mid - size / 2), p(1, mid + size / 2), p(-1, mid + size / 2)], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], bright as Tint);
  });
  const ink = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  ink.onBeforeCompile = (shader) => { shader.uniforms.names = { value: t }; shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(names, vUv).r;").replace("void main() {", "uniform sampler2D names; varying vec2 vUv;\nvoid main() {"); shader.vertexShader = shader.vertexShader.replace("void main() {", "varying vec2 vUv;\nvoid main() { vUv = uv;"); };
  return shell.mesh(ink, 4);
};

export const build = (plan: Plan) => {
  const m = materials(plan), group = new THREE.Group(), tile = new Shell(), wood = new Shell(), ceiling = new Shell(), shop = new Shell(), wall = new Shell(), frame = new Shell(), glass = new Shell(), sky = new Shell(), steps = new Shell(), white: Tint = [1, 1, 1], signs: Parameters<typeof letters>[0] = [], top = Math.max(...plan.stories.map((s) => s.level)), soft: Tint = [0.94, 0.93, 0.9];
  for (const s of plan.stories) {
    for (const p of s.plates) tile.plate(p, s.floor, true, white);
    for (const p of s.over) ceiling.plate(p, s.ceiling, false, white);
    const below = plan.stories.find((o) => o.level === s.level - 1);
    for (const h of s.holes) for (const r of [h.outer, ...h.holes]) r.forEach((a, k) => {
      const b = r[(k + 1) % r.length];
      if (below) wall.wall([...a, ...b], below.ceiling, s.floor, soft, false);
      if (s.level === top) wall.wall([...a, ...b], s.ceiling, s.ceiling + SKY, soft, false);
    });
    if (s.level === top) for (const h of s.holes) sky.plate({ outer: h.outer, holes: [] }, s.ceiling + SKY, false, white);
    for (const w of s.walls) wall.wall(w, s.floor, s.ceiling, soft);
    for (const w of s.rails) { glass.wall(w, s.floor + 0.05, s.floor + 1.05, white, false); frame.box(w, s.floor + 1.05, s.floor + 1.1, 0.06, DARK); }
    s.rooms.forEach((r, k) => {
      const tint = WALLS[(k * 7 + r.name.length) % WALLS.length], floor = FLOORS[r.group] ?? [0.75, 0.73, 0.7], board = r.name && !r.shut ? (styleOf(r.kind, r.name).board as Tint) : soft, fits = Math.max(...board) < 0.75;
      if (!r.shut) {
        for (const p of r.floor) { wood.plate(p, s.floor + 0.006, true, floor); shop.plate(p, s.ceiling - 0.35, false, soft); }
        for (const w of r.solid) wall.wall(w, s.floor, s.ceiling, tint);
        const stall = r.group === "food" && r.area < 130;
        for (const w of stall ? [] : r.glass) {
          glass.wall(w, s.floor + 0.1, s.floor + HEAD, white, false);
          frame.box(w, s.floor, s.floor + 0.1, 0.09, DARK);
          const l = Math.hypot(w[2] - w[0], w[3] - w[1]), n = Math.max(1, Math.round(l / 2.2));
          for (let q = 0; q <= n; q += 1) { const u = q / n, e = 0.025 / Math.max(l, 0.1); frame.box(w, s.floor + 0.1, s.floor + HEAD, 0.09, DARK, Math.max(0, u - e), Math.min(1, u + e)); }
        }
      }
      for (const w of r.front) {
        if (r.shut) { wall.wall(w, s.floor, s.ceiling, soft); continue; }
        frame.box(w, s.floor + HEAD - 0.06, s.floor + HEAD, 0.12, DARK);
        frame.box(w, s.floor + HEAD, s.ceiling, 0.14, fits ? board : soft);
      }
      if (r.shut && r.door) { const d = r.door, l = Math.hypot(d[2] - d[0], d[3] - d[1]), half = Math.min(0.5, 0.55 / l); frame.box(d, s.floor, s.floor + 2.15, 0.12, [0.35, 0.34, 0.32], 0.5 - half, 0.5 + half); }
      if (!r.name && r.group !== "toilets") return;
      const d = r.door, mid: Point | null = d && [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2], far = (w: Segment) => { if (!mid) return 0; const x = w[2] - w[0], y = w[3] - w[1], u = Math.max(0, Math.min(1, ((mid[0] - w[0]) * x + (mid[1] - w[1]) * y) / (x * x + y * y || 1))); return Math.hypot(w[0] + x * u - mid[0], w[1] + y * u - mid[1]); };
      const seg = [...r.front].filter((w) => Math.hypot(w[2] - w[0], w[3] - w[1]) > 1).sort((a, b) => far(a) - far(b) || Math.hypot(b[2] - b[0], b[3] - b[1]) - Math.hypot(a[2] - a[0], a[3] - a[1]))[0];
      if (!seg) return;
      const l = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
      signs.push({ seg, out: outward(r, seg), at: [(seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2], low: s.floor + HEAD, high: s.ceiling, room: l, name: r.name || "Washrooms", kind: r.kind, pale: r.shut || !fits });
    });
  }
  for (const r of plan.ramps) {
    const a = plan.stories.find((s) => s.level === r.levels[0])?.floor ?? 0, b = plan.stories.find((s) => s.level === r.levels[1])?.floor ?? 0, dx = r.high[0] - r.low[0], dy = r.high[1] - r.low[1], long = Math.hypot(dx, dy), nx = dy / long, ny = -dx / long, run = Math.hypot(long, b - a);
    for (const [from, to, way] of [[-0.92, -0.12, -1], [0.12, 0.92, 1]]) {
      const p = (u: number, side: number, z: number): Spot => [r.low[0] + dx * u + nx * side, r.low[1] + dy * u + ny * side, z];
      steps.quad([p(0, from, a + 0.012), p(0, to, a + 0.012), p(1, to, b + 0.012), p(1, from, b + 0.012)], [[0, 0], [0.8, 0], [0.8, run * way], [0, run * way]], white);
      steps.quad([p(1, from, b - 0.7), p(1, to, b - 0.7), p(0, to, a - 0.7), p(0, from, a - 0.7)], [[0, 0], [0, 0], [0, 0], [0, 0]], [0.8, 0.8, 0.8]);
    }
    for (const side of [-1.02, 0, 1.02]) {
      const line: Segment = [r.low[0] + nx * side, r.low[1] + ny * side, r.high[0] + nx * side, r.high[1] + ny * side];
      frame.box(line, a - 0.75, a + 0.12, side ? 0.18 : 0.22, [0.5, 0.51, 0.52], 0, 1, b - a);
      frame.box(line, a + 0.95, a + 1.02, side ? 0.1 : 0.16, DARK, 0, 1, b - a);
      glass.quad([[line[0], line[1], a + 0.1], [line[2], line[3], b + 0.1], [line[2], line[3], b + 0.95], [line[0], line[1], a + 0.95]], [[0, 0], [1, 0], [1, 1], [0, 1]], white);
    }
  }
  for (const d of plan.doors) {
    const s = plan.stories.find((q) => q.level === d.level), [ox, oy] = d.out, half = 1.8;
    if (!s) continue;
    const seg: Segment = [d.at[0] - oy * half, d.at[1] + ox * half, d.at[0] + oy * half, d.at[1] - ox * half], back: Segment = [seg[0] + ox * 0.9, seg[1] + oy * 0.9, seg[2] + ox * 0.9, seg[3] + oy * 0.9];
    sky.wall(back, s.floor, s.floor + HEAD, white, false);
    wall.wall([seg[0], seg[1], back[0], back[1]], s.floor, s.ceiling, soft);
    wall.wall([seg[2], seg[3], back[2], back[3]], s.floor, s.ceiling, soft);
    tile.plate({ outer: [[seg[0], seg[1]], [seg[2], seg[3]], [back[2], back[3]], [back[0], back[1]]], holes: [] }, s.floor, true, white);
    frame.box(seg, s.floor + HEAD, s.ceiling, 0.2, [0.05, 0.22, 0.13]);
    for (const u of [0, 0.333, 0.667, 1]) frame.box(back, s.floor, s.floor + HEAD, 0.1, DARK, Math.max(0, u - 0.012), Math.min(1, u + 0.012));
    signs.push({ seg, out: [-ox, -oy], at: [d.at[0] - ox * 0.05, d.at[1] - oy * 0.05], low: s.floor + HEAD, high: s.ceiling, room: 3.4, name: d.to, kind: "door" });
  }
  group.add(tile.mesh(m.tile), wood.mesh(m.wood), ceiling.mesh(m.ceiling), shop.mesh(m.shop), wall.mesh(m.wall), frame.mesh(m.frame), sky.mesh(m.sky), steps.mesh(m.steps), glass.mesh(m.glass, 3), letters(signs));
  return { group, roll: (t: number) => { m.moving.offset.y = (-t * 0.5) % 1; } };
};

export const porch = (plan: Plan) => {
  const group = new THREE.Group(), frame = new Shell(), glow = new Shell(), signs: Parameters<typeof letters>[0] = [];
  for (const d of plan.doors) {
    const [ox, oy] = d.out, half = 2.1, z = d.street, seg: Segment = [d.at[0] - oy * half + ox * 0.35, d.at[1] + ox * half + oy * 0.35, d.at[0] + oy * half + ox * 0.35, d.at[1] - ox * half + oy * 0.35], face: Segment = [seg[0] - ox * 0.18, seg[1] - oy * 0.18, seg[2] - ox * 0.18, seg[3] - oy * 0.18];
    glow.wall(face, z - 0.4, z + 2.8, [1, 0.86, 0.64], false);
    for (const u of [0, 0.25, 0.5, 0.75, 1]) frame.box(seg, z - 0.4, z + 2.8, 0.14, DARK, Math.max(0, u - 0.013), Math.min(1, u + 0.013));
    frame.box(seg, z + 2.75, z + 3.55, 0.5, DARK);
    signs.push({ seg, out: d.out, at: [d.at[0] + ox * 0.55, d.at[1] + oy * 0.55], low: z + 2.75, high: z + 3.55, room: 3.9, name: plan.name, kind: "door" });
  }
  group.add(frame.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4 })), glow.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.08, emissive: 0xffd9a0, emissiveIntensity: 0.55 })), letters(signs));
  return group;
};
