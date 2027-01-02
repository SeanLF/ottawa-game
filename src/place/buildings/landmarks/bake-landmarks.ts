// @ts-nocheck
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { told as seen } from "../houses/taught-houses.ts";
import { aberdeen } from "./aberdeen.ts";
import { ADISOKE_CLEARS, ADISOKE_EDGES, ADISOKE_WALLS, adisoke } from "./adisoke.ts";
import { arts } from "./arts-centre.ts";
import {
  CORNERS,
  dufferin,
  LOWER,
  LOWER_EDGES,
  sappers,
  TERRACE,
  TERRACE_EDGES,
  UPPER,
  UPPER_EDGES,
} from "./bridges.ts";
import buildings from "./buildings.json" with { type: "json" };
import { cauldron } from "./cauldron.ts";
import { DIAL, FOOT as HILL, TOWER, TOWER_WALLS, victoria } from "./centre-block.ts";
import { CHIMNEYS, CLIFF_CLEARS, CLIFF_DECKS, CLIFF_EDGES, cliff } from "./cliff-wall.ts";
import { COLLEGE, COLLEGE_EDGES, COLLEGE_WALLS, college } from "./college.ts";
import { COUNTY, court, gaol, LEVEL, PORCH, RAMPART, STEPS } from "./county-courthouse.ts";
import { word } from "./extruded-text.ts";
import { PLACE as FOLLY_PLACE, WALLS as FOLLY_WALLS, folly } from "./follies.ts";
import { covers, edges, wallsOf } from "./footprint-shapes.ts";
import { forecourt } from "./forecourt.ts";
import { BASE, garage } from "./garage.ts";
import { holocaust, WALLS as STAR } from "./holocaust.ts";
import { CLEARS, DECKS, EDGES, kiweki, PLACES } from "./kiweki.ts";
import { LOCK_OFFICE, LOCK_OFFICE_WALLS, lockoffice } from "./lockoffice.ts";
import table from "./looks.json" with { type: "json" };
import { champlain, innini } from "./maccarthy.ts";
import { maman } from "./maman.ts";
import { marquee } from "./marquee.ts";
import { buttresses, coping, dressed, finish, greatWindow, stands } from "./masonry-parts.ts";
import { sheet, unit } from "./mesh-sheet.ts";
import { glbCount, lost } from "./missing-nodes.ts";
import { nature, queens } from "./nature-museum.ts";
import { navy, WALLS as SAIL } from "./navy.ts";
import { line, majestic, nest, planet, reclaim } from "./outdoor-sculptures.ts";
import { mill, SULPHITE_SMOKE, SULPHITE_WALLS, sulphite, VAPOUR } from "./paper-mill.ts";
import { WALLS as PEACE, peace } from "./peace.ts";
import { CLEARS as BESIDE, WALLS as LEGS, pidaban, DECKS as SPAN } from "./pidaban.ts";
import { FORMS, plaza } from "./plaza.ts";
import { CLOCK, office, PLACE, POST_WALLS } from "./postoffice.ts";
import { RAILWAY_WALLS, railway } from "./railway.ts";
import { WALLS as REFUGE, refuge } from "./refuge.ts";
import { FOOT, FRAME, RING as OFFICE, registry } from "./registry.ts";
import { rideau, RINGS as WINGS } from "./rideau.ts";
import {
  battlements,
  bays,
  doors,
  dormers,
  eaves,
  framed,
  letters,
  lined,
  mast,
  panel,
  porch,
  recess,
  slope,
  traced,
  vault,
} from "./roof-details.ts";
import { roofsOf } from "./roofs.ts";
import { SAWMILLS } from "./sawmill.ts";
import { atEaves, levelled } from "./scan-fitting.ts";
import { SHELTERS } from "./shelters.ts";
import { STATIONS } from "./stations.ts";
import { stewart } from "./stewart.ts";
import { archway, front, merged } from "./stonefront.ts";
import { tabaret } from "./tabaret.ts";
import { beast } from "./tenasco.ts";
import { TERMINAL_WALLS, terminal } from "./terminal.ts";
import { thunderhead } from "./thunderhead.ts";
import { veterans } from "./veterans.ts";
import { watchmen } from "./watchmen.ts";
import { DECKS as WELCOME_DECKS, WALLS as WELCOME_WALLS, welcome } from "./welcome.ts";
import { THROUGH, wing } from "./wing.ts";
import { WINGS_WALLS, wings } from "./wings.ts";

const live = `${process.argv[2]}/../web/src/place/buildings/landmarks/looks.json`;
if (existsSync(live) && JSON.parse(readFileSync(live)).version === table.version)
  throw new Error(`version ${table.version} is on the live page; raise it in looks.json first`);
const [grow, pattern] = process.argv.slice(2),
  only = pattern && new RegExp(pattern),
  SKIP = new Set([68588621, 68588664, 68665449, 68588388, 46016942, 1271833261, 68586146, 222839600]),
  DORMER = { every: 4.4, wide: 1.5, high: 1.7, above: 8 },
  CROWN = { every: 1.9, wide: 1.0, high: 0.75 };
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const all = JSON.parse(readFileSync(`${grow}/cache/parts/parts.json`));
const sizeOf = (ring) =>
  Math.abs(
    ring.reduce((s, p, k) => {
      const q = ring[(k + 1) % ring.length];
      return s + p[0] * q[1] - p[1] * q[0];
    }, 0),
  ) / 2;
const middle = (ring) => ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
const SHADE = [0.16, 0.165, 0.17];
const shaded = (s, part, { levels, out = 1.1, least = 3.6 }) =>
  part.ring.forEach((a, k) => {
    const b = part.ring[(k + 1) % part.ring.length],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    if (long > least)
      for (const z of levels)
        s.bar(
          [a[0] + (n[0] * out) / 2, a[1] + (n[1] * out) / 2, z],
          [b[0] + (n[0] * out) / 2, b[1] + (n[1] * out) / 2, z],
          out,
          "post",
          [0, 0, 1],
          0.16,
          SHADE,
        );
  });
