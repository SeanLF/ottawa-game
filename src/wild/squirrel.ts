import type { Shown } from "./draw";
import { between, type Him, lookOf, type Look } from "./flock.ts";
import { shapes } from "./loft.ts";
import { type Stem, stemAt } from "./trunk.ts";
import { eased, type Held, poseOf, type Stance } from "./pose.ts";
import table from "./wild.json" with { type: "json" };

type Pair = readonly number[];
type Luck = () => number;
export interface Tree {
  x: number;
  y: number;
  r: number;
}
/** `trees` gives the trunks near a place, `stem` how one of them bends, when that is known. */
export interface Woods {
  fits: (x: number, y: number) => boolean;
  height: (x: number, y: number) => number | null;
  trees: (x: number, y: number, room: number) => readonly Tree[];
  stem?: (tree: Tree) => Stem | null;
}
type Does = "hop" | "dig" | "sit" | "flee" | "up" | "tree" | "down";
/** `side`: where on the trunk it is. `high`: how far up. */
export interface Squirrel extends Shown {
  tail: Held["tail"];
  does: Does;
  until: number;
  goal: Pair;
  v: number;
  tree: Tree | null;
  stem: Stem | null;
  side: number;
  high: number;
  top: number;
  foot: number;
  still: number;
}
export const habits = { ...table.squirrels, looks: table.squirrels.looks as unknown as readonly Look[] };
export type Habits = typeof habits;

const TAU = Math.PI * 2,
  OUT = 0.012,
  /** A trunk over its foot, where nothing more is known of it. */ SLIM = 0.65,
  REACH = 0.18,
  TURNS = 9,
  QUARTER = Math.PI / 2,
  HOP = 0.05,
  WOBBLE = 0.2,
  ROUND = 2.2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const HELD: Held = { turns: [0, 0, 0], yaw: 0, pitch: 0, sit: 0, open: 0, tail: [0, 0, 0] };
const STANCES: Record<Does, Stance> = {
  hop: "walk",
  dig: "graze",
  sit: "rest",
  flee: "walk",
  up: "climb",
  tree: "stand",
  down: "climb",
};
/** Some of them round the trees of a place; none where there is no tree. */
export const drey = (
  h: Habits,
  { at, r }: { at: Pair; r: number },
  many: number,
  woods: Woods,
  luck: Luck,
): Squirrel[] => {
  const out: Squirrel[] = [];
  for (let k = 0; k < many * 12 && out.length < many; k += 1) {
    const a = luck() * TAU,
      d = Math.sqrt(luck()) * r,
      x = at[0] + Math.cos(a) * d,
      y = at[1] + Math.sin(a) * d,
      z = woods.height(x, y);
    if (z === null || !woods.fits(x, y) || !woods.trees(x, y, h.trees).length) continue;
    const { kind, coat, size } = lookOf(h.looks, luck());
    out.push({
      ...HELD,
      ...poseOf(kind, "stand"),
      kind,
      coat,
      x,
      y,
      z,
      face: luck() * TAU,
      size: between(size, luck),
      tint: 0.9 + luck() * 0.2,
      phase: 0,
      stride: 0,
      flap: 0,
      beat: 0,
      roll: 0,
      lean: 0,
      aloft: false,
      does: "dig",
      until: 0,
      goal: [x, y],
      v: 0,
      tree: null,
      stem: null,
      side: 0,
      high: 0,
      top: 0,
      foot: z,
      still: luck(),
    });
  }
  return out;
};
/** The tree it runs to: a near one, and rather one that does not lie past him. */
export const refuge = (
  trees: readonly Tree[],
  s: Pick<Squirrel, "x" | "y">,
  him: Pick<Him, "x" | "y">,
): Tree | null => {
  let best: Tree | null = null,
    least = Infinity;
  for (const t of trees) {
    const own = Math.hypot(t.x - s.x, t.y - s.y),
      his = Math.hypot(t.x - him.x, t.y - him.y),
      worth = own + Math.max(0, own - his) * ROUND;
    if (worth < least) {
      least = worth;
      best = t;
    }
  }
  return best;
};
/** Whether it still trusts him: a runner frightens it from farther off. */
const scared = ({ shy }: Habits, him: Him, far: number): boolean =>
  him.lift < shy.lift && far < (him.speed > shy.runs || (him.rides && him.speed > 1) ? shy.flees : shy.walks);

