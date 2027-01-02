import type { Hole, Site } from "./build-site.ts";
import { fitted, rounded } from "./instanced-kit.ts";
import type { Opening } from "./js/facade.js";
import { colour, hexOf, STONE, shaded, tintOf } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { inFrame } from "./mesh-writer.ts";
import { isWooden } from "./trim.ts";

const DEEP = 1.35;
const SLAB = 0.2;
const CEILING = 0.01;
const DOOR = { share: 0.62, height: 2.1 };
const RAIL = 0.4;
const RAIL_IN = -0.05;
const IRON = "#3a3d3f";
const WOOD = "#93704b";
function runsIn(row: Opening[]) {
  return row
    .toSorted((p, q) => p.u - q.u)
    .reduce<Opening[][]>((found, o) => {
      const last = found.at(-1)?.at(-1);
      if (last && o.u - last.u < o.width * 1.5) found.at(-1)?.push(o);
      else found.push([o]);
      return found;
    }, []);
}
function addRun(site: Site, run: Opening[], levels: number[], top: number): Hole[] {
  const { b, mesh, kit, frame, put, wallAt } = site;
  const [u0, u1] = [run[0].u - run[0].width / 2, run[run.length - 1].u + run[0].width / 2];
  const timbered = b.ribs.kind === "gallery" || isWooden(wallAt(b.ground).slot);
  const kind = timbered ? "wood" : "iron";
  const rail = timbered ? hexOf(shaded(colour(WOOD), 1.25)) : hexOf(tintOf("iron", IRON));
  const trim = hexOf(colour(b.colours.trim));
  const back = { ...frame, at: inFrame(frame, 0, 0, -DEEP) };
  const stone = tintOf("cut_stone", STONE);
  const [w, h] = [rounded(run[0].width * DOOR.share), DOOR.height];
  return levels.map((y, k) => {
    const roof = (levels[k + 1] ?? top) - CEILING;
    const skin = wallAt(y + 0.5);
    const doors = run.map(({ u }): Spot[] => [
      [u - w / 2, y + SLAB],
      [u - w / 2, y + SLAB + h],
      [u + w / 2, y + SLAB + h],
      [u + w / 2, y + SLAB],
    ]);
    const outline: Spot[] = [
      [u0, y + SLAB],
      [u1, y + SLAB],
      [u1, roof],
      [u0, roof],
    ];
    mesh.sheet(skin.slot, shaded(skin.tint, 0.95), back, outline, doors);
    mesh.box("cut_stone", stone, frame, [u0, u1], [y, y + SLAB], [-DEEP, 0.04], "ft");
    mesh.box("cut_stone", stone, frame, [u0, u1], [y, y + SLAB], [0, 0.04], "d");
    for (const { u, width } of run) {
      put(kit.window("casement", w, h, 1), [u, y + SLAB, -DEEP], trim);
      const [wide, sx] = fitted(width, RAIL);
      put(kit.railing(wide, kind), [u, y + SLAB, RAIL_IN], rail, { scale: [sx, 1, 1] });
    }
    if (timbered)
      for (const u of [u0 + 0.08, ...run.slice(1).map((o) => o.u - o.width / 2), u1 - 0.08]) {
        const [tall, sy] = fitted(roof - y - SLAB, RAIL);
        put(kit.post(tall), [u, y + SLAB, RAIL_IN - 0.03], rail, { scale: [1, sy, 1] });
      }
    return { u: [u0, u1], y: [y + SLAB, roof], deep: DEEP, bottom: false, back: false };
  });
}
export function addLoggias(site: Site, all: Opening[]): Hole[] {
  const open = all.filter(({ kind }) => kind === "loggia");
  if (!open.length) return [];
  const levels = [...new Set(open.map(({ y }) => y))].toSorted((p, q) => p - q);
  const top = levels[levels.length - 1] + open[0].height;
  const row = open.filter(({ y }) => y === levels[0]);
  return runsIn(row).flatMap((run) => addRun(site, run, levels, top));
}