const colonnade = (s, part, row, DEEP, detail) => {
  const { side: want, every, gap, out, wide, high, beams, floor, banners, shades = [] } = row,
    sides = part.ring
      .map((a, k) => {
        const b = part.ring[(k + 1) % part.ring.length],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return { a, b, long, n: [(b[1] - a[1]) / long, (a[0] - b[0]) / long] };
      })
      .filter(({ n }) => n[0] * want[0] + n[1] * want[1] > 0.95)
      .sort((p, q) => q.long - p.long),
    { a, b, long, n } = sides[0],
    way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    count = Math.round(long / every),
    step = long / count,
    at = (u, d, z) => [a[0] + way[0] * u + n[0] * d, a[1] + way[1] * u + n[1] * d, z];
  for (let k = 0; k <= count; k += 1)
    for (const e of [-gap / 2, gap / 2]) {
      const u = Math.min(long, Math.max(0, k * step + e));
      s.bar(at(u, out, DEEP), at(u, out, high), wide, "post", [...n, 0]);
      s.bar(at(u, 0.1, DEEP), at(u, 0.1, high), wide * 0.8, "post", [...n, 0]);
      for (const z of [...beams, high - wide / 2])
        s.bar(at(u, 0, z), at(u, out, z), wide * 0.7, "post", [0, 0, 1], wide);
    }
  for (let k = 0; k <= count; k += 1)
    s.bar(
      at(Math.max(0, k * step - gap / 2), out, high - wide / 2),
      at(Math.min(long, k * step + gap / 2), out, high - wide / 2),
      wide * 0.8,
      "post",
      [0, 0, 1],
      wide,
    );
  const face = (Math.atan2(n[1], n[0]) * 180) / Math.PI,
    entrance = a[0] < b[0] ? count - 2 : 1,
    on = a[0] < b[0] ? -1 : 1,
    half = (step - gap - wide) / 2;
  for (let k = 0; k < count; k += 1)
    for (const z of shades)
      s.bar(
        at(k * step + gap / 2 + 0.3, 0.55, z),
        at((k + 1) * step - gap / 2 - 0.3, 0.55, z),
        1.0,
        "post",
        [0, 0, 1],
        0.12,
        SHADE,
      );
  banners.forEach(({ tone: c, foot, lines = [] }, k) => {
    const u = (entrance + on * k + 0.5) * step,
      d = out + 0.12,
      [z0, z1] = [6.6, 15.4],
      hang = (from, to, t) =>
        s.put(
          "solid",
          [at(u - half, d, from), at(u + half, d, from), at(u + half, d, to), at(u - half, d, to)],
          [...n, 0],
          [
            [0, 0, 2, 0],
            [2, 0, 2, 0],
            [2, 6, 2, 0],
            [0, 6, 2, 0],
          ],
          "cloth",
          t,
        );
    hang(z0, z0 + 2.2, foot);
    hang(z0 + 2.2, z1, c);
    if (detail)
      for (const [text, z] of lines)
        letters(
          s,
          { at: at(u, d, 0).slice(0, 2), face, from: z, tone: [0.1, 0.12, 0.12], look: "cloth", out: 0.03 },
          word(text, 0.34),
          false,
        );
  });
  const [f0, f1] = floor,
    deep = Math.min(...part.ring.map(([x, y]) => (x - a[0]) * n[0] + (y - a[1]) * n[1])),
    west = a[0] < b[0],
    z = (u) => (west ? f0 + (f1 - f0) * (u / long) : f1 + (f0 - f1) * (u / long)),
    p = [at(0, 0, z(0)), at(long, 0, z(long)), at(long, deep, z(long)), at(0, deep, z(0))];
  s.put(
    "solid",
    p,
    [0, 0, 1],
    [
      [0, 0, 0, 0],
      [long, 0, 0, 0],
      [long, -deep, 0, 0],
      [0, -deep, 0, 0],
    ],
    "floor",
  );
};

