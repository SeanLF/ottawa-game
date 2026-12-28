import * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, HALF, me, onChip } from "../core/core";
import { tubeLook } from "./tsl.ts";
import { toneOf } from "../buildings/signs";
import lines from "./busy.json";
import { type Cut, screenSign, tallSign } from "./large";
import look from "./look.json";
import { lightsOf, mirror, wallsOf } from "./mirror";
import { advert, bright, model, quiet } from "./quiet";
import { projections } from "./projections";
import { piecesOf, skyline } from "./skyline";
import { tall } from "../core/solids";
import { solidOf } from "./solid";
import { bannersOf, type Tower } from "./stack";
import symbols from "./symbols.json";
import rows from "./towers.json";
import { facing } from "./rules";
import { facadeOf } from "./facade.ts";
import { lampsUnder, type Span, spansOf, strung } from "./overhead";
import { glow, LOW, SPAN, FULL, TEXEL, uNeonBox, uNeon, uNeonFull, neonWave, neonStrength, WIDE } from "./values";
import { frontsOf, HUES, type Lamp, lampsOf, postsOf, type Tube, tubesOf } from "./tubes";

type Lit = Block & { pools?: Float32Array };
const ACROSS = 4,
  LONG = 512,
  HIGH = 64,
  REACH = 620,
  DRESS = 260,
  GONE = 320,
  STEP = 24,
  PAUSE = 250,
  GROWN = 0.9,
  MARK = 128,
  INSET = 14,
  KINDS = { line: 0, panel: 1, blade: 2 } as const;
const ROWS = Math.ceil(look.says.length / ACROSS),
  TALL = ROWS * HIGH + MARK,
  marks = Object.values(symbols),
  names = Object.keys(symbols);
