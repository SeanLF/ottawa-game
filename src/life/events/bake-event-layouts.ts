import { readFileSync, writeFileSync } from "node:fs";
import { dice } from "../../base/core/hash-noise.ts";
import { pieceOf } from "../../base/design/festival.ts";
import placedFeet from "../../place/street/props/feet-1.json" with { type: "json" };
import type { EventRow } from "./event-schedule.ts";
import events from "./events.json" with { type: "json" };
import plinths from "./ice/snow-plinths.json" with { type: "json" };
import type { Laid } from "./layout-type.ts";
import { CELL, type Cell, cityAt } from "./offline-city-data.ts";
import type { Place } from "./party-guests.ts";

const rows = events as unknown as EventRow[];
const PLINTHS: Record<string, number[]> = plinths;
type GuestRow = [number, number, number, string, ...number[]];

const [kit, address, ...asked] = process.argv.slice(2),
  HOME = new URL("./layout-type.json", import.meta.url),
  city = cityAt(kit, address);
const ROOM: Record<string, number> = {
  stall: 2.3,
  stand: 2.9,
  table_feast: 1.35,
  stage: 7.4,
  tulips: 2.9,
  ...Object.fromEntries(Object.entries(plinths).map(([n, size]) => [`carved_${n}`, Math.hypot(...size) / 2 + 0.25])),
  carved_gate: 2.9,
  stall_blooms: 2.3,
  chair_cedar: 0.6,
  table_fire: 1.9,
  lit_gate: 0,
  lit_star: 1.6,
  lit_balls: 2.3,
  lit_tree: 2.2,
};
const RIBS = [-5.2, -3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9, 5.2].flatMap((a) => [-1.5, 0, 1.5].map((b) => [a, b]));
const SLIDES = Array.from({ length: 14 }, (_, k) => k * 3 - 4).flatMap((a) => [-8, -5, -2, 1, 4.5].map((b) => [a, b]));
const TUG = Array.from({ length: 15 }, (_, k) => k * 1.2 - 8.4).flatMap((a) => [-0.7, 0.7].map((b) => [a, b])),
  LINES: Record<string, [number[][], number]> = { snow_slides: [SLIDES, 2], tug_rope: [TUG, 0.6] };
const LIGHT: Record<string, [number, number]> = {
  ribs: [15, 0.7],
  stall: [7, 0.55],
  stand: [8, 0.55],
  lit_gate: [11, 0.6],
  lit_star: [12, 0.8],
  lit_balls: [11, 0.7],
  lit_tree: [15, 0.75],
};
const SORTS = ["stall", "stand", "ribs", "stage", "tulips"],
  sort = (model: string): string => {
    const piece = pieceOf(model);
    return piece && piece.family !== "carved" ? piece.family : (SORTS.find((s) => model.startsWith(s)) ?? model);
  },
  HUNG = ["lights", "bunting", "bunting_red"],
  RAD = Math.PI / 180;
const LENGTHS: Record<string, number[]> = Object.fromEntries(
  HUNG.map((n) => [
    n,
    Object.keys(placedFeet)
      .filter((k) => new RegExp(`^${n}_\\d+$`).test(k))
      .map((k) => Number(k.split("_").at(-1)))
      .sort((a, b) => a - b),
  ]),
);
const round = (v: number, n = 2): number => Number(v.toFixed(n)),
  span = (from: number, to: number, by: number): number[] =>
    Array.from({ length: Math.max(0, Math.ceil((to - from) / by - 1e-9)) }, (_, k) => from + k * by);