const crest = (s, roof, { above, look, tone }) => {
  const { rim, creases } = edges(roof);
  for (const { a, b } of [...rim, ...creases])
    if (a[2] > above && Math.abs(a[2] - b[2]) < 0.05)
      s.bar([a[0], a[1], a[2] + 0.2], [b[0], b[1], b[2] + 0.2], 0.12, look, [0, 0, 1], 0.45, tone);
};
const build = async (row, detail) => {
  const from = row.old
      ? row
      : row.base === undefined
        ? all.find((b) => b.own === row.own)
        : { base: row.base, parts: [] },
    own = row.parts ?? {},
    DEEP = row.deep ?? -4,
    tone = (look) => row.tones?.[look.split(":")[0]],
    flat = (p) => !p.shape || p.shape === "flat";
  const raw = [...from.parts, ...(row.more ?? []).map((p) => traced(framed(row.frame ?? 0, p)))].map((q, k) => ({
    ...q,
    ...(own[k] && framed(row.frame ?? 0, own[k])),
    drawn: k >= from.parts.length || own[k]?.height !== undefined,
  }));
  const parts = levelled(raw).map((p, k) => {
    const m = middle(p.ring),
      size = sizeOf(p.ring),
      slab = !p.wall && !p.roof,
      cluster = Boolean(row.posts) && slab && size < row.posts.most && p.ring.length === 4 && flat(p),
      high =
        p.height === undefined || (row.scan && k < from.parts.length && !own[k]?.height)
          ? Math.max(3.5, p.measured[1])
          : flat(p) && !cluster && p.wall === "stone" && Math.abs(p.measured[1] - p.height) < 5
            ? p.measured[1]
            : p.height;
    return {
      ...p,
      m,
      size,
      cluster,
      high,
      glass: p.wall === "glass" || (p.roof === "glass" && Boolean(p.min)) || cluster,
      box: [
        Math.min(...p.ring.map((q) => q[0])),
        Math.min(...p.ring.map((q) => q[1])),
        Math.max(...p.ring.map((q) => q[0])),
        Math.max(...p.ring.map((q) => q[1])),
      ],
    };
  });
  const roofs = row.old
      ? parts.map((p) => p.ready)
      : await roofsOf(`${grow}/cache/parts/osm2world-core-web.mjs`, parts),
    box = [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...parts.map((p) => p.box[k]))),
    ox = (box[0] + box[2]) / 2,
    oy = (box[1] + box[3]) / 2,
    s = sheet(ox, oy),
    bars = new Set();
  parts.forEach((p, k) => {
    p.roof3 = p.roof;
    p.roof = roofs[k];
  });
  for (const p of parts)
    if (p.cluster)
      p.outer = p.ring.some(([x, y], q) => {
        const [u, v] = p.ring[(q + 1) % 4],
          mx = (x + u) / 2,
          my = (y + v) / 2,
          long = Math.hypot(mx - p.m[0], my - p.m[1]),
          ex = mx + ((mx - p.m[0]) / long) * 0.4,
          ey = my + ((my - p.m[1]) / long) * 0.4;
        return !parts.some((o) => o !== p && o.glass && covers(o, ex, ey));
      });
  const bodies = parts.filter((p) => !p.outer);
  const faced = [],
    facade = detail ? row.front : undefined;
  const near = (q, w, r = 6) => Math.hypot(q.m[0] - w.x, q.m[1] - w.y) < r,
    inHall = (p) => row.hall && p.glass && near(p, row.hall, row.hall.reach) && p.size < 40,
    steel = (a, b) => {
      if (!detail) return;
      const key = [a, b]
        .map((p) => p.map((v) => Math.round(v * 5)).join())
        .sort()
        .join("|");
      if (bars.has(key) || Math.hypot(...a.map((v, q) => v - b[q])) < 0.3) return;
      bars.add(key);
      s.bar(a, b, 0.14, "steel");
    };
  parts.forEach((p) => {
    const floor = inHall(p) ? row.hall.floor : null,
      stone = p.look ?? table.walls[p.wall] ?? row.plain;
    if (p.cluster) {
      const top = p.high + row.posts.over,
        posts = p.ring.map(([x, y]) => [x + (p.m[0] - x) * 0.12, y + (p.m[1] - y) * 0.12]);
      posts.forEach(([x, y], q) => {
        const [u, v] = posts[(q + 1) % 4],
          way = unit([u - x, v - y, 0]);
        s.bar([x, y, DEEP], [x, y, top], row.posts.wide, "post", way);
        for (const z of [top - 0.35, ...(p.high < 19 ? [p.high * 0.55] : [])])
          s.bar([x, y, z], [u, v, z], row.posts.wide * 0.6, "post", [0, 0, 1], row.posts.wide);
      });
      if (p.outer) return;
    }
    for (const w of wallsOf(bodies, bodies.indexOf(p), DEEP)) {
      if (detail && p.edge) for (const e of p.edge) lined(s, w, e, tone(e.look));
      const open = (p.bays ?? []).find((q) => {
        const t = ((q.side + (row.frame ?? 0)) * Math.PI) / 180;
        return w.n[0] * Math.cos(t) + w.n[1] * Math.sin(t) > 0.9;
      });
      if (open) {
        bays(s, w, open.rows, {
          look: stone,
          tone: p.tone ?? tone(stone) ?? table.tones[stone.split(":")[0]],
          frame: row.frame,
          detail,
          mid: open.mid,
        });
        continue;
      }
      if (row.old) {
        older(s, w, p, row, detail);
        continue;
      }
      if (p.band && !p.glass) {
        recess(s, w, p.band, { wall: stone, tone: tone(stone), detail });
        continue;
      }
      if (!p.glass && facade) {
        faced.push(w);
        continue;
      }
      if (!p.glass) {
        const wing = (row.windows ?? []).some((q) => near(p, q) && (!q.north || w.n[1] > 0.3)),
          { stone: below, roof: above } = atEaves(p, w),
          cover = table.roofs[p.roof3] ?? row.cover ?? "flat",
          face = wing ? "windowed" : stone;
        if (below) s.wall("solid", below, face, p.tone ?? tone(face));
        if (above) s.wall("solid", above, cover, tone(cover));
        if (detail && (p.crown ?? row.crown) && flat(p))
          battlements(s, w, { ...CROWN, ...row.crown }, row.trim ?? stone, tone(row.trim ?? stone));
        continue;
      }
      const line = floor ?? p.decks?.[0] ?? (p.min ? -99 : 0.35);
      if (Math.min(...w.down) < line)
        s.wall(
          "solid",
          { ...w, a: [w.a[0], w.a[1], line], b: [w.b[0], w.b[1], line], down: w.down.map((v) => Math.min(v, line)) },
          row.plain,
          tone(row.plain),
        );
      const up = { ...w, down: w.down.map((v) => Math.max(v, line)) };
      if (Math.max(up.a[2] - up.down[0], up.b[2] - up.down[1]) < 0.05) continue;
      s.wall("glass", up, 1);
      steel([up.a[0], up.a[1], up.down[0]], up.a);
      steel([up.b[0], up.b[1], up.down[1]], up.b);
      if (Math.min(...up.down) > line) steel([up.a[0], up.a[1], up.down[0]], [up.b[0], up.b[1], up.down[1]]);
    }
    const clear = p.roof3 === "glass" || (p.glass && !p.roof3),
      { rim, creases } = edges(p.roof);
    if (row.old) {
      const over = row.cover;
      s.roof(
        "solid",
        p.tris,
        ["flat", "crenel", "none"].includes(p.kind) ? row.kit.plain : over,
        ["flat", "crenel", "none"].includes(p.kind) ? row.kit.trim : tone(over),
      );
      if (p.deck.length) s.roof("solid", p.deck, "flat");
      if (p.glassTop.length) s.roof("solid", p.glassTop, "curtain:3");
      if (detail && p.dormers)
        for (const e of eaves(bodies, p, 3.4, p.dormers.above))
          dormers(s, e, p.dormers, { wall: row.kit.plain, roof: over }, { wall: row.kit.tone, roof: tone(over) });
      return;
    }
    if (clear) {
      s.roof("glass", p.roof, 2);
      for (const e of [...rim, ...creases]) steel(e.a, e.b);
    } else {
      const over = table.roofs[p.roof3] ?? row.cover ?? "flat";
      s.roof("solid", p.roof, over, tone(over));
      if (detail && (row.dormers ?? p.dormers) && !p.min && over !== "flat")
        for (const e of eaves(bodies, p, 3.4, DORMER.above))
          dormers(
            s,
            e,
            { ...DORMER, ...row.dormers },
            { wall: row.dormers?.clad ? over : (facade?.look ?? stone), roof: over },
            { wall: row.dormers?.clad ? tone(over) : (facade?.trim ?? tone(stone)), roof: tone(over) },
          );
    }
    if (facade?.crest) crest(s, p.roof, facade.crest);
    for (const z of p.decks ?? [])
      s.roof(
        "solid",
        p.roof.map((t) => t.map(([x, y]) => [x, y, z])),
        "floor",
        tone("floor"),
      );
    if (floor !== null)
      s.put(
        "solid",
        p.ring.map(([x, y]) => [x, y, floor]),
        [0, 0, 1],
        p.ring.map(([x, y]) => [x, y, 0, 0]),
        "floor",
      );
  });
  for (const p of parts)
    if (p.cluster && inHall(p))
      s.put(
        "solid",
        p.ring.map(([x, y]) => [x, y, row.hall.floor]),
        [0, 0, 1],
        p.ring.map(([x, y]) => [x, y, 0, 0]),
        "floor",
      );
  for (const c of row.columns ?? []) {
    const { ring } = parts[c.part],
      seen = wallsOf(bodies, bodies.indexOf(parts[c.part]), DEEP).filter((w) => Math.min(...w.down) < 0.5);
    let left = c.every / 2;
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; left < long; left += c.every) {
        const x = a[0] + ((b[0] - a[0]) * left) / long,
          y = a[1] + ((b[1] - a[1]) * left) / long,
          w = seen.find((q) => {
            const t =
              ((x - q.a[0]) * (q.b[0] - q.a[0]) + (y - q.a[1]) * (q.b[1] - q.a[1])) /
              ((q.b[0] - q.a[0]) ** 2 + (q.b[1] - q.a[1]) ** 2);
            return t > 0 && t < 1 && Math.abs((x - q.a[0]) * q.n[0] + (y - q.a[1]) * q.n[1]) < 0.1;
          });
        if (w && !(c.side && w.n[0] * c.side[0] + w.n[1] * c.side[1] < 0.2))
          s.bar(
            [x + w.n[0] * c.out, y + w.n[1] * c.out, DEEP],
            [x + w.n[0] * c.out, y + w.n[1] * c.out, Math.max(w.a[2], w.b[2]) + (c.over ?? 0)],
            c.wide,
            c.look ?? row.plain,
            [...w.n, 0],
            c.deep ?? c.wide,
          );
      }
      left -= long;
    });
  }
  if (facade) {
    for (const w of merged(faced)) front(s, w, facade, row.doors ?? [], detail);
    if (facade.arch) archway(s, facade.arch, facade);
  }
  if (row.old) {
    finish(s, row, detail);
    if (row.old.porch) porch(s, row.old.porch, detail);
    if (row.old.shape === "marquee") marquee(s, frontOf(row.old), detail);
    for (const p of row.old.doors)
      doors(
        s,
        {
          ...p,
          tone: [0.16, 0.075, 0.035],
          look: "bronze",
          stone: row.kit.plain,
          rock: row.kit.trim,
          frame: 0.35,
          deep: 0.4,
        },
        detail,
      );
  }
  for (const p of row.panels ?? []) panel(s, framed(row.frame ?? 0, p));
  for (const p of row.doors ?? []) doors(s, framed(row.frame ?? 0, p), detail);
  for (const p of row.pillars ?? []) {
    const {
      at: [x, y],
      from,
      to,
      wide,
      tone: c,
    } = framed(row.frame ?? 0, p);
    s.bar([x, y, from], [x, y, to], wide, "steel", [1, 0, 0], wide, c);
  }
  for (const p of row.vaults ?? []) vault(s, framed(row.frame ?? 0, p), detail);
  for (const p of row.words ?? []) letters(s, framed(row.frame ?? 0, p), word(p.text, p.high), detail);
  for (const { a, b, wide, tall, look = "steel", tone: c } of row.bars ?? []) {
    const [p, q] = [a, b].map(([u, v, z]) => [...framed(row.frame ?? 0, { uv: [u, v] }).at, z]);
    s.bar(p, q, wide, look, [0, 0, 1], tall ?? wide, c);
  }
  for (const p of row.slopes ?? [])
    slope(
      s,
      p.points.map(([u, v, z]) => [...framed(row.frame ?? 0, { uv: [u, v] }).at, z]),
      p,
    );
  if (row.mast) mast(s, framed(row.frame ?? 0, row.mast));
  if (row.ramp)
    colonnade(
      s,
      parts.find((p) => near(p, row.ramp)),
      row.ramp,
      DEEP,
      detail,
    );
  for (const p of row.shades ?? [])
    shaded(
      s,
      parts.find((q) => near(q, p) && q.glass),
      p,
    );
  return {
    heap: s.heap,
    mark: {
      name: row.name,
      file: `kit/parts${table.version}-${row.file}`,
      x: +ox.toFixed(2),
      y: +oy.toFixed(2),
      z: +(from.base + (row.lift ?? 0)).toFixed(2),
      turn: 0,
      own: [row.own],
      r: +(Math.max(box[2] - box[0], box[3] - box[1]) / 2).toFixed(1),
      mx: +ox.toFixed(1),
      my: +oy.toFixed(1),
      levels: ["near", "far"],
      cities: row.cities,
      clears: row.clears,
      shops: row.shops ?? (row.old && row.old.style === "victorian-commercial" ? true : undefined),
    },
  };
};
const storeys = ({ floors, parts: [main] }, { eaves }) => {
  const n = Math.max(1, Math.round((floors * eaves) / main.eaves)),
    each = eaves / n;
  return each > 2.7 && each < 6.6 ? n : 0;
};
const older = (s, w, p, row, detail) => {
  const long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    gable = Math.abs(w.a[2] - w.b[2]) > 0.05,
    top = p.eaves,
    look = gable && row.kit.church ? row.kit.plain : p.look;
  const known = top + 1000 * storeys(row.old, p);
  s.put(
    "solid",
    [[w.a[0], w.a[1], w.down[0]], [w.b[0], w.b[1], w.down[1]], w.b, w.a],
    [...w.n, 0],
    [
      [0, w.down[0], long, known],
      [long, w.down[1], long, known],
      [long, w.b[2], long, known],
      [0, w.a[2], long, known],
    ],
    look,
    p.tone,
  );
  if (gable && row.kit.church && p.body === "nave" && w.b[2] - w.a[2] > 2 && w.b[2] > p.peak - 0.5) {
    const at = w.b.slice(0, 2),
      door = row.old.doors.filter((d) => Math.hypot(d.at[0] - at[0], d.at[1] - at[1]) < 5).map((d) => d.to + 1.3);
    greatWindow(
      s,
      { at, n: w.n, half: long, high: w.a[2], peak: w.b[2], low: Math.max(w.down[1] + 0.8, 2.5, ...door) },
      row.kit,
      detail,
    );
  }
  if (detail && row.buttress && !gable)
    buttresses(s, w, { look, plain: row.kit.plain, tone: p.tone, trim: row.kit.trim });
  if (detail && row.pilasters && !gable)
    buttresses(s, w, { look, plain: row.kit.plain, tone: row.kit.trim, trim: row.kit.trim, flat: true });
  if (detail)
    coping(s, w, {
      out: row.kit.church ? 0.3 : 0.45,
      tall: row.kit.church ? 0.35 : 0.6,
      look: row.kit.plain,
      trim: row.kit.trim,
    });
  if (detail && row.crown && !gable) battlements(s, w, CROWN, row.kit.plain, row.kit.trim);
};
const save = async (path, heaps) => {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)),
    buffer = doc.createBuffer(),
    scene = doc.createScene();
  let count = 0;
  for (const [name, heap, at = [0, 0, 0]] of heaps)
    for (const [kind, h] of Object.entries(heap)) {
      if (!h.index.length) continue;
      const p = doc.createPrimitive().setMaterial(doc.createMaterial(`parts_${kind}`).setDoubleSided(true)),
        acc = (type, array, norm = false) =>
          doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
      p.setAttribute("POSITION", acc("VEC3", new Float32Array(h.at)))
        .setAttribute("NORMAL", acc("VEC3", new Float32Array(h.up)))
        .setAttribute(
          "_WALL",
          acc(
            "VEC4",
            Float32Array.from(h.wall, (v) => Math.round(v * 64) / 64),
          ),
        )
        .setAttribute(
          "COLOR_0",
          acc(
            "VEC4",
            Uint16Array.from(h.tone, (v) => Math.round(Math.min(1, v) * 65535)),
            true,
          ),
        )
        .setIndices(acc("SCALAR", new Uint32Array(h.index)));
      scene.addChild(
        doc
          .createNode(name ?? kind)
          .setTranslation(at)
          .setMesh(doc.createMesh(name ? "" : kind).addPrimitive(p)),
      );
      count += h.index.length / 3;
    }
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16, quantizeColor: 16, quantizeGeneric: 16 }),
  );
  await io.write(path, doc);
  return `${count} triangles, ${Math.round(statSync(path).size / 1000)} kB`;
};
const rows = [];
const frontOf = ({ name, turn, parts: [{ ring, eaves }] }) => {
  const face = turn - 90,
    t = (face * Math.PI) / 180,
    sides = ring
      .map((a, k) => {
        const b = ring[(k + 1) % ring.length],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return {
          at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          wide: long,
          look: Math.abs(((b[1] - a[1]) * Math.cos(t) - (b[0] - a[0]) * Math.sin(t)) / long),
        };
      })
      .filter((q) => q.look > 0.9);
  const { at, wide } = sides.reduce((a, b) =>
    b.at[0] * Math.cos(t) + b.at[1] * Math.sin(t) > a.at[0] * Math.cos(t) + a.at[1] * Math.sin(t) ? b : a,
  );
  return { at, wide, face, high: eaves, name: name.split(" ")[0] };
};
const round = (x, y, r) =>
  Array.from({ length: 12 }, (_, k) =>
    [x + Math.cos((k / 6) * Math.PI) * r, y + Math.sin((k / 6) * Math.PI) * r].map((v) => +v.toFixed(2)),
  );
