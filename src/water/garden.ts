import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { guests, plotOf, type Spot as Plant } from "../green/shrubs";
import { hash } from "../green/common";
import type { Seat } from "../seats/places.ts";
import { clumps } from "./clumps.ts";
import rules from "./garden.json" with { type: "json" };
import { LAMP, OAK, PAD, PETAL, ROCK } from "./kinds.ts";
import shoreRules from "./shore.json" with { type: "json" };
import { bankAt, benches, type Run, spotOn, taperOf } from "./shore.ts";
import { beam, DREAM, face, type Heap, type Spot, WARM_DREAM } from "./sweep.ts";

const BESIDE = 0.62;
export interface Place {
  does: "sit" | "swim" | "moor";
  x: number;
  y: number;
  z: number;
  face: number;
}
const pick = <T>(mix: [T, number, number, number][], at: number) => {
  let left = at * mix.reduce((a, m) => a + m[3], 0);
  return mix.find((m) => (left -= m[3]) <= 0) ?? mix[0];
};
const reeds = (run: Run): Plant[] => {
  const { nodes } = run,
    from = nodes[0].s,
    to = nodes[nodes.length - 1].s,
    wide = taperOf(nodes),
    out: Plant[] = [];
  out.push(...clumps(run.nodes, wide, hash));
  for (const [n, r] of rules.rows.entries())
    for (let s = from + 0.5; s < to - 0.4; s += rules.gap) {
      const a = hash(nodes[0].x + s * 1.7, n * 3.1 + nodes[0].y),
        b = hash(s * 2.3 + n, nodes[0].x),
        c = hash(nodes[0].y + s, n + 9.7);
      if (a > r.give) continue;
      const at = s + (b - 0.5) * 0.8,
        off = (r.off + (c - 0.5) * 0.8) * wide(at),
        [x, y, node] = spotOn(nodes, at, off),
        [kind, high, broad] = pick(
          r.mix as [Plant["kind"], number, number, number][],
          (a / r.give + hash(Math.floor(at / 3.5), n + nodes[0].x)) / 2,
        );
      out.push({
        kind,
        x,
        y,
        z: bankAt(node, off) - 0.06,
        high: high * (0.75 + 0.5 * b),
        wide: broad * (0.8 + 0.4 * c),
        turn: a * 6.28,
        only: "solarpunk",
      });
    }
  return out;
};
const pads = (h: Heap, { nodes }: Run) => {
  const { each, near, far, size, clump, flower } = rules.pads,
    from = nodes[0].s,
    to = nodes[nodes.length - 1].s;
  for (let s = from + 1; s < to - 1; s += each) {
    const mid = near + 0.8 + (far - near - 1.4) * hash(s, nodes[0].x),
      many = Math.round(clump * (0.4 + hash(nodes[0].y, s)));
    for (let k = 0; k < many; k += 1) {
      const a = k * 2.4 + s,
        r = 0.27 * Math.sqrt(k + 0.4) * (0.85 + 0.4 * hash(s, k)) * 1.25,
        [x, y, node] = spotOn(nodes, s + Math.cos(a) * r, -mid - Math.sin(a) * r),
        big = size[0] + (size[1] - size[0]) * hash(k, s + 3),
        turn = hash(s + k, 5) * 6.28,
        z = node.level + 0.012 + 0.006 * (k % 3),
        tone = hash(k + 1, s);
      const disc = Array.from({ length: 9 }, (_, n): Spot => {
        const t = turn + 0.22 + (n / 8) * 5.84;
        return [x + Math.cos(t) * big, y + Math.sin(t) * big, z + (n % 2) * 0.012];
      });
      face(
        h,
        [[x, y, z], ...disc],
        [[tone, 0], ...disc.map((): [number, number] => [tone, 1])],
        PAD,
        node.level - 9,
        WARM_DREAM,
      );
      if (hash(k * 3.1, s) < flower)
        for (const [petals, tall, reach] of [
          [7, 0.1, 0.12],
          [5, 0.15, 0.07],
        ] as const)
          for (let n = 0; n < petals; n += 1) {
            const t = turn + (n / petals) * 6.28,
              w = 3.4 / petals;
            face(
              h,
              [
                [x, y, z + 0.03],
                [x + Math.cos(t - w / 2) * reach * 0.7, y + Math.sin(t - w / 2) * reach * 0.7, z + tall * 0.6],
                [x + Math.cos(t) * reach, y + Math.sin(t) * reach, z + tall],
                [x + Math.cos(t + w / 2) * reach * 0.7, y + Math.sin(t + w / 2) * reach * 0.7, z + tall * 0.6],
              ],
              [
                [tone, 0],
                [tone, 0.7],
                [tone, 1],
                [tone, 0.7],
              ],
              PETAL,
              node.level - 9,
              WARM_DREAM,
            );
          }
    }
  }
};
const ball = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute("normal").deleteAttribute("uv")),
  corners = [...(ball.index?.array ?? [])];
