import type { Kit, Laid, Stuff } from "./fittings.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

/** What a piece is drawn with: its own directions are metres to its front and to its left. */
export interface Tools { kit: Kit; t: Laid; z: number; half: number; put: (stuff: Stuff, ahead: Point, left: Point, up: Point, tint?: Tint) => void; line: (ahead: number, half: number) => Segment; spot: (left: number, ahead: number) => Point; chair: (ahead: number, scale?: number, left?: number) => void; leaf: (x: number, y: number, size: number) => Point[] }
const GREY = (v: number): Tint => [v, v, v], DARK: Tint = [0.022, 0.021, 0.022], PAPER: Tint = [0.8, 0.79, 0.75], GOWN: Tint = [0.011, 0.011, 0.013], SASH: Tint = [0.45, 0.01, 0.02], SCARLET: Tint = [0.42, 0.012, 0.02], FUR: Tint = [0.74, 0.72, 0.67];
const DAIS = 0.85, DESK = 1.5;

/** A gown over somebody who sits: rings from the lap up to the neck, wider from side to side than from front to back. */
const gown = ({ kit, spot, z, put }: Tools, cloth: Tint, sash: boolean, fur: boolean): void => {
  const rings = [[0.4, 0.34, 0.3, 0.06], [0.58, 0.33, 0.25, 0.04], [0.76, 0.3, 0.2, 0.01], [0.92, 0.285, 0.18, 0], [1, 0.25, 0.155, 0], [1.05, 0.16, 0.115, 0], [1.085, 0.085, 0.08, 0.01]], n = 20, side = (up: number, grow = 1) => { let k = 1; while (k < rings.length - 1 && rings[k][0] < up) k += 1; const [a, b] = [rings[k - 1], rings[k]], s = Math.max(0, Math.min(1, (up - a[0]) / (b[0] - a[0]))), mix = (q: number): number => a[q] + (b[q] - a[q]) * s; return (turn: number): Spot => { const [x, y] = spot(Math.sin(turn) * mix(1) * grow, mix(3) + Math.cos(turn) * mix(2) * grow); return [x, y, z + up]; }; };
  kit.paint.sheet(rings.map(([up]) => Array.from({ length: n }, (_, k) => side(up)(2 * Math.PI * k / n))), cloth, undefined, true);
  const lap = [[0.16, 0.6], [0.36, 0.61], [0.52, 0.57], [0.6, 0.44], [0.6, 0.16]];
  kit.paint.sheet(lap.map(([ahead, up]) => [-0.33, -0.26, -0.1, 0.1, 0.26, 0.33].map((left): Spot => { const [x, y] = spot(left, ahead); return [x, y, z + up - (Math.abs(left) > 0.3 ? 0.14 : 0) * (up > 0.2 ? 1 : 0)]; })), cloth);
  const band = (from: [number, number], to: [number, number], wide: number, tint: Tint): void => { kit.paint.sheet(Array.from({ length: 9 }, (_, k) => { const s = k / 8, turn = from[0] + (to[0] - from[0]) * s, up = from[1] + (to[1] - from[1]) * s; return [-1, 1].map((e) => side(Math.max(0.41, Math.min(1.08, up)), 1.05)(turn + e * wide)); }), tint); };
  if (sash) band([0.75, 1.01], [-0.75, 0.5], 0.17, SASH);
  if (fur) for (const e of [-1, 1]) band([e * 0.2, 1.06], [e * 0.24, 0.42], 0.15, FUR);
  for (const e of [-1, 1]) put("paint", [0.145, 0.165], [e * 0.024 - 0.02, e * 0.024 + 0.02], [0.89, 1.05], [0.9, 0.9, 0.88]);
};
const stall = ({ put, half }: Tools): void => {
  put("wood", [0.58, 0.65], [-half, half], [0, 0.98]);
  for (const s of [-1, 1]) { put("wood", [-0.65, 0.65], [s * half - 0.035, s * half + 0.035], [0, 0.98]); put("wood", [-0.68, 0.7], [s * half - 0.07, s * half + 0.07], [0.98, 1.04], GREY(0.78)); put("wood", [-0.69, -0.59], [s * half - 0.06, s * half + 0.06], [0, 1.08], GREY(0.8)); }
  put("wood", [0.54, 0.7], [-half - 0.05, half + 0.05], [0.98, 1.04], GREY(0.78));
  for (const q of [-0.5, 0.5]) put("wood", [0.65, 0.675], [q * half - half * 0.4, q * half + half * 0.4], [0.16, 0.86], GREY(1.12));
};
/** The furniture of a courtroom. */
export const JOINERY: Record<string, (k: Tools) => void> = {
  podium: ({ put, half, t }) => {
    const front = t.deep / 2, n = Math.max(2, Math.round(t.wide / 1.05)), each = t.wide / n;
    put("wood", [-front, front - 0.3], [-half, half], [0, DAIS], GREY(0.8));
    put("wood", [front - 0.35, front - 0.2], [-half, half], [0, DESK]);
    put("wood", [front - 0.46, front - 0.1], [-half - 0.05, half + 0.05], [DESK, DESK + 0.06], GREY(0.78));
    put("wood", [front - 0.21, front - 0.12], [-half, half], [0, 0.16], GREY(0.6));
    for (let k = 0; k < n; k += 1) put("wood", [front - 0.2, front - 0.165], [-half + each * (k + 0.1), -half + each * (k + 0.9)], [0.3, DESK - 0.14], GREY(1.14));
    put("wood", [front - 1.05, front - 0.35], [-half, half], [DESK - 0.03, DESK + 0.02], GREY(0.95));
    for (const s of [-1, 1]) { put("wood", [front - 1.15, front - 0.2], [s * half - 0.07, s * half + 0.07], [0, DESK]); put("wood", [-0.75, 0.05], [s * (half + 0.18) - 0.18, s * (half + 0.18) + 0.18], [0, 0.42], GREY(0.75)); }
    put("paint", [front - 0.85, front - 0.56], [-0.13, 0.09], [DESK + 0.02, DESK + 0.035], PAPER);
    put("paint", [front - 0.62, front - 0.58], [0.7, 1.15], [DESK + 0.1, DESK + 0.38], DARK);
    put("paint", [front - 0.7, front - 0.5], [0.86, 1], [DESK + 0.02, DESK + 0.1], DARK);
  },
  throne_black: ({ put }) => {
    put("paint", [-0.28, 0.24], [-0.29, 0.29], [0.38, 0.49], DARK);
    put("paint", [-0.38, -0.27], [-0.3, 0.3], [0.5, 1.42], GREY(0.03));
    for (const s of [-1, 1]) put("paint", [-0.26, 0.16], [s * 0.33 - 0.04, s * 0.33 + 0.04], [0.62, 0.68], DARK);
    put("metal", [-0.05, 0.05], [-0.05, 0.05], [0.06, 0.38], GREY(0.5));
    put("metal", [-0.28, 0.28], [-0.03, 0.03], [0, 0.06], GREY(0.5));
    put("metal", [-0.03, 0.03], [-0.28, 0.28], [0, 0.06], GREY(0.5));
  },
  bureau: ({ put, half, chair }) => {
    put("wood", [-0.38, 0.4], [-half, half], [0.72, 0.77], GREY(1.05));
    put("wood", [0.3, 0.34], [-half + 0.05, half - 0.05], [0.1, 0.72], GREY(0.92));
    for (const s of [-1, 1]) put("wood", [-0.32, 0.34], [s * (half - 0.05) - 0.03, s * (half - 0.05) + 0.03], [0, 0.72], GREY(0.8));
    for (const s of [-1, 1]) { chair(-0.8, 1, s * half * 0.5); put("paint", [-0.24, 0.05], [s * half * 0.5 - 0.11, s * half * 0.5 + 0.11], [0.77, 0.785], PAPER); }
    put("paint", [0.12, 0.16], [-0.24, 0.24], [0.86, 1.16], DARK);
    put("paint", [0.06, 0.2], [-0.07, 0.07], [0.77, 0.86], DARK);
  },
  pew: ({ put, half }) => {
    put("wood", [-0.22, 0.24], [-half, half], [0.41, 0.46], GREY(1.05));
    put("wood", [-0.3, -0.24], [-half, half], [0.46, 0.92]);
    put("wood", [-0.33, -0.21], [-half, half], [0.92, 0.97], GREY(0.8));
    for (const q of [-half, -half / 3, half / 3, half]) { put("wood", [-0.3, 0.2], [q - 0.035, q + 0.035], [0, 0.41], GREY(0.8)); if (Math.abs(q) === half) put("wood", [-0.3, 0.24], [q - 0.04, q + 0.04], [0.41, 0.68], GREY(0.85)); }
  },
  dock: stall,
  witness: (k) => { stall(k); k.chair(-0.12); },
  armchair: ({ chair }) => { chair(0); },
  robe: (k) => { gown(k, GOWN, false, false); },
  robe_sash: (k) => { gown(k, GOWN, true, false); },
  robe_red: (k) => { gown(k, SCARLET, false, true); },
  /** A field of panels on a wall. */
  panel: ({ put, half, t }) => {
    const high = t.size[1] ?? 3, n = Math.max(1, Math.round(t.wide / 1.1)), each = t.wide / n;
    put("wood", [0, 0.05], [-half, half], [0, high], GREY(0.82));
    for (let k = 0; k < n; k += 1) for (const [a, b] of [[0.12, high * 0.3], [high * 0.33, high - 0.14]]) put("wood", [0.05, 0.085], [-half + each * (k + 0.07), -half + each * (k + 0.93)], [a, b], GREY(1.1));
    put("wood", [0, 0.16], [-half - 0.05, half + 0.05], [high, high + 0.1], GREY(0.75));
  },
  leaf: ({ kit, line, leaf, half, t, z }) => { kit.metal.face(line(0.02, half), z + (t.size[1] ?? 3), leaf(half, 0, t.wide), [], GREY(1.7), 0.04); },
  tv: ({ put, half, t }) => { const up = t.size[1] ?? 2.2, high = t.wide * 0.56; put("paint", [0.04, 0.1], [-half, half], [up, up + high], DARK); put("paint", [0, 0.05], [-0.15, 0.15], [up + high * 0.3, up + high * 0.7], DARK); put("glow", [0.1, 0.104], [-half + 0.04, half - 0.04], [up + 0.04, up + high - 0.04], [0.05, 0.075, 0.09]); },
  /** A judge who is only a picture: shoulders, a head and two white tabs in light on a dark sheet. */
  face: ({ kit, line, put, half, t, z }) => {
    const up = t.size[1] ?? 1.2, high = t.size[2] ?? 2.6, wide = t.wide, at = (list: Point[]): Point[] => list.map(([x, y]) => [half + x * high, y * high]), oval = (y: number, a: number, b: number): Point[] => Array.from({ length: 28 }, (_, k) => [a * Math.cos(k * Math.PI / 14), y + b * Math.sin(k * Math.PI / 14)]), row = line(0.08, half);
    put("paint", [0, 0.07], [-half - 0.06, half + 0.06], [up - 0.06, up + high + 0.06], DARK);
    kit.glow.face(row, z + up, [[0, 0], [wide, 0], [wide, high], [0, high]], [], [0.02, 0.05, 0.07]);
    kit.glow.face(row, z + up, at([[-0.42, 0], [0.42, 0], [0.37, 0.3], [0.13, 0.43], [-0.13, 0.43], [-0.37, 0.3]]), [], [0.045, 0.15, 0.19], 0.006);
    kit.glow.face(row, z + up, at([[0.2, 0.4], [0.3, 0.355], [-0.18, 0], [-0.32, 0]]), [], [0.5, 0.06, 0.12], 0.009);
    kit.glow.face(row, z + up, at([[-0.07, 0.36], [0.07, 0.36], [0.07, 0.52], [-0.07, 0.52]]), [], [0.18, 0.44, 0.5], 0.01);
    kit.glow.face(row, z + up, at(oval(0.64, 0.115, 0.155)), [], [0.24, 0.6, 0.66], 0.012);
    for (const s of [-1, 1]) { kit.glow.face(row, z + up, at([[s * 0.026 - 0.018, 0.27], [s * 0.026 + 0.018, 0.27], [s * 0.022 + 0.015, 0.4], [s * 0.022 - 0.015, 0.4]]), [], [0.85, 0.95, 0.95], 0.014); kit.glow.face(row, z + up, at([[s * 0.045 - 0.02, 0.655], [s * 0.045 + 0.02, 0.655], [s * 0.045 + 0.02, 0.668], [s * 0.045 - 0.02, 0.668]]), [], [0.02, 0.07, 0.09], 0.016); }
    kit.glow.face(row, z + up, at([[-0.035, 0.565], [0.035, 0.565], [0.035, 0.574], [-0.035, 0.574]]), [], [0.02, 0.07, 0.09], 0.016);
    for (let k = 1; k < 26; k += 1) kit.glow.face(row, z + up, [[0, high * k / 26], [wide, high * k / 26], [wide, high * k / 26 + 0.008], [0, high * k / 26 + 0.008]], [], [0.012, 0.03, 0.042], 0.02);
  },
  light: ({ put, half, t }) => { const up = t.size[1] ?? 3, wide = (t.size[2] ?? 0.3) / 2; put("trim", [-wide - 0.05, wide + 0.05], [-half - 0.05, half + 0.05], [up - 0.05, up], GREY(0.8)); put("glow", [-wide, wide], [-half, half], [up - 0.065, up - 0.05], GREY(1)); },
  inner_door: ({ put, half, t }) => { const high = t.size[1] ?? 2.1; put("wood", [0, 0.07], [-half - 0.12, half + 0.12], [0, high + 0.12], GREY(0.66)); put("wood", [0.05, 0.09], [-half, half], [0, high], GREY(1.02)); for (const [a, b] of [[0.2, 0.85], [1.05, high - 0.18]]) put("wood", [0.09, 0.105], [-half + 0.14, half - 0.14], [a, b], GREY(1.16)); put("metal", [0.09, 0.15], [half - 0.12, half - 0.07], [0.95, 1.05], GREY(1.2)); },
  low_table: ({ kit, t, z }) => { kit.wood.turned(t.at, z, [[0.3, 0], [0.3, 0.05], [0.08, 0.1], [0.08, 0.36], [t.wide / 2, 0.38], [t.wide / 2, 0.43], [0.001, 0.43]], GREY(1), 28); },
  terminal: ({ put }) => { put("wood", [-0.2, 0.2], [-0.3, 0.3], [0, 1], GREY(0.7)); put("paint", [-0.18, 0.18], [-0.28, 0.28], [1, 1.04], DARK); put("glow", [-0.15, 0.15], [-0.25, 0.25], [1.04, 1.044], [0.12, 0.5, 0.55]); },
};