const fine = (rings) => rings.map((r) => r.map((p) => p.map((v) => +v.toFixed(2))));
const onMap = (ring, frame = FRAME) =>
  ring.map((p) =>
    frame
      .place(p)
      .slice(0, 2)
      .map((v) => +v.toFixed(2)),
  );
const work = (name, by, file, r, draw) => ({
  name,
  by,
  file,
  x: PLACES[file][0],
  y: PLACES[file][1],
  z: 0,
  r,
  clear: r + 0.6,
  walls: [round(PLACES[file][0], PLACES[file][1], r)],
  draw,
});
const THINGS = [
  {
    name: "Visitor Welcome Centre, 2019",
    by: "IBI Group / Moriyama & Teshima",
    file: "welcome",
    x: -305,
    y: 380,
    z: 0,
    r: 39,
    only: ["today"],
    walls: WELCOME_WALLS,
    decks: WELCOME_DECKS,
    draw: welcome,
  },
  {
    name: "Strathcona's Folly",
    by: "Stephen Brathwaite",
    file: "folly",
    x: FOLLY_PLACE[0],
    y: FOLLY_PLACE[1],
    z: 56.51,
    r: 10,
    clear: 0,
    walls: FOLLY_WALLS,
    felled: [],
    draw: folly,
  },
  {
    name: "Maman",
    by: "Louise Bourgeois",
    file: "maman",
    x: -34.93,
    y: 965.15,
    z: 65.1,
    r: 5,
    clear: 6,
    draw: (s, x, y, fine) => {
      for (const part of maman(fine)) s.mesh(part, x, y);
    },
  },
  {
    name: "Maple leaf cauldron",
    file: "cauldron",
    x: 411.6,
    y: 80.5,
    z: 68.55,
    r: 2.5,
    clear: 3,
    walls: [round(411.6, 80.5, 2.1)],
    fire: [3.45, 2.1],
    draw: cauldron,
  },
  {
    name: "City Hall car park",
    file: "garage",
    x: 402,
    y: 64,
    z: BASE,
    r: 16,
    clear: 0,
    draw: (s, x, y, fine) => garage(s, fine),
  },
  {
    name: "Ottawa airport terminal",
    file: "airport",
    x: 2198,
    y: -10951,
    z: 114.1,
    r: 270,
    own: [9545084],
    walls: TERMINAL_WALLS,
    draw: (s, x, y, fine) => terminal(s, fine),
  },
  {
    name: "Aberdeen Pavilion",
    by: "Moses C. Edey",
    file: "aberdeen",
    x: 1067.6,
    y: -2299.24,
    z: 65.16,
    r: 52,
    own: [68586146],
    only: ["today", "solarpunk", "cyberpunk"],
    draw: aberdeen,
  },
  {
    name: "Canadian Museum of Nature",
    by: "David Ewart",
    file: "nature",
    x: 623.6,
    y: -887.26,
    z: 71.07,
    r: 68,
    own: [222839600],
    only: ["today", "solarpunk", "cyberpunk"],
    draw: nature,
  },
  {
    file: "nature-lantern",
    x: 614.28,
    y: -870.99,
    z: 71.07,
    r: 12,
    only: ["today", "solarpunk", "cyberpunk"],
    outside: true,
    draw: queens,
  },
  {
    name: "Ottawa station",
    by: "John B. Parkin Associates",
    file: "railway",
    x: 3516.9,
    y: -495.3,
    z: 65.45,
    r: 80,
    walls: RAILWAY_WALLS,
    only: ["today", "solarpunk", "cyberpunk"],
    draw: railway,
  },
  {
    name: "Ādisōke",
    by: "Diamond Schmitt and KWC",
    file: "adisoke",
    x: -1033,
    y: -556,
    z: 0,
    r: 64,
    own: [1271833261],
    only: ["today", "solarpunk", "cyberpunk"],
    walls: ADISOKE_WALLS,
    clears: ADISOKE_CLEARS,
    edges: ADISOKE_EDGES,
    draw: adisoke,
  },
  {
    name: "Cliff Energy Centre",
    file: "cliff",
    x: -826,
    y: 100,
    z: 0,
    r: 78,
    own: [1282487454],
    only: ["today", "solarpunk", "cyberpunk"],
    walls: CHIMNEYS,
    clears: CLIFF_CLEARS,
    decks: CLIFF_DECKS,
    edges: CLIFF_EDGES,
    draw: cliff,
  },
  {
    name: "Steps of the Supreme Court",
    file: "supreme-court-steps",
    x: -673.06,
    y: 115,
    z: 70.12,
    r: 18,
    own: [953823790],
    draw: forecourt,
  },
  {
    name: "National Arts Centre",
    file: "national-arts-centre",
    x: 265,
    y: 279,
    z: 76.47,
    r: 100,
    own: [68588621],
    draw: arts,
  },
  {
    name: "Tabaret Hall",
    file: "tabaret",
    x: 808.95,
    y: 421.93,
    z: 69.78,
    r: 58,
    own: [68665449],
    felled: [
      [864.88, 387.76],
      [846.43, 416.32],
      [841.61, 418.31],
    ],
    draw: tabaret,
  },
  {
    name: "1 Stewart Street, University of Ottawa",
    file: "stewart",
    x: 736,
    y: 565,
    z: 68.6,
    r: 24,
    own: [211354756],
    draw: stewart,
  },
  {
    name: "City Registry Office",
    file: "registry",
    x: 574.9,
    y: 488.1,
    z: FOOT,
    r: 10,
    walls: [onMap(OFFICE)],
    draw: registry,
  },
  {
    name: "Rideau Registry",
    by: "Zeidler Architecture and NEUF",
    file: "rideau",
    x: 583,
    y: 474,
    z: FOOT,
    r: 46,
    own: [1426131178, 1426131179],
    cities: ["today"],
    walls: WINGS.map((ring) => onMap(ring)),
    draw: rideau,
  },
  {
    name: "Arts Court",
    file: "court",
    x: 628,
    y: 522,
    z: LEVEL,
    r: 44,
    own: [68588388],
    walls: STEPS.map((ring) => onMap(ring, COUNTY)),
    draw: court,
  },
  {
    name: "Carleton County Gaol",
    file: "gaol",
    x: 653,
    y: 478,
    z: LEVEL,
    r: 42,
    own: [46016942],
    walls: [...fine(RAMPART), onMap(PORCH, COUNTY)],
    draw: gaol,
  },
  {
    name: "Thunderhead",
    by: "Public City Architecture with Albert McLeod, Shawna Dempsey and Lorri Millan",
    file: "thunderhead",
    x: -1032.1,
    y: -85.2,
    z: 47.3,
    r: 7.4,
    clear: 4.2,
    walls: [round(-1032.1, -85.2, 3.6)],
    draw: thunderhead,
  },
  {
    name: "Bank of Canada Museum",
    by: "Perkins+Will",
    file: "museum",
    x: -418,
    y: 78,
    z: 72,
    r: 34,
    walls: [
      [
        [-450.6, 88.6],
        [-448.4, 86],
        [-424, 81],
        [-404.5, 77.9],
        [-418.4, 103.6],
        [-417.1, 106.9],
      ],
      FORMS.south,
      FORMS.east,
    ].map((r) => r.map(([a, b]) => [a, b])),
    draw: plaza,
  },
  {
    name: "The Three Watchmen",
    by: "James Hart (7idansuu)",
    file: "watchmen",
    x: -36.9,
    y: 911.3,
    z: 66.4,
    r: 1.2,
    clear: 1.2,
    walls: [round(-36.9, 911.3, 0.85)],
    draw: watchmen,
  },
  {
    name: "National Aboriginal Veterans Monument",
    file: "veterans",
    x: 292.8,
    y: 110.26,
    z: 0,
    r: 1.7,
    clear: 2.2,
    walls: [round(292.8, 110.26, 1.7)],
    draw: veterans,
  },
  {
    name: "Reconciliation, the Peacekeeping Monument",
    by: "Jack Harman, Richard Henriquez and Cornelia Hahn Oberlander",
    file: "peacekeeping",
    x: 12,
    y: 897,
    z: 66,
    r: 26,
    walls: fine(Object.values(PEACE)),
    draw: peace,
  },
  {
    name: "Memorial to the Victims of Communism",
    by: "Paul Raff Studio",
    file: "refuge",
    x: -968,
    y: -251,
    z: 60,
    r: 14,
    walls: fine(REFUGE),
    draw: refuge,
  },
  {
    name: "Royal Canadian Navy Monument",
    by: "Al McWilliams, Joost Bakker and Bruce Haden",
    file: "navy",
    x: -1064.8,
    y: 36.3,
    z: 45.1,
    r: 8,
    walls: fine(SAIL),
    draw: navy,
  },
  {
    name: "National Holocaust Monument",
    by: "Daniel Libeskind, Gail Lord, Claude Cormier, Edward Burtynsky and Doris Bergen",
    file: "holocaust",
    x: -1380,
    y: -400,
    z: 60,
    r: 48,
    walls: fine(STAR),
    draw: holocaust,
  },
  {
    name: "Kìwekì Point",
    by: "Patkau Architects and Janet Rosenberg & Studio",
    file: "kiweki",
    x: -375.9,
    y: 993.3,
    z: 0,
    r: 18,
    clears: CLEARS,
    decks: DECKS,
    edges: EDGES,
    draw: kiweki,
  },
  {
    name: "Pìdàban Footbridge",
    by: "Patkau Architects",
    file: "pidaban",
    x: -225,
    y: 888,
    z: 0,
    r: 25,
    clears: BESIDE,
    decks: SPAN,
    walls: LEGS,
    draw: pidaban,
  },
  ...[
    ["Moose", "moose", 0.9],
    ["Bear", "bear", 0.8],
    ["Thunder Bird", "thunderbird", 1],
    ["Grey Jay, Wisakedjak", "jay", 1],
    ["Otter", "otter", 1.1],
    ["Walleye", "walleye", 1.2],
    ["Beaver", "beaver", 1],
  ].map(([name, file, r]) => work(name, "John Tenasco (Algonquin)", file, r, beast(file))),
  work("Samuel de Champlain", "Hamilton MacCarthy", "champlain", 0.95, champlain),
  work("Kichi Zìbì Innini", "Hamilton MacCarthy", "innini", 1.2, innini),
  work("One Hundred Foot Line", "Roxy Paine", "line", 0.6, line),
  work("Black Nest", "Bill Vazan", "nest", 1.2, nest),
  work("Water Planet", "Bill Vazan", "planet", 1.4, planet),
  {
    ...work("Nature Will Reclaim You", "Nicholas Galanin (Tlingit and Unangax̂)", "reclaim", 2.6, reclaim),
    walls: undefined,
  },
  {
    ...work("Majestic", "Michel de Broin", "majestic", 4, majestic),
    walls: [
      [-1.65, -0.6],
      [-0.4, 1.8],
      [2.15, -1.5],
    ].map(([a, b]) => round(PLACES.majestic[0] + a, PLACES.majestic[1] + b, 0.4)),
  },
  {
    name: "National Gallery of Canada, curatorial wing",
    file: "gallery-wing",
    x: -232,
    y: 1056,
    z: 0,
    r: 50,
    own: [68588666, 264164470],
    through: THROUGH,
    draw: wing,
  },
  {
    name: "Kruger Products, once the paper mill of E. B. Eddy",
    file: "hull-mill",
    x: -975,
    y: 749,
    z: 0,
    r: 100,
    own: [68588683],
    vapour: VAPOUR,
    draw: mill,
  },
  {
    name: "E. B. Eddy works, sulphite department",
    file: "hull-sulphite",
    x: -873,
    y: 841,
    z: 0,
    r: 26,
    own: [],
    walls: SULPHITE_WALLS,
    only: ["solarpunk"],
    vapour: SULPHITE_SMOKE,
    draw: sulphite,
  },
  {
    name: "Victoria Tower",
    by: "Thomas Fuller and Chilion Jones",
    file: "victoria-tower",
    x: TOWER[0],
    y: TOWER[1],
    z: HILL,
    r: 8,
    walls: TOWER_WALLS,
    only: ["old"],
    dial: DIAL,
    draw: victoria,
  },
  {
    name: "Centre Block of 1866",
    by: "Thomas Fuller and Chilion Jones",
    file: "centre-1866",
    x: -242.5,
    y: 491,
    z: HILL,
    r: 76,
    walls: WINGS_WALLS,
    only: ["old"],
    draw: wings,
  },
  {
    name: "Sappers' Bridge",
    file: "sappers-bridge",
    x: 153.7,
    y: 423.5,
    z: 0,
    r: 32,
    walls: [],
    only: ["old"],
    decks: [LOWER],
    edges: LOWER_EDGES,
    draw: sappers,
  },
  {
    name: "Dufferin Bridge",
    file: "dufferin-bridge",
    x: 115,
    y: 443,
    z: 0,
    r: 38,
    walls: [],
    only: ["old"],
    decks: [UPPER, CORNERS],
    edges: UPPER_EDGES,
    draw: dufferin,
  },
  {
    name: "Post Office of 1876",
    file: "post-office",
    x: PLACE[0],
    y: PLACE[1],
    z: 0,
    r: 24,
    walls: POST_WALLS,
    only: ["old"],
    decks: [TERRACE],
    edges: TERRACE_EDGES,
    dial: CLOCK,
    draw: office,
  },
  {
    name: "College of Ottawa",
    file: "college",
    x: COLLEGE[0],
    y: COLLEGE[1],
    z: 0,
    r: 62,
    walls: COLLEGE_WALLS,
    only: ["old"],
    edges: COLLEGE_EDGES,
    draw: college,
  },
  {
    name: "Lock Office",
    by: "Thomas Fuller",
    file: "lock-office",
    x: LOCK_OFFICE[0],
    y: LOCK_OFFICE[1],
    z: 0,
    r: 9,
    own: [264165569],
    walls: LOCK_OFFICE_WALLS,
    draw: lockoffice,
  },
  ...SAWMILLS,
  ...SHELTERS,
  ...STATIONS,
];
const losts = [];
const bake = async (file, tag, heap, loses) => {
  const now = Object.values(heap).reduce((n, h) => n + h.index.length / 3, 0);
  let before = null;
  for (let v = table.version - 1; before === null && v > 0; v -= 1) {
    const p = `${grow}/page/models/kit/parts${v}-${file}-${tag}.glb`;
    if (existsSync(p)) before = glbCount(p);
  }
  if (loses && !loses.why) throw new Error(`${file} loses triangles without a why`);
  const msg = lost(before, now, loses?.share, loses?.why);
  if (msg) losts.push(`${file} ${tag}: ${msg}`);
  return save(`${grow}/page/models/kit/parts${table.version}-${file}-${tag}.glb`, [[null, heap]]);
};
const flock = [];
for (const { draw, many, ...thing } of THINGS) {
  const { name, file, x, y } = thing;
  for (const tag of ["near", "far"]) {
    const s = sheet(x, y);
    draw(s, x, y, tag === "near");
    const lowest = s.heap.solid.at.reduce((low, v, k) => (k % 3 === 1 ? Math.min(low, v) : low), Infinity);
    if (thing.z > 20 && lowest > 20 && lowest < Infinity)
      throw new Error(`${name ?? file} counts its height twice: drawn from ${lowest} m and lifted by ${thing.z} m`);
    if (many && tag === "far") {
      flock.push([file, { solid: s.heap.solid }, [x, thing.z, -y]]);
      continue;
    }
    console.error(name ?? file, tag, await bake(file, tag, s.heap));
  }
  rows.push({
    own: [],
    ...thing,
    file: `kit/parts${table.version}-${file}`,
    turn: 0,
    mx: x,
    my: y,
    levels: ["near", "far"],
    ...(many && { flock: file }),
  });
}
const mine = buildings.filter((b) => b.cities.length),
  held = new Set(mine.map((b) => b.own)),
  old = JSON.parse(readFileSync(`${grow}/cache/parts/landmarks.json`))
    .rows.filter((r) => !held.has(r.own) && !SKIP.has(r.own))
    .map((r) => dressed(r, seen.find((q) => q.own === r.own)?.faces[0]?.wall.tone));