/** Up the trunk on the far side from him, a while up there, and down again head first. */
const climbs = (h: Habits, s: Squirrel, tree: Tree, dt: number, t: number, him: Him, far: number, luck: Luck): void => {
  const { pace } = h,
    { does } = s,
    moves = does !== "tree",
    hides = Math.atan2(tree.y - him.y, tree.x - him.x);
  if (does === "up") {
    s.high += pace.climb * dt;
    s.side += wrap(hides - s.side) * Math.min(1, dt * 1.6);
    if (s.high > s.top) {
      s.does = "tree";
      s.until = t + between(h.stays, luck);
    }
  } else if (does === "tree") {
    if (scared(h, him, far * 0.8)) s.until = Math.max(s.until, t + 3);
    if (t > s.until && far > h.back) s.does = "down";
  } else {
    s.high -= pace.climb * 0.6 * dt;
    if (scared(h, him, far)) s.does = "up";
    else if (s.high < 0.06) {
      Object.assign(s, {
        does: "hop",
        until: t + 3,
        lean: 0,
        tree: null,
        face: s.side,
        z: s.foot,
        goal: [tree.x + Math.cos(s.side) * (tree.r + 3), tree.y + Math.sin(s.side) * (tree.r + 3)],
      });
      return;
    }
  }
  const down = s.does === "down",
    trunk = s.stem ? stemAt(s.stem, s.high) : { x: 0, y: 0, r: tree.r * SLIM },
    out = trunk.r + OUT;
  Object.assign(s, {
    x: tree.x + trunk.x + Math.cos(s.side) * out,
    y: tree.y + trunk.y + Math.sin(s.side) * out,
    z: s.foot + s.high,
    face: down ? s.side : s.side + Math.PI,
    aloft: true,
    stride: moves ? 0.8 : 0,
  });
  s.lean = (s.lean ?? 0) + ((down ? -QUARTER : QUARTER) - (s.lean ?? 0)) * Math.min(1, dt * 12);
  s.phase += moves ? dt * TAU * 6 : 0;
  Object.assign(
    s,
    eased(
      s,
      { ...HELD, ...poseOf(s.kind, STANCES[s.does]), yaw: moves ? 0 : 0.7 * Math.sin(t * 0.9 + s.still * 30) },
      6,
      dt,
    ),
  );
};
/** One step: it digs, sits up with a nut, hops about, and runs up a trunk before anybody reaches it. `loud` is how far off a bang was. */
export const scurry = (
  h: Habits,
  s: Squirrel,
  dt: number,
  t: number,
  him: Him,
  folk: readonly { x: number; y: number }[],
  woods: Woods,
  luck: Luck,
  loud = Infinity,
): void => {
  const far = Math.hypot(s.x - him.x, s.y - him.y),
    ground = s.does === "hop" || s.does === "dig" || s.does === "sit",
    near = ground ? folk.find((p) => Math.hypot(p.x - s.x, p.y - s.y) < h.shy.folk) : undefined,
    { pace } = h;
  if (ground && (scared(h, him, far) || near || loud < h.shy.shot)) {
    s.tree = refuge(woods.trees(s.x, s.y, h.trees), s, near ?? him);
    s.does = s.tree ? "flee" : "hop";
    s.until = t + 8;
    if (!s.tree) {
      const a = Math.atan2(s.y - him.y, s.x - him.x);
      s.goal = [s.x + Math.cos(a) * 9, s.y + Math.sin(a) * 9];
    }
  }
  if (s.does === "flee" && s.tree) {
    const { x, y, r } = s.tree;
    s.goal = [x, y];
    if (Math.hypot(x - s.x, y - s.y) < r + REACH)
      Object.assign(s, {
        does: "up",
        side: Math.atan2(s.y - y, s.x - x),
        high: 0.05,
        stem: woods.stem?.(s.tree) ?? null,
        top: between(h.climbs, luck),
        foot: woods.height(s.x, s.y) ?? s.z,
        v: 0,
      });
    else if (t > s.until) Object.assign(s, { does: "dig", until: t + 2, tree: null });
  }
  if (s.tree && (s.does === "up" || s.does === "tree" || s.does === "down")) {
    climbs(h, s, s.tree, dt, t, him, far, luck);
    return;
  }
  if (s.does !== "flee" && t > s.until) {
    const all = Object.entries(h.does);
    let left = luck() * all.reduce((a, [, [share]]) => a + share, 0);
    const [does, [, least, most]] = all.find(([, [share]]) => (left -= share) <= 0) ?? all[0];
    s.does = does as Does;
    s.until = t + between([least, most], luck);
    if (s.does === "hop") {
      const [tr] = woods.trees(s.x, s.y, h.trees),
        a = luck() * TAU,
        d = 1.5 + luck() * h.roams,
        [cx, cy] = tr ? [tr.x, tr.y] : [s.x, s.y],
        goal: Pair = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      if (woods.fits(goal[0], goal[1])) s.goal = goal;
      else s.does = "sit";
    }
  }
  const runs = s.does === "flee",
    hold: Held = { ...HELD, ...poseOf(s.kind, STANCES[s.does]), sit: s.does === "sit" ? 1 : 0 },
    dx = s.goal[0] - s.x,
    dy = s.goal[1] - s.y,
    moves = (runs || s.does === "hop") && Math.hypot(dx, dy) > 0.2,
    want = moves ? (runs ? pace.flee : pace.hop * (Math.sin(t * 2.6 + s.still * 20) > -0.35 ? 1 : 0)) : 0;
  if (moves) {
    const turn = wrap(Math.atan2(dy, dx) - s.face);
    s.face += Math.max(-TURNS * dt, Math.min(TURNS * dt, turn));
  } else if (s.does === "hop") s.until = 0;
  s.v += (want - s.v) * Math.min(1, dt * 9);
  if (s.v > 0.03) {
    s.x += Math.cos(s.face) * s.v * dt;
    s.y += Math.sin(s.face) * s.v * dt;
    s.foot = woods.height(s.x, s.y) ?? s.foot;
    s.phase += (s.v * dt * TAU) / (shapes[s.kind].stride * s.size * (0.6 + s.v * 0.3));
  }
  const fast = Math.min(1, s.v / 1.2);
  Object.assign(s, { stride: fast, z: s.foot + HOP * fast * Math.max(0, Math.sin(s.phase)), lean: 0, aloft: false });
  hold.pitch += WOBBLE * fast * Math.cos(s.phase);
  if (s.does === "sit") hold.yaw = 0.5 * Math.sin(t * 1.1 + s.still * 40);
  if (s.does === "dig") hold.turns[1] += 0.18 * Math.sin(t * 9 + s.still * 20);
  Object.assign(s, eased(s, hold, runs ? 14 : 7, dt));
};
