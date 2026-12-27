import * as THREE from "three";
import { note } from "../../chrome/view";
import type { Company } from "../../people/bodies";
import { lots, me } from "../../core/core";
import { type Aboard, banks, type Seat } from "../../seats/places.ts";
import type { Person } from "../party";
import { hauls } from "./hauls.ts";
import { PULLS } from "./lesson.ts";
import { begins, next, pulls, spotOf, TUG } from "./match.ts";

const PEOPLE = 95,
  TEAMS = [4, 1] as const,
  SIDES = [1, -1] as const,
  LONG = 8.8,
  /** After the last pair of hands the rope hangs down to the grass. */ HANGS = [7.2, 8.2],
  THICK = 0.016,
  /** His own place, with room enough that the last head is not before his eyes. */ LAST = TUG.side + 0.4,
  RED = [0.62, 0.03, 0.03],
  HEMP = [0.55, 0.42, 0.25],
  CHALK = [0.82, 0.82, 0.78],
  SEAT = 0.45,
  STEPS = 40;
type Ground = (x: number, y: number) => number | null;
type Guests = {
  person: (place: [number, number, number, string, number, number, number], red: boolean) => Person;
  put: (p: Person) => void;
};
const high = (along: number): number =>
  THICK + (TUG.high - THICK) * (1 - THREE.MathUtils.smoothstep(Math.abs(along), HANGS[0], HANGS[1]));