const count = {},
  left = JSON.parse(
    only && existsSync(`${grow}/page/models/kit/parts-${table.version}.json`)
      ? readFileSync(`${grow}/page/models/kit/parts-${table.version}.json`)
      : "[]",
  );
for (const row of [...mine, ...old]) {
  const skip = only && !only.test(row.file),
    was = left.find((m) => m.own[0] === row.own);
  if (skip && !row.old) {
    if (was) rows.push(was);
    continue;
  }
  for (const tag of ["near", "far"]) {
    if (skip && tag === "near") continue;
    const { heap, mark } = await build(row, tag === "near");
    if (row.old && tag === "far") {
      flock.push([row.file, { solid: heap.solid }, [mark.x, mark.z, -mark.y]]);
      if (!skip) console.error(row.name, "far", heap.solid.index.length / 3);
      if (skip) rows.push({ ...mark, flock: row.file });
      continue;
    }
    console.error(row.name, tag, await bake(row.file, tag, heap, row.loses));
    if (row.old)
      for (const [k, v] of Object.entries(stands(row, heap.solid, [mark.x, mark.y])))
        count[k] = [(count[k]?.[0] ?? 0) + v[0], (count[k]?.[1] ?? 0) + v[1]];
    if (tag === "near") rows.push({ ...mark, ...(row.old && { flock: row.file }) });
  }
}
console.error(
  "old landmarks that stand",
  Object.entries(count)
    .map(([k, [a, b]]) => `${k} ${a} of ${b}`)
    .join(", "),
);
console.error("all far", await save(`${grow}/page/models/kit/parts${table.version}-flock.glb`, flock));
if (losts.length) throw new Error(`buildings lost triangles:\n${losts.join("\n")}`);
writeFileSync(`${grow}/page/models/kit/parts-${table.version}.json`, `${JSON.stringify(rows)}\n`);