const colours = [...look.colours, look.lamp].map((c) => new THREE.Color(c));
const words = () => {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  canvas.width = LONG * ACROSS;
  canvas.height = TALL;
  if (!g) throw new Error("no canvas");
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  const cuts = look.says.map(([text, how], k) => {
    const x = (k % ACROSS) * LONG + 8,
      y = (Math.floor(k / ACROSS) + 0.5) * HIGH;
    g.font = `800 ${how ? 46 : 44}px "Avenir Next Condensed", "Hiragino Sans", "Apple SD Gothic Neo", "Geeza Pro", sans-serif`;
    if (!how) {
      const wide = Math.min(LONG - 16, g.measureText(text).width);
      g.fillText(text, x, y, LONG - 16);
      return { x, y, wide };
    }
    g.textAlign = "center";
    [...text].forEach((c, n) => {
      g.save();
      g.translate(x + 26 + n * 54, y);
      g.rotate(-Math.PI / 2);
      g.fillText(c, 0, 0);
      g.restore();
    });
    g.textAlign = "left";
    return { x, y, wide: 54 * [...text].length };
  });
  Object.assign(g, { strokeStyle: "#fff", lineWidth: 1.8, lineCap: "round", lineJoin: "round" });
  marks.forEach((path, k) => {
    const size = (MARK - 2 * INSET) / 24;
    g.setTransform(size, 0, 0, size, k * MARK + INSET, ROWS * HIGH + INSET);
    g.stroke(new Path2D(path));
  });
  g.resetTransform();
  const t = new THREE.CanvasTexture(canvas);
  Object.assign(t, { format: THREE.RedFormat, anisotropy: 8, flipY: false });
  return {
    t,
    cuts: cuts.map(({ x, y, wide }) => [
      (x - 4) / canvas.width,
      (y - HIGH / 2 + 2) / canvas.height,
      (wide + 8) / canvas.width,
      (HIGH - 4) / canvas.height,
    ]),
  };
};
export const neon = (
  scene: THREE.Scene,
  blocks: ReadonlyMap<string, Lit>,
  height: (x: number, y: number) => number | null,
) => {
  const { t, cuts } = words(),
    chip = onChip(),
    group = new THREE.Group(),
    built = new Map<string, { block: Lit; mesh: THREE.Mesh | null; lamps: Lamp[]; below: THREE.Object3D[] }>();
  if (!chip) throw new Error("no chip");
  const under = mirror(chip),
    pieces = piecesOf(),
    [towers, sunk] = skyline(pieces),
    solid = solidOf(
      pieces,
      ({ anchors: [ax, ay, bx, by] }) => Math.min(neonStrength(ax, ay, "w"), neonStrength(bx, by, "w")) > GROWN,
    );
  const material = tubeLook({ t, markX: MARK / (LONG * ACROSS), markY: MARK / TALL, baseY: (ROWS * HIGH) / TALL }),
    twin = material;
  const shapeOf = (n: number): number => (cuts[n][2] * LONG * ACROSS) / (cuts[n][3] * TALL),
    markAt = (k: number): Cut => [
      (k * MARK) / (LONG * ACROSS),
      (ROWS * HIGH) / TALL,
      MARK / (LONG * ACROSS),
      MARK / TALL,
    ];
  const shops = look.says.flatMap(([, , mark], says) =>
    mark ? [{ says, ratio: shapeOf(says), mark: names.indexOf(mark) }] : [],
  );
  const meshOf = (tubes: Tube[], spans: Span[] = []): THREE.Mesh | null => {
    if (!tubes.length && !spans.length) return null;
    const at: number[] = [],
      cell: number[] = [],
      lit: number[] = [],
      index: number[] = [];
    const four = (
      corners: readonly (readonly number[])[],
      look4: readonly (readonly number[])[],
      l: readonly number[],
    ) => {
      const o = at.length / 3;
      corners.forEach(([x, y, z], k) => {
        at.push(x, z, -y);
        cell.push(...look4[k]);
        lit.push(...l);
      });
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const quad = (p: readonly number[], w: readonly number[], h: readonly number[], look4: number[][], l: number[]) => {
      four(
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([a, b]) => [0, 1, 2].map((c) => p[c] + w[c] * a + h[c] * b)),
        look4,
        l,
      );
    };
    for (const span of spans) strung(four, span);
    for (const tube of tubes) {
      const { at: p, wide, tall, hue, kind, says, own } = tube,
        word = cuts[says % cuts.length],
        [x, y, w, h] = word;
      if (kind === "tall") {
        tallSign(quad, tube, word, shapeOf(says), markAt(tube.mark ?? 0));
        continue;
      }
      if (kind === "screen") {
        screenSign(quad, tube, word, shapeOf(says), look.says[says][1] === "stack");
        continue;
      }
      const l = [hue, KINDS[kind], own, 0],
        broad = Math.hypot(wide[0], wide[1]);
      if (kind === "line") {
        quad(
          p,
          wide,
          tall,
          [
            [0, 0, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 1],
            [0, 0, 0, 1],
          ],
          l,
        );
        continue;
      }
      if (kind === "panel") {
        const all = [
            [0, 0, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 1],
            [0, 0, 0, 1],
          ],
          ratio = (w * LONG * ACROSS) / (h * TALL),
          upright = look.says[says % cuts.length][1] === "stack",
          room = upright
            ? Math.min(tall[2] * 0.86, broad * 0.5 * ratio)
            : Math.min(broad * 0.88, tall[2] * 0.4 * ratio),
          thick = room / ratio;
        quad(p, wide, tall, all, l);
        const n = [wide[1] / broad, -wide[0] / broad],
          out = (s: number): number[] => [p[0] + n[0] * s, p[1] + n[1] * s, p[2]];
        quad(
          out(0.02),
          wide,
          [0, 0, 0.12],
          [
            [0, 0, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 1],
            [0, 0, 0, 1],
          ],
          [hue, 0, own, 0],
        );
        quad(
          [...out(0.02).slice(0, 2), p[2] + tall[2] - 0.12],
          wide,
          [0, 0, 0.12],
          [
            [0, 0, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 1, 1],
            [0, 0, 0, 1],
          ],
          [hue, 0, own, 0],
        );
        const u = [wide[0] / broad, wide[1] / broad],
          side = upright ? (own < 0.15 ? 0.1 * broad : broad * 0.9 - thick) : (broad - room) / 2,
          foot = upright ? (tall[2] - room) / 2 : tall[2] * (0.1 + own),
          q = out(0.03);
        if (upright)
          quad(
            [q[0] + u[0] * side, q[1] + u[1] * side, q[2] + foot],
            [u[0] * thick, u[1] * thick, 0],
            [0, 0, room],
            [
              [x + w, y + h, 0, 0],
              [x + w, y, 0, 0],
              [x, y, 0, 0],
              [x, y + h, 0, 0],
            ],
            [hue, 2, own, 0],
          );
        else
          quad(
            [q[0] + u[0] * side, q[1] + u[1] * side, q[2] + foot],
            [u[0] * room, u[1] * room, 0],
            [0, 0, thick],
            [
              [x, y + h, 0, 0],
              [x + w, y + h, 0, 0],
              [x + w, y, 0, 0],
              [x, y, 0, 0],
            ],
            [hue, 2, own, 0],
          );
        continue;
      }
      const ratio = (w * LONG * ACROSS) / (h * TALL),
        long = Math.min(tall[2] - 0.4, broad * 0.78 * ratio),
        thick = long / ratio,
        off = (broad - thick) / 2 / broad,
        foot = p[2] + tall[2] - 0.2 - long;
      for (const s of [-1, 1]) {
        const n = [(-wide[1] / broad) * s * 0.05, (wide[0] / broad) * s * 0.05],
          q = [p[0] + n[0], p[1] + n[1]],
          turned = [
            [x + w, y + h],
            [x + w, y],
            [x, y],
            [x, y + h],
          ],
          flip = s > 0 ? [1, 0, 3, 2] : [0, 1, 2, 3];
        quad(
          [q[0], q[1], p[2] + tall[2] - long - 0.4],
          wide,
          [0, 0, long + 0.4],
          [
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          [hue, 2, own, 0],
        );
        quad(
          [q[0] + n[0] * 0.4 + wide[0] * off, q[1] + n[1] * 0.4 + wide[1] * off, foot],
          [wide[0] * (1 - 2 * off), wide[1] * (1 - 2 * off), 0],
          [0, 0, long],
          flip.map((k) => [...turned[k], 0, 0]),
          [hue, 2, own, 0],
        );
        for (const e of [0, 0.95])
          quad(
            [q[0] + n[0] * 0.4 + wide[0] * e, q[1] + n[1] * 0.4 + wide[1] * e, p[2] + tall[2] - long - 0.4],
            [wide[0] * 0.05, wide[1] * 0.05, 0],
            [0, 0, long + 0.4],
            [
              [0, 0, 0, 1],
              [0, 0, 0, 1],
              [0, 0, 0, 1],
              [0, 0, 0, 1],
            ],
            [hue, 2, own, 0],
          );
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("cell", new THREE.Float32BufferAttribute(cell, 4));
    g.setAttribute("lit", new THREE.Float32BufferAttribute(lit, 4));
    g.setIndex(index);
    return new THREE.Mesh(g, material);
  };
  const sums = new Float32Array(WIDE * WIDE * 5),
    sent = glow.image.data as Uint8Array;
  let at = { x: Infinity, y: Infinity },
    changed = true,
    due = 0;
  const spread = (): void => {
    const x0 = Math.round(me.x / STEP) * STEP - (WIDE * TEXEL) / 2,
      y0 = Math.round(me.y / STEP) * STEP - (WIDE * TEXEL) / 2;
    sums.fill(0);
    let low = 0,
      many = 0;
    for (const { lamps } of built.values())
      for (const { x, y, z, hue, much } of lamps) {
        const cx = (x - x0) / TEXEL - 0.5,
          cy = (y - y0) / TEXEL - 0.5,
          c = colours[hue % colours.length];
        if (cx < 3 || cy < 3 || cx > WIDE - 4 || cy > WIDE - 4) continue;
        low += z;
        many += 1;
        for (let j = Math.floor(cy) - 1; j <= Math.floor(cy) + 2; j += 1)
          for (let i = Math.floor(cx) - 1; i <= Math.floor(cx) + 2; i += 1) {
            const w = Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / 1.3) * much,
              o = (j * WIDE + i) * 5;
            sums[o] += c.r * w;
            sums[o + 1] += c.g * w;
            sums[o + 2] += c.b * w;
            sums[o + 3] += z * w;
            sums[o + 4] += w;
          }
      }
    const usual = Math.round(Math.max(0, Math.min(1, ((many ? low / many : 70) - LOW) / SPAN)) * 255);
    for (let k = 0; k < WIDE * WIDE; k += 1) {
      const o = k * 5,
        w = sums[o + 4];
      for (let c = 0; c < 3; c += 1) sent[k * 4 + c] = Math.min(255, Math.sqrt(sums[o + c] / FULL) * 255);
      sent[k * 4 + 3] = w > 0.01 ? Math.min(255, ((sums[o + 3] / w - LOW) / SPAN) * 255) : usual;
    }
    quiet(sent, WIDE, TEXEL, x0, y0);
    glow.needsUpdate = true;
    Object.assign(uNeonBox.value, { x: x0, y: y0 });
    at = { x: me.x, y: me.y };
    changed = false;
  };
  const drop = (key: string): void => {
    const had = built.get(key);
    if (!had) return;
    if (had.mesh) {
      group.remove(had.mesh);
      had.mesh.geometry.dispose();
    }
    for (const o of had.below) {
      under.near.remove(o);
      (o as THREE.Mesh).geometry.dispose();
    }
    built.delete(key);
    changed = true;
  };
  const facades = new Map<number, THREE.Mesh | null>(),
    detail = new THREE.Group();
  const undress = (k: number): void => {
    const m = facades.get(k);
    if (m) {
      detail.remove(m);
      m.geometry.dispose();
    }
    facades.delete(k);
  };
  const dress = (): void => {
    for (const [k, m] of facades) {
      const t = (rows as Tower[])[k];
      if (!t || !m || Math.hypot(t[0] - me.x, t[1] - me.y) > GONE) undress(k);
    }
    let pick = -1,
      best = DRESS;
    (rows as Tower[]).forEach((t, k) => {
      if (facades.has(k)) return;
      const far = Math.hypot(t[0] - me.x, t[1] - me.y);
      if (far < best) {
        best = far;
        pick = k;
      }
    });
    if (pick < 0) return;
    const m = facadeOf((rows as Tower[])[pick]);
    if (m) detail.add(m);
    facades.set(pick, m);
  };
  group.add(towers, detail);
  under.all.add(sunk);
  const high = meshOf(
    bannersOf(
      rows as Tower[],
      cuts.map((_, n) => shapeOf(n)),
    )
      .filter(({ x, y }) => bright(x, y))
      .map(
        ({ x, y, z, ux, uy, wide, tall, says, own }): Tube => ({
          at: [x - (ux * wide) / 2, y - (uy * wide) / 2, z],
          wide: [ux * wide, uy * wide, 0],
          tall: [0, 0, tall],
          hue: Math.floor(own * HUES),
          kind: "blade",
          says,
          own,
        }),
      ),
  );
  if (high) {
    high.frustumCulled = false;
    const low = new THREE.Mesh(high.geometry, twin);
    low.frustumCulled = false;
    group.add(high);
    under.all.add(low);
  }
  const shown = projections(t, cuts, shapeOf),
    drowned = new THREE.Mesh(shown.geometry, shown.material);
  drowned.frustumCulled = false;
  drowned.renderOrder = 11;
  group.add(shown);
  under.all.add(drowned);
  scene.add(group);
  tall.add(solid, () => neonWave() || uNeon.value.w > GROWN);
  return {
    group,
    reflect: (eye: THREE.PerspectiveCamera): void => {
      if ((neonWave() ? uNeonFull.value.y : uNeon.value.y) > 0.01) under.draw(eye, height(me.x, me.y) ?? 60);
      else under.off();
    },
    lamps: () => [...built.values()].reduce((n, b) => n + b.lamps.length, 0),
    close: (x: number, y: number): number => {
      let far = Infinity;
      for (const { lamps } of built.values()) for (const l of lamps) far = Math.min(far, Math.hypot(l.x - x, l.y - y));
      return far;
    },
    step: (now: number): void => {
      const on = neonWave() || uNeon.value.x > 0.004;
      group.visible = on;
      solid.refresh(neonWave());
      if (!on) {
        if (built.size) for (const key of [...built.keys()]) drop(key);
        for (const k of [...facades.keys()]) undress(k);
        return;
      }
      dress();
      for (const [key, had] of built) if (blocks.get(key) !== had.block) drop(key);
      let near: { key: string; block: Lit; far: number } | null = null;
      for (const [key, block] of blocks) {
        const far = Math.hypot(block.i * CELL + HALF - me.x, block.j * CELL + HALF - me.y);
        if (!built.has(key) && block.pools && far < REACH && (!near || far < near.far)) near = { key, block, far };
      }
      if (near) {
        const { key, block } = near,
          own = (b: number): boolean => !model(block.own[b]),
          busy = facing(lines, block.i * CELL + HALF, block.j * CELL + HALF, CELL, look.busy.metres),
          tubes = tubesOf(block.whole, advert, look.density, look.says.length, own, {
            shops,
            busy,
            dense: look.busy.dense,
            thin: look.busy.thin,
          }),
          spans = spansOf(block.whole, advert, busy, own),
          mesh = meshOf(tubes, spans);
        if (mesh) group.add(mesh);
        const lamps = [
            ...lampsOf(tubes, block.signs, bright, toneOf),
            ...lampsUnder(spans),
            ...frontsOf(block.whole, bright, (b) => model(block.own[b])),
            ...postsOf(block.pools ?? [], () => true),
          ],
          below: THREE.Object3D[] = [
            wallsOf(block.whole),
            lightsOf(lamps, colours),
            ...(mesh ? [new THREE.Mesh(mesh.geometry, twin)] : []),
          ],
          x = block.i * CELL + HALF,
          y = block.j * CELL + HALF;
        for (const o of below) {
          o.userData.far = (a: number, b: number) => Math.hypot(a - x, b + y);
          under.near.add(o);
        }
        built.set(key, { block, mesh, lamps, below });
        changed = true;
      }
      if (now > due && (changed || Math.hypot(at.x - me.x, at.y - me.y) > STEP)) {
        due = now + PAUSE;
        spread();
      }
    },
  };
};
export type Neon = ReturnType<typeof neon>;