const stone = (h: Heap, x: number, y: number, z: number, big: number, level: number) => {
  const p = ball.getAttribute("position"),
    turn = hash(x, y) * 6.28,
    cs = Math.cos(turn),
    sn = Math.sin(turn),
    o = h.at.length / 3,
    n = new THREE.Vector3(),
    flat = 0.55 + 0.25 * hash(y, x),
    long = 1 + 0.45 * hash(x + 1, y);
  for (let k = 0; k < p.count; k += 1) {
    n.fromBufferAttribute(p, k);
    const lump =
        0.86 +
        0.16 * Math.sin(n.x * 2.7 + turn * 3) * Math.cos(n.z * 2.3 + turn) +
        0.09 * Math.sin(n.y * 5.1 + turn * 7),
      a = n.x * long * lump * big,
      b = n.z * lump * big,
      c = n.y * flat * lump * big;
    h.at.push(x + a * cs - b * sn, z + c, -(y + a * sn + b * cs));
    n.set(n.x / long, n.y / flat, n.z).normalize();
    h.up.push(n.x * cs - n.z * sn, n.y, -(n.x * sn + n.z * cs));
    h.look.push(a * 1.4 + 40, c * 1.4 + b, ROCK, z + c - level);
    h.tell.push(level, DREAM);
  }
  for (let k = 0; k < corners.length; k += 3) h.index.push(o + corners[k], o + corners[k + 2], o + corners[k + 1]);
};
const lamp = (h: Heap, [x, y, z]: Spot, level: number) => {
  beam(h, [x - 0.06, y, z - 0.6], [x + 0.06, y, z - 0.6], 0.12, 1.5, OAK, level - 9, DREAM);
  beam(h, [x - 0.1, y, z + 0.92], [x + 0.1, y, z + 0.92], 0.2, 0.26, LAMP, level - 9, DREAM);
  beam(h, [x - 0.15, y, z + 1.18], [x + 0.15, y, z + 1.18], 0.3, 0.05, OAK, level - 9, DREAM);
};
export const plant = (group: THREE.Group, h: Heap, runs: Run[]) => {
  const all: Plant[] = [];
  for (const run of runs) {
    const { nodes, kind } = run;
    if (nodes.length < 2 || kind === "wall") continue;
    const from = nodes[0].s,
      to = nodes[nodes.length - 1].s;
    if (kind === "reeds") all.push(...reeds(run));
    if (kind === "lilies") pads(h, run);
    if (kind === "steps" || kind === "reeds")
      for (const [s, way] of [
        [from, 1],
        [to, -1],
      ] as const)
        for (let k = 0; k < 4; k += 1) {
          const big = rules.stones.size[0] + (rules.stones.size[1] - rules.stones.size[0]) * hash(s, k),
            [x, y, n] = spotOn(nodes, s - way * (0.1 + 0.3 * (k % 2)), -0.7 - k * 0.95);
          stone(h, x, y, n.level + 0.05 + (n.top - n.level) * (k ? 0.1 : 0.55), big, n.level);
        }
    if (kind === "deck" || kind === "steps")
      for (const s of [from + 0.4, to - 0.4]) {
        const [x, y, n] = spotOn(nodes, s, kind === "deck" ? -shoreRules.deck.wide + 0.3 : 0.35);
        lamp(h, [x, y, kind === "deck" ? n.level + shoreRules.deck.high : n.top], n.level);
      }
  }
  if (!all.length) return;
  const plot = plotOf(all[0].x, all[0].y, all);
  guests.add(plot);
  group.addEventListener("removed", () => {
    guests.delete(plot);
  });
};
/** Everywhere on the steps of the canal where one can sit, with the feet on the step below. */
export const benched = (runs: Run[]): Seat[] =>
  runs.flatMap(({ kind, nodes }) =>
    kind !== "steps" || nodes.length < 2
      ? []
      : benches(nodes).flatMap(({ off, foot, a, b }) =>
          Array.from({ length: Math.floor((b - a - 0.5) / BESIDE) + 1 }, (_, k): Seat => {
            const [x, y, n] = spotOn(nodes, a + 0.3 + k * BESIDE, off - 0.04);
            return {
              x,
              y,
              z: n.top + foot + shoreRules.steps.sit,
              high: shoreRules.steps.sit,
              face: Math.atan2(-n.oy, -n.ox),
            };
          }),
        ),
  );
export const places = (runs: Run[]): Place[] =>
  runs.flatMap(({ kind, nodes }) => {
    if (nodes.length < 2 || (kind !== "steps" && kind !== "deck")) return [];
    const from = nodes[0].s,
      to = nodes[nodes.length - 1].s,
      out: Place[] = [];
    if (kind === "steps")
      for (const [k, { off, foot, a, b }] of benches(nodes).entries())
        for (let s = a + 0.5; s < b - 0.3; s += rules.sit.every) {
          if (hash(s, k + nodes[0].x) > rules.sit.share) continue;
          const [x, y, n] = spotOn(nodes, s + (hash(k, s) - 0.5) * 0.3, off + 0.02);
          out.push({ does: "sit", x, y, z: n.top + foot, face: Math.atan2(-n.oy, -n.ox) + (hash(s, 2) - 0.5) * 0.5 });
        }
    const { every, from: near, to: far } = rules.swim;
    for (let s = from + 1; s < to; s += every)
      for (const k of [0, 1]) {
        const off = near + (far - near) * hash(s + k, nodes[0].y) + k * 0.9,
          [x, y, n] = spotOn(nodes, s + k * 0.7, -off);
        out.push({
          does: "swim",
          x,
          y,
          z: n.level,
          face: Math.atan2(n.oy, n.ox) + (k ? Math.PI : 0) + (hash(s, k) - 0.5),
        });
      }
    if (kind === "deck") {
      const [x, y, n] = spotOn(nodes, (from + to) / 2 + 0.8, -shoreRules.deck.wide - 0.62),
        [ax, ay] = spotOn(nodes, from + 1, 0),
        [bx, by] = spotOn(nodes, to - 1, 0);
      out.push({ does: "moor", x, y, z: n.level, face: Math.atan2(by - ay, bx - ax) });
    }
    return out;
  });
