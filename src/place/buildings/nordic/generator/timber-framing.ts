import type { Hole, Site } from "./build-site.ts";
import type { Opening } from "./js/facade.js";
import { colour, hexOf, mixed } from "./material-slots.ts";
import { COPING } from "./roof.ts";
import type { TimberPiece } from "./timber-pieces.ts";
import { CAVE, CELL, OPENING, STUD } from "./timber-pieces.ts";
import type { Cell, Timber } from "./timber-plan.ts";
import { cellAt, columnsOf, isCovered, PLANTS } from "./timber-plan.ts";

const RECESS = 0.14;
const CLOTH = "#d9d2c4";
const white = "#ffffff";
const SILVER = "#968d82";
type Bay = { u: number; y: number; sx: number; cell: Cell };
function skinOf({ boards, grey, honey }: Timber, wear: number) {
  if (boards === "charred") return hexOf(mixed(colour(grey), colour(SILVER), 0.3 * wear));
  return hexOf(mixed(colour(honey), colour(grey), wear));
}
function addCell(site: Site, plan: Timber, frame: string, { u, y, sx, cell }: Bay): Hole {
  const { kit, put, clear } = site;
  const place = (piece: TimberPiece, tint: string, at: [number, number, number] = [0, 0, 0], scale = sx) =>
    put(kit.timber(piece), [u + at[0] * sx, y + at[1], at[2]], tint, { scale: [scale, 1, 1] });
  const { honey } = plan;
  const plants = (out: number, high: number) => {
    for (const [k, kind] of cell.green.entries()) {
      const at: [number, number, number] = [(k ? 0.7 : -0.7) * (cell.kind === "balcony" ? 0.9 : 1), high, out];
      place("planter", honey, at, 1);
      const { mesh, count, size } = PLANTS[kind];
      for (let n = 0; n < count; n++) {
        const turn = site.fittings.plants[(n + 3 * k) % site.fittings.plants.length];
        const along = u + at[0] * sx + ((n + 0.5) / count - 0.5) * 1.15;
        put(mesh, [along, y + high, out], white, { turn, scale: [size, size, size] });
      }
    }
  };
  const half = (CELL.wide / 2) * sx;
  if (cell.kind === "window" || cell.kind === "balcony") {
    const [w, h] = [Math.round(OPENING.half * 20 * sx) / 10, OPENING.head - OPENING.sill];
    const skin = skinOf(plan, cell.wear);
    place("around", skin);
    if (cell.patch !== null) place(`patch_${cell.patch as 0 | 1 | 2}`, honey);
    place("reveal", honey);
    const sash = hexOf(colour(site.b.style?.sash ?? white));
    const tall = Math.round(h * 10) / 10;
    put(kit.window("casement", w, tall, 1, clear), [u, y + OPENING.sill, -0.22], sash);
    if (clear)
      put("pane_upper", [u, y + OPENING.sill + 0.03, -0.29], white, {
        kind: "upper",
        scale: [w - 0.08, tall - 0.06, 1],
      });
    if (cell.curtain)
      put(kit.curtain(1.2, 2, "drapes", 0), [u, y + OPENING.sill, -0.22], CLOTH, { scale: [w / 1.2, tall / 2, 1] });
    if (cell.kind === "balcony") {
      place("balcony", frame);
      plants(1.14, 0.95);
    }
    return {
      u: [u - w / 2, u + w / 2],
      y: [y + OPENING.sill, y + OPENING.sill + tall],
      deep: 0.3,
      bottom: true,
      back: false,
    };
  }
  place(cell.kind === "stair" ? "shaft" : "cave", honey);
  const { door, deep } = CAVE;
  const w = Math.round(door.wide * sx * 10) / 10;
  put(
    kit.window("casement", w, door.high, 1),
    [u + door.at * sx, y, 0.02 - deep],
    hexOf(colour(site.b.style?.sash ?? white)),
  );
  if (cell.kind === "stair") place("stair", frame);
  else if (cell.kind === "winter") {
    place("glazing", frame);
    const wide = 2 * (half - RECESS);
    put("pane_upper", [u, y + 0.66, -0.05], white, { kind: "upper", scale: [wide, CELL.high - 1.05, 1] });
    plants(-0.4, 0.8);
  } else {
    place("rail", frame);
    plants(-0.1, 1.05);
  }
  if (cell.seat) put("chair_muskoka", [u + 0.95 * sx, y + 0.03, -0.85], cell.seat, { turn: 205 });
  if (cell.lamp) put(kit.pendant(), [u - 0.4, y + CELL.high - 0.75, -0.8], white);
  const top = y + CELL.high - 0.06;
  return { u: [u - half + RECESS, u + half - RECESS], y: [y + 0.02, top], deep: 0, bottom: false, back: false };
}
export function addTimber(site: Site): { holes: Hole[]; taken: (o: Opening) => boolean } {
  const { b, side, kit, put, fittings } = site;
  const plan = b.style?.timber as Timber;
  const { width } = b.sides[side];
  const columns = columnsOf(b, side);
  const each = width / columns;
  const sx = each / CELL.wide;
  const holes: Hole[] = [];
  const [low, high] = [b.sides[(side + 1) % 4], b.sides[(side + 3) % 4]].map(({ face }) => face === "front");
  const under = b.ground + (b.floors - 1) * b.storey;
  const frameAt = (f: number) =>
    hexOf(mixed(colour(plan.frame), colour(SILVER), f === b.floors - 1 ? 0.12 : 0.62 - (0.3 * f) / b.floors));
  for (let f = 1; f < b.floors; f++) {
    const y = b.ground + (f - 1) * b.storey;
    const frame = frameAt(f);
    for (let c = 0; c < columns; c++) {
      if (isCovered(b, side, c)) continue;
      const u = (c + 0.5) * each;
      put(kit.timber("beam"), [u, y, 0], frame, { scale: [sx, 1, 1] });
      holes.push(addCell(site, plan, frame, { u, y, sx, cell: fittings.cells[cellAt(side, c, f)] }));
    }
    for (let c = 0; c <= columns; c++) {
      if (isCovered(b, side, c) && (!c || isCovered(b, side, c - 1))) continue;
      if (c === columns && isCovered(b, side, c - 1)) continue;
      const edge = c === 0 ? 1 : c === columns ? -1 : 0;
      if (!edge) put(kit.timber("post"), [c * each, y, 0], frame);
      else if (!(edge > 0 ? low : high)) put(kit.timber("stud"), [c * each + edge * STUD, y, 0], frame);
      else if (!side) put(kit.timber("pillar"), [c * each, y, 0], frame, { turn: edge > 0 ? 90 : 0 });
    }
  }
  const top = b.eaves + COPING + 0.01 - (side ? 0.012 : 0);
  const boards = plan.boards === "charred" ? skinOf(plan, 0.2) : hexOf(colour(plan.honey));
  for (let c = 0; c < columns; c++) {
    if (isCovered(b, side, c)) continue;
    put(kit.timber("band"), [(c + 0.5) * each, under, 0], boards, { scale: [sx, 1, 1] });
    put(kit.timber("eave"), [(c + 0.5) * each, top, 0], hexOf(colour(plan.honey)), { scale: [sx, 1, 1] });
  }
  if (!side) {
    if (high) put(kit.timber("corner"), [width, top, 0], hexOf(colour(plan.honey)));
    if (low) put(kit.timber("corner"), [0, top, 0], hexOf(colour(plan.honey)), { turn: 90 });
  }
  const taken = ({ y, height }: Opening) => y + height / 2 > b.ground;
  return { holes, taken };
}