/** A tube along the rope as the lawn lies under it, with a red cloth in the middle; the lines on the grass that decide it are drawn the same way. */
const rope = (z: (along: number) => number): THREE.BufferGeometry => {
  const line = new THREE.CatmullRomCurve3(
      Array.from({ length: STEPS + 1 }, (_, k) => {
        const a = -LONG + (2 * LONG * k) / STEPS;
        return new THREE.Vector3(a, z(a) + high(a), 0);
      }),
    ),
    g = new THREE.TubeGeometry(line, STEPS * 4, THICK, 6),
    at = g.attributes.position,
    tone: number[] = [];
  for (let k = 0; k < at.count; k += 1) {
    const x = at.getX(k),
      cloth = Math.abs(x) < 0.09;
    if (cloth) {
      const y = z(x) + high(x);
      at.setXYZ(k, x, y + (at.getY(k) - y) * 1.9, at.getZ(k) * 1.9);
    }
    tone.push(...(cloth ? RED : HEMP.map((c) => c * (0.85 + 0.3 * Math.abs(Math.sin(x * 60))))));
  }
  return g.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
};
const marks = (z: (along: number, aside: number) => number): THREE.BufferGeometry => {
  const at: number[] = [],
    index: number[] = [];
  for (const x of [-TUG.lines, 0, TUG.lines])
    for (let k = 0; k <= 8; k += 1) {
      const s = -1.6 + 0.4 * k,
        o = at.length / 3;
      for (const e of [-0.05, 0.05]) at.push(x + e, z(x + e, s) + 0.025, -s);
      if (k < 8) index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      at.flatMap((_, k) => (k % 3 ? [] : CHALK)),
      3,
    ),
  );
};
/** Two teams at one rope, again and again. There is a place free at each end: he takes it like a seat and pulls with the other key. */
export const tug = (
  scene: THREE.Object3D,
  [x0, y0, turn]: readonly [number, number, number],
  ground: Ground,
  folk: Company,
  guests: Guests,
) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    out = (along: number, aside: number): [number, number] => [x0 + c * along - s * aside, y0 + s * along + c * aside],
    floor = ground(x0, y0);
  if (floor === null) return null;
  const chance = lots(907),
    m = begins(chance),
    z = (along: number, aside = 0): number => ground(...out(along, aside)) ?? floor,
    paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    group = new THREE.Group(),
    line = new THREE.Mesh(rope(z), paint),
    chalk = new THREE.Mesh(marks(z), paint);
  Object.assign(line, { name: "tug rope", castShadow: true });
  Object.assign(chalk, { name: "tug lines", receiveShadow: true });
  group.add(line, chalk);
  group.rotation.y = turn;
  group.position.set(x0, 0, -y0);
  scene.add(group);
  folk.learn(PULLS.lesson).catch((e: unknown) => {
    console.warn("nobody pulls", String(e));
  });
  const teams = SIDES.map((side, t) =>
    Array.from({ length: TUG.side }, (_, k) => ({
      side,
      k,
      p: guests.person(
        [...out(spotOf(side, k, 0), 0), turn + (side > 0 ? Math.PI : 0), "stand", 0, 0, TEAMS[t]],
        false,
      ),
    })),
  ).flat();
  let on: 1 | -1 | 0 = 0,
    told = "",
    last = 0;
  /** Everybody stands beside the rope, by turns on this side of it and on that. */
  const place = (side: 1 | -1, k: number): { along: number; aside: number } => ({
    along: spotOf(side, k, m.at),
    aside: (k > TUG.side ? side : k % 2 ? 1 : -1) * TUG.aside,
  });
  const seats = SIDES.map((side): Seat => {
    const seat: Seat = { x: x0, y: y0, z: floor + SEAT, face: turn + (side > 0 ? Math.PI : 0) },
      here: Aboard = {
        says: "Pull along",
        leaves: "Let go",
        ringing: "Pull",
        gone: false,
        stands: true,
        camera: "walk",
        what: "rope",
        step: { x: 0, y: 0 },
        mid: { x: 0, y: 0 },
        side: 1,
        floor,
        road: floor,
        dx: c,
        dy: s,
        v: 0,
        goes: () => {
          on = side;
          last = 0;
          moves();
        },
        rings: () => {
          pulls(m);
        },
        land: () => {
          const { along, aside } = place(side, LAST),
            [x, y] = out(along + side * 0.4, aside * 3);
          return { x, y, z: ground(x, y) ?? floor };
        },
      },
      moves = (): void => {
        const { along, aside } = place(side, LAST),
          [x, y] = out(along, aside),
          low = ground(x, y) ?? floor;
        Object.assign(seat, { x, y, z: low + SEAT });
        Object.assign(here, { step: { x, y }, mid: { x, y }, floor: low, road: low });
      };
    seat.on = here;
    moves();
    return Object.assign(seat, { moves });
  }) as (Seat & { moves: () => void })[];
  let open = false;
  banks.set(`tug ${x0} ${y0}`, {
    near: (x, y) => (open && m.phase !== "won" ? seats.filter((q) => Math.hypot(q.x - x, q.y - y) < 1.8) : []),
  });
  /** The one line that he needs, and who won. */
  const tells = (): void => {
    const now = !on
      ? ""
      : m.phase === "won"
        ? m.winner === on
          ? "Your side wins"
          : "The other side wins"
        : m.phase === "ready"
          ? "Hold on tight"
          : "";
    if (now !== told && now) note({ symbol: "", says: now }, 2600);
    told = now;
  };
  return {
    /** `there`: the rope lies there, `out`: the people are there. */
    step: (dt: number, there: boolean, people: boolean): void => {
      const far = Math.hypot(x0 - me.x, y0 - me.y);
      group.visible = there && far < 260;
      open = there && people && far < 40;
      for (const q of seats) if (q.on) q.on.gone = !(there && people);
      if (!group.visible || !people || far > PEOPLE + 20) {
        if (on) hauls.now = null;
        on = 0;
        line.position.set(0, -TUG.high + THICK, 0);
        return;
      }
      if (on && (last += dt) > 0.3) {
        on = 0;
        hauls.now = null;
      }
      next(m, on, Math.min(dt, 0.1), chance);
      tells();
      const lies = m.phase === "won" ? Math.min(1, m.t / 0.5) : m.phase === "ready" ? Math.max(0, 1 - m.t / 1.5) : 0;
      if (on && lies > 0.4) hauls.now = null;
      else if (on) {
        const act = m.phase === "pulls" ? "pull" : "hold",
          { frames, fps } = PULLS.acts[`tug-${act}-l`];
        hauls.now = { act, u: (m.t * fps) / frames };
      }
      line.position.set(m.at, (THICK - TUG.high) * lies * lies, 0);
      for (const q of seats) q.moves();
      for (const { side, k, p } of teams) {
        const { along, aside } = place(side, k),
          [x, y] = out(along, aside),
          /** The rope is at his left when he looks along it from the one side of it. */ hand =
            aside * side > 0 ? "l" : "r";
        Object.assign(p, {
          x,
          y,
          z: ground(x, y),
          does:
            m.phase === "pulls"
              ? `tug-pull-${hand}`
              : m.phase === "won"
                ? m.winner === side
                  ? k % 2
                    ? "dances"
                    : "grooves"
                  : "stand"
                : lies > 0.4
                  ? "stand"
                  : `tug-hold-${hand}`,
        });
        guests.put(p);
        /** A team leans back together, and the other one a moment later. */
        if (p.now.startsWith("tug-pull")) p.act[3] = side > 0 ? 0 : p.act[1] / 2;
      }
    },
  };
};