const crowd = (model: string, own: () => number): GuestRow[] => {
  const from = (a: number, b: number): number => a + (b - a) * own(),
    pick = <T>(list: readonly T[]): T => list[Math.floor(own() * list.length)],
    many = (a: number, b: number): number => a + Math.floor(own() * (b - a));
  if (model.startsWith("stage"))
    return [
      [-2.05, 0.2, 0, "sit", 0.9, 0.12],
      [-0.95, -2.45, 0, "stand", 0.9, 0.16],
      [-0.9, 1.87, 90, "sit", 0.9, 0.08],
      [1.3, 0, 0, "talk", 0.9, 0.22],
      [0.95, -1.45, 0, "stand", 0.9, 0.2],
      [0.95, 1.55, 0, "stand", 0.9, 0.18],
    ];
  if (model.startsWith("tulips"))
    return [1, -1].flatMap((s): GuestRow[] =>
      own() < 0.45
        ? [[s * from(1.7, 2.3), from(-2.6, 2.6), s > 0 ? 180 : 0, pick(["phone", "stand", "hear", "talk"])]]
        : [],
    );
  if (model === "carved_gate") return [[4.6, 0.7, 180, "phone"]];
  if (model === "carved_begun")
    return [
      [1.02, -0.32, 180, "carves"],
      [2.9, 0.7, 190, "hear"],
      [3.1, -0.9, 170, "phone"],
      [2.7, 1.6, 205, "stand"],
    ];
  if (model === "chair_cedar") return own() < 0.8 ? [[0, 0, 0, "sit"]] : [];
  if (model === "snow_slides") return [];
  if (model === "tug_rope")
    return [1, -1].flatMap((side): GuestRow[] =>
      [-5.4, -3.1, -1.2, 0.9, 2.8, 5.1].flatMap((along) =>
        own() < 0.7
          ? [
              [
                along + from(-0.5, 0.5),
                side * from(2.6, 3.4),
                side > 0 ? -90 : 90,
                pick(["stand", "hear", "phone", "talk", "stand"]),
              ],
            ]
          : [],
      ),
    );
  if (model.startsWith("ribs"))
    return [
      [1.05, -1.3, 0, "talk", 0.2, 0.03],
      [1.0, 0.5, 0, "stand", 0.2, 0.05],
      [0.95, 3.6, 0, "stand", 0.2, 0.05],
      ...(own() < 0.6 ? [[0.95, -3.7, 0, "stand", 0.2, 0.04]] : []),
      ...[-0.9, 0.9].flatMap((side): GuestRow[] =>
        Array.from(
          { length: many(3, 7) },
          (_, k): GuestRow => [
            3.4 + 0.8 * k,
            side + from(-0.18, 0.18),
            180 + from(-14, 14),
            k === 0 ? "talk" : pick(["hear", "stand", "phone", "talk"]),
          ],
        ),
      ),
      ...Array.from(
        { length: many(2, 5) },
        (): GuestRow => [
          from(6.0, 7.6),
          pick([-1, 1]) * from(2.2, 5.4),
          180 + from(-20, 20),
          pick(["phone", "stand", "talk"]),
        ],
      ),
    ] as GuestRow[];
  if (model.startsWith("stand"))
    return [
      [0.55, -0.9, 0, "talk"],
      [-0.95, 0.9, 0, "stand"],
      ...Array.from(
        { length: many(2, 6) },
        (_, k): GuestRow => [
          2.5 + 0.8 * k,
          -0.9 + from(-0.15, 0.15) + 0.12 * k,
          180,
          k === 0 ? "talk" : k % 3 ? "hear" : "phone",
        ],
      ),
    ];
  if (model === "table_feast")
    return [1, -1].flatMap((s) =>
      [-0.55, 0.05, 0.6].flatMap((along): GuestRow[] =>
        own() < 0.62 ? [[s * 0.7, along, s > 0 ? 180 : 0, "sit"]] : [],
      ),
    );
  if (model.startsWith("stall"))
    return [
      [-1.3, from(-0.8, 0.8), 0, "talk"],
      ...Array.from(
        { length: many(1, 5) },
        (_, k): GuestRow => [1.35 + 0.85 * k, from(-0.5, 0.5), 180, k === 0 ? "talk" : "hear"],
      ),
    ];
  if (model === "table_fire")
    return [0, 2.09, -2.09].flatMap((a): GuestRow[] =>
      own() < 0.75 ? [[1.2 * Math.cos(a), 1.2 * Math.sin(a), a / RAD + 180, "sit"]] : [],
    );
  if (model === "lit_gate")
    return [
      [6.2, -0.4, 180, "phone"],
      [-1.0, 0.45, 95, "talk"],
      [-1.0, -0.45, -95, "hear"],
    ];
  return Array.from({ length: many(3, 6) }, (_, k): GuestRow => {
    const a = k * 1.25 + from(-0.3, 0.3),
      far = ROOM[model] + 1.1;
    return [
      far * Math.cos(a),
      far * Math.sin(a),
      a / RAD + 180,
      ["stand", "phone", "hear", "talk", "stand"][k] ?? "stand",
    ];
  });
};
const laid = async (event: EventRow): Promise<Laid> => {
  const [[ax, ay], [bx, by]] = event.line,
    long = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / long,
    uy = (by - ay) / long,
    way = Math.atan2(uy, ux),
    own = dice(162 + event.id.length),
    from = (a: number, b: number): number => a + (b - a) * own();
  const out = (s: number, t: number): [number, number] => [ax + ux * s - uy * t, ay + uy * s + ux * t],
    back = (x: number, y: number): [number, number] => [(x - ax) * ux + (y - ay) * uy, (y - ay) * ux - (x - ax) * uy],
    cells = new Set(
      span(-40, long + 40, 20).flatMap((s) =>
        [-60, -30, 0, 30, 60].map((t) =>
          out(s, t)
            .map((v) => Math.floor(v / CELL))
            .join(),
        ),
      ),
    );
  const walls: [number, number, number, number][] = [],
    ground: Record<string, Cell> = {},
    posts: number[][] = event.free.map(([x, y, r]) => [...back(x, y), r]);
  for (const cell of cells) {
    const [ci, cj] = cell.split(",").map(Number),
      own = await city.cell(ci, cj);
    walls.push(
      ...own.walls.map(([x0, y0, x1, y1]): [number, number, number, number] => {
        const a = back(x0, y0),
          b = back(x1, y1);
        return [a[0], a[1], b[0], b[1]];
      }),
    );
    posts.push(...own.posts.map(([x, y, r]) => [...back(x, y), r]));
    ground[cell] = own;
  }
  posts.push(...city.placed.map(([x, y, r]) => [...back(x, y), r]));
  const near = posts.filter(([s, t]) => s > -30 && s < long + 60 && Math.abs(t) < 90);
  const grass = (s: number, t: number): boolean => {
    const [x, y] = out(s, t),
      g = ground[[x, y].map((v) => Math.floor(v / CELL)).join()];
    if (!g) return false;
    const [r, green, house] = g.paved(x, y);
    return r < 128 && green < 128 && house < 128 && g.drive(x, y)[0] < 128;
  };
  const lies = (s: number, t: number, r: number, paved: boolean): boolean =>
    !event.grass ||
    paved ||
    [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ].every(([a, b]) => grass(s + a, t + b));
  const hits = (s: number, t: number, side: number): number =>
    Math.min(
      ...walls.map(([s0, t0, s1, t1]) => {
        if ((s0 - s) * (s1 - s) > 0 || Math.abs(s1 - s0) <= 1e-6) return Infinity;
        const at = t0 + ((t1 - t0) * (s - s0)) / (s1 - s0) - t;
        return at * side > 0 ? Math.abs(at) : Infinity;
      }),
    );
  const walled = (s: number, t: number): number =>
    Math.min(
      9,
      ...walls.map(([s0, t0, s1, t1]) => {
        const ds = s1 - s0,
          dt = t1 - t0,
          u = Math.max(0, Math.min(1, ((s - s0) * ds + (t - t0) * dt) / (ds * ds + dt * dt || 1)));
        return Math.hypot(s - s0 - ds * u, t - t0 - dt * u);
      }),
    );
  const housed = (s: number, t: number): boolean => {
    const [x, y] = out(s, t);
    return ground[[x, y].map((v) => Math.floor(v / CELL)).join()]?.house(x, y) ?? true;
  };
  const clear = (s: number, t: number, r: number, paved = false): boolean =>
    !housed(s, t) &&
    near.every(([a, b, q]) => Math.hypot(s - a, t - b) > r + q) &&
    walled(s, t) > r + 0.9 &&
    lies(s, t, r, paved);
  const wears = (team: number | null): number[] => {
      const one = team ?? (event.shirts && own() < 0.75 ? Math.floor(own() * event.shirts) : null);
      return one === null ? [] : [one];
    },
    place = (row: (string | number)[]): Place => {
      const x = Number(row[0]),
        y = Number(row[1]),
        face = Number(row[2]),
        does = String(row[3]),
        lift = row[4] === undefined ? undefined : Number(row[4]),
        sway = row[5] === undefined ? undefined : Number(row[5]),
        teamId = row[6] === undefined ? undefined : Number(row[6]),
        guide = row[7] === undefined ? undefined : Number(row[7]);
      if (guide !== undefined) return [x, y, face, does, lift ?? 0, sway ?? 0, teamId ?? 0, guide as 1];
      if (teamId !== undefined) return [x, y, face, does, lift ?? 0, sway ?? 0, teamId];
      if (sway !== undefined) return [x, y, face, does, lift ?? 0, sway];
      if (lift !== undefined) return [x, y, face, does, lift];
      return [x, y, face, does];
    },
    dressed = (row: (string | number)[], team: number | null = null): Place => {
      const shirt = wears(team);
      return place(shirt.length ? [...row, ...[0, 0].slice(row.length - 4), ...shirt] : row);
    };
  const pieces: Laid["pieces"] = [],
    people: Place[] = [],
    lights: Laid["lights"] = event.carpets.map(([a, b, power]): Laid["lights"][number] => {
      const [x, y] = out((a + b) / 2, 0);
      return [round(x), round(y), round(way, 4), round(b - a, 1), event.half * 2 + 1, power];
    }),
    flags: [number, number][] = [];
  for (const piece of event.pieces) {
    if ("from" in piece && HUNG.includes(piece.model)) {
      const { model } = piece;
      span(piece.from, piece.to, piece.every).forEach((s, k) => {
        const lean = piece.tilt * RAD * (k % 2 ? 1 : -1),
          left = hits(s + Math.tan(lean) * 8, 0, 1),
          right = hits(s - Math.tan(lean) * 8, 0, -1),
          wide = (left + right) / Math.cos(lean),
          fit = LENGTHS[model].filter((n) => wide - 1.3 < n && n <= wide + 0.3).at(-1);
        if (!fit) {
          console.log(event.id, `no ${model} at`, s, "the street is", round(wide, 1), "wide");
          return;
        }
        const [x, y] = out(s, (left - right) / 2);
        pieces.push([`${model}_${fit}`, round(x), round(y), round(way + lean, 4), [round(wide / fit, 3), 1, 1]]);
      });
    } else if ("flags" in piece) {
      const [[s0, t0], [s1, t1]] = piece.flags,
        far = Math.hypot(s1 - s0, t1 - t0);
      for (const u of span(0, far + 0.01, piece.every)) {
        const s = s0 + ((s1 - s0) * u) / far,
          t = t0 + ((t1 - t0) * u) / far,
          at = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1]
            .map((d) => [s + (d * (s1 - s0)) / far, t + (d * (t1 - t0)) / far])
            .find(([a, b]) => clear(a, b, 0.45));
        if (!at) {
          console.log(event.id, "no room for a flag at", round(s), round(t));
          continue;
        }
        near.push([...at, 0.2]);
        const flag = out(at[0], at[1]);
        flags.push([round(flag[0]), round(flag[1])]);
      }
    } else if ("crowd" in piece) {
      for (let k = 0; k < piece.crowd; k += 1) {
        const s = from(piece.between[0], piece.between[1]),
          t = (piece.aside ?? 0) + from(-piece.half, piece.half),
          turn = piece.mingles ? own() * Math.PI * 2 : way + Math.PI + from(-0.25, 0.25),
          does =
            (piece.lively
              ? ["dances", "grooves", "sways", "dances", "stand", "phone"]
              : ["stand", "stand", "hear", "talk", "phone", "stand"])[Math.floor(own() * (piece.lively ? 6 : 5))] ??
            "stand",
          sway = round(from(0.03, 0.12));
        if (clear(s, t, 0.35, piece.paved) && (!piece.leaves || Math.abs(t) > piece.leaves)) {
          near.push([s, t, 0.35]);
          people.push(
            dressed([
              ...out(s, t).map((v) => round(v)),
              round(turn, 3),
              does,
              0,
              piece.mingles || piece.lively ? 0 : sway,
            ]),
          );
        }
      }
    } else if ("band" in piece) {
      const [x, y] = out(piece.band[0], piece.band[1]);
      for (const [ahead, left, turn, does, ...more] of crowd("stage", own))
        people.push(
          place([
            round(x + ux * ahead - uy * left),
            round(y + uy * ahead + ux * left),
            round(way + turn * RAD, 3),
            does,
            ...more,
          ]),
        );
    } else if ("group" in piece) {
      const [s0, t0] = piece.at,
        room = (s: number, t: number): boolean => clear(s, t, 0.4);
      const mid = span(-6, 6.1, 1)
        .flatMap((a) => span(-4, 4.1, 1).map((b) => [s0 + a, t0 + b]))
        .sort((a, b) => Math.hypot(a[0] - s0, a[1] - t0) - Math.hypot(b[0] - s0, b[1] - t0))
        .find(([s, t]) => clear(s, t, 2.6));
      if (!mid) {
        console.log(event.id, "no room for a group at", piece.at);
        continue;
      }
      const looks = own() * Math.PI * 2,
        at = (a: number, r: number): [number, number] => [mid[0] + Math.cos(a) * r, mid[1] + Math.sin(a) * r];
      const middle = out(mid[0], mid[1]);
      people.push([round(middle[0]), round(middle[1]), round(looks + way, 3), "waves", 0, 0, piece.team, 1]);
      for (let k = 0; k < piece.group; k += 1) {
        const a = looks + (k / (piece.group - 1) - 0.5) * 4.6 + from(-0.12, 0.12),
          [s, t] = at(a, k % 2 ? 2.5 + from(0, 0.3) : 1.6 + from(0, 0.2));
        if (room(s, t)) {
          const here = out(s, t);
          people.push([
            round(here[0]),
            round(here[1]),
            round(a + Math.PI + way + from(-0.3, 0.3), 3),
            ["hear", "stand", "talk", "hear", "phone", "stand"][k % 6] ?? "stand",
            0,
            0,
            piece.team,
          ]);
        }
      }
      near.push([...mid, 3.0]);
    } else if ("rows" in piece) {
      const { model } = piece;
      for (const s of piece.rows)
        for (let k = 0; k < piece.seats; k += 1) {
          const flat = (k - (piece.seats - 1) / 2) * piece.every,
            t = flat + (flat > 0 ? 0.6 : -0.6),
            at = s - Math.abs(t) * 0.12;
          if (!clear(at, t, ROOM[model] - 0.25)) continue;
          const [x, y] = out(at, t),
            face = way + piece.face * RAD + 2.2 * RAD * t;
          near.push([at, t, 0.5]);
          pieces.push([model, round(x), round(y), round(face, 4), 1]);
          people.push(...crowd(model, own).map((p): Place => [round(x), round(y), round(face, 3), p[3]]));
        }
    } else if ("at" in piece) {
      const { model } = piece,
        [s0, t0] = piece.at,
        kind = sort(model),
        room = ROOM[kind],
        ribs = kind === "ribs" || kind in LINES,
        gate = model === "lit_gate",
        feet = kind in LINES ? LINES[kind][0] : ribs ? RIBS : placedFeet.lit_gate,
        moves = span(-12, 12.1, 0.5)
          .flatMap((a) => span(-3, 3.1, 0.5).map((b) => [a, b]))
          .sort((a, b) => Math.hypot(a[0], 2 * a[1]) - Math.hypot(b[0], 2 * b[1]));
      const green = (s: number, t: number): boolean =>
        [-3.2, -1.6, 0, 1.6, 3.2].every((a) =>
          [-1.4, 0, 1.4].every((b) => {
            const [x, y] = out(s + a, t + b);
            return Math.max(...ground[[x, y].map((v) => Math.floor(v / CELL)).join()].paved(x, y)) < 129;
          }),
        );
      const found = moves
        .map(([a, b]) => [s0 + a, t0 + b])
        .find(([s, t]) =>
          ribs
            ? feet.every(([a, b]) => clear(s + a, t + b, 0.8))
            : gate
              ? feet.every(([a, b]) => clear(s + a, t + b, 0.2)) && [-3, 0, 3].every((a) => clear(s + a, t, 0.6))
              : clear(s, t, room) && (kind !== "tulips" || green(s, t)),
        );
      if (!found) {
        console.log(event.id, "no room for", model, piece.at);
        continue;
      }
      const [s, t] = found,
        face = way + piece.face * RAD,
        [x, y] = out(s, t),
        mine = near.length;
      near.push(
        ...(ribs
          ? feet.map(([a, b]) => [s + a, t + b, LINES[kind]?.[1] ?? 0.9])
          : gate
            ? feet.map(([a, b, r]) => [s + a, t + b, r])
            : [[s, t, room]]),
      );
      pieces.push([model, round(x), round(y), round(face, 4), 1]);
      if (kind in LIGHT) {
        const [size, power] = LIGHT[kind];
        lights.push([round(x), round(y), round(face, 4), size, size, power]);
      }
      const ice = PLINTHS[model.replace("carved_", "")];
      if (ice) lights.push([round(x), round(y), round(face, 4), ice[0] + 6, ice[1] + 6, 0.7, 1]);
      for (const [ahead, left, turn, does, ...more] of crowd(model, own)) {
        const px = x + Math.cos(face) * ahead - Math.sin(face) * left,
          py = y + Math.sin(face) * ahead + Math.cos(face) * left,
          [ps, pt] = back(px, py);
        if (
          more.length ||
          does === "sit" ||
          ahead < 0 ||
          near.every(([a, b, q], k) => k >= mine || Math.hypot(ps - a, pt - b) > q + 0.25)
        )
          people.push(
            more.length
              ? place([round(px), round(py), round(face + turn * RAD, 3), does, ...more])
              : dressed([round(px), round(py), round(face + turn * RAD, 3), does]),
          );
      }
    }
  }
  return { pieces, people, lights, ...(flags.length && { flags }) };
};
const had: Record<string, Laid> = JSON.parse(readFileSync(HOME, "utf8")),
  all: Record<string, Laid> = {};
for (const e of rows) {
  all[e.id] = asked.includes(e.id) ? await laid(e) : had[e.id];
  if (asked.includes(e.id))
    console.log(e.id, Object.fromEntries(Object.entries(all[e.id]).map(([n, v]) => [n, v.length])));
  if (!all[e.id]) throw new Error(`${e.id} was never laid out: name it`);
}
const list = (rows: unknown[]): string =>
  `[\n      ${rows.map((r) => JSON.stringify(r).replaceAll(",", ", ")).join(",\n      ")}\n    ]`;
writeFileSync(
  HOME,
  `{\n  ${Object.entries(all)
    .map(
      ([id, e]) =>
        `"${id}": {\n    ${Object.entries(e)
          .map(([n, v]) => `"${n}": ${v.length ? list(v) : "[]"}`)
          .join(",\n    ")}\n  }`,
    )
    .join(",\n  ")}\n}\n`,
);
