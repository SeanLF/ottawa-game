import type { Site } from "./build-site.ts";
import type { Unit } from "./chain.ts";
import { HEAD } from "./chain-models.ts";
import type { House } from "./house-styles.ts";
import { fitted, rounded } from "./instanced-kit.ts";
import type { Opening } from "./js/facade.js";
import { openings } from "./js/facade.js";
import { colour, hexOf, ROOF_SLOT, surroundOf, tintOf } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { inFrame } from "./mesh-writer.ts";
import { FRAME, GARDEN, ORIEL, TURRET } from "./ornament-pieces.ts";
import type { Roof } from "./roof.ts";
import { floorOf } from "./roof.ts";

const FLOWERS = ["#6b4a32", "#3f5a48", "#7a2f28"];
const PLANTS = ["geranium", "zinnias", "geranium"];
const white = "#ffffff";
const NEVER = () => false;
const upper = (b: House, side: number) =>
  openings(b, side).filter(({ kind, y }) => kind === "window" && y > b.ground - 0.05);
function middleBay(b: House, side: number, lean: number) {
  const at = [...new Set(upper(b, side).map(({ u }) => u))].toSorted((p, q) => p - q);
  const room = at.filter((u) => u > ORIEL.half + 0.2 && u < b.sides[side].width - ORIEL.half - 0.2);
  return room.length ? room[Math.min(room.length - 1, Math.floor((room.length - 1) / 2) + lean)] : null;
}
const shownOn = (b: House) => (b.sides[0].face === "front" ? 0 : 2);
const cornerOf = ({ sides }: House) => (sides[3].face === "front" ? 3 : 1);
export function takenBy(b: House, side: number): (o: Opening) => boolean {
  const { piece } = b.style ?? {};
  if (piece === "oriel" && side === shownOn(b)) {
    const at = middleBay(b, side, b.style?.lean ?? 0);
    if (at !== null) return ({ kind, u, y }) => kind === "window" && y > b.ground - 0.05 && Math.abs(u - at) < 0.05;
  }
  if (piece !== "turret" || (side !== 0 && side !== cornerOf(b))) return NEVER;
  const near = (side === 0) === (cornerOf(b) === 1) ? 0 : b.sides[side].width;
  return ({ kind, u, y, width }) =>
    kind === "window" && y > b.ground + b.storey - 0.4 && Math.abs(u - near) < TURRET + width / 2 + 0.12;
}
function addOriel({ b, kit, put, side }: Site, tint: string) {
  const at = middleBay(b, side, b.style?.lean ?? 0);
  if (at === null) return;
  const [h, sy] = fitted(b.storey);
  const last = b.style?.gable === "eaves" || b.style?.gable === "deep" ? b.floors - 1 : b.floors;
  const count = Math.max(1, Math.min(3, last - 1));
  const foot = b.ground + 0.12;
  put(kit.orielFoot(), [at, foot, 0], tint);
  for (let k = 0; k < count; k++) put(kit.oriel(h), [at, foot + k * b.storey, 0], tint, { scale: [1, sy, 1] });
  const slot = ROOF_SLOT[b.roof.kind === "flat" ? "copper" : b.roof.roofing];
  put(kit.orielCap(slot), [at, foot + count * b.storey, 0], hexOf(tintOf(slot, b.style?.roof ?? white)));
}
function addTurret({ b, kit, put, wallAt }: Site) {
  const corner = cornerOf(b);
  const u = corner === 1 ? 0 : b.width;
  const foot = b.ground + b.storey - 0.1;
  const top = b.eaves + 1.5;
  const skin = wallAt(b.ground + 0.1);
  const stone = hexOf(tintOf("cut_stone", b.colours.trim));
  const [h, sy] = fitted(top - foot, 0.5);
  put(kit.turretFoot(), [u, foot, 0], stone);
  put(kit.turretDrum(skin.slot, h), [u, foot, 0], hexOf(skin.tint), { scale: [1, sy, 1] });
  const slot = ROOF_SLOT[b.roof.kind === "flat" ? "copper" : b.roof.roofing];
  put(kit.turretRoof(slot), [u, top, 0], hexOf(tintOf(slot, b.style?.roof ?? white)));
  for (let y = foot + 0.75; y + 1.5 < top; y += b.storey) {
    for (const turn of [-45, 0, 45]) {
      const a = ((turn + (corner === 1 ? 45 : -45)) * Math.PI) / 180;
      const r = TURRET;
      put(kit.turretWindow(), [u - Math.sin(a) * r, y, Math.cos(a) * r], hexOf(colour(b.style?.sash ?? white)), {
        turn: (a * 180) / Math.PI,
      });
    }
    if (y > foot + 1) put(kit.turretBand(), [u, y - 0.75, 0], stone);
  }
}
function addArch({ b, side, kit, put }: Site, units: Unit[]) {
  const shop = units.filter((one) => one.side === side && one.kind === "shop").toSorted((p, q) => q.wide - p.wide)[0];
  if (!shop) return;
  const slot = b.walls.body === "stone" ? "brick_red" : "cut_stone";
  const top = shop.floor + shop.high + 0.96 * shop.band;
  const room = b.ground + b.window.sill - 0.16 - top;
  if (room < 0.45) return;
  const tint = hexOf(tintOf(slot, slot === "brick_red" ? "#7a4436" : "#cfc7b6"));
  put(kit.relievingArch(slot), [shop.u, top - 0.06, 0], tint, {
    scale: [(shop.wide + 0.3) / 3, Math.min(1, room / 0.72), 1],
  });
}
function addTimbers(site: Site) {
  const { b, side, kit, put, mesh } = site;
  const frame = b.style?.frame;
  if (!frame) return;
  const { margin, bays, bay, width } = b.sides[side];
  const wood = tintOf("shop_wood", b.colours.trim);
  const tint = hexOf(wood);
  const share = Math.round((rounded(b.window.width) / bay) * 50) / 50;
  const up = b.storey / FRAME.storey;
  const [sill, head] = [b.window.sill, b.window.sill + b.window.height].map((v) => rounded(v / up));
  for (let k = 0; k < b.floors - 1; k++) {
    const y = b.ground + k * b.storey;
    for (let n = 0; n < bays; n++)
      put(kit.timbers(frame, share, sill, head), [margin + (n + 0.5) * bay, y, 0], tint, {
        scale: [bay / FRAME.bay, up, 1],
      });
    const wall = raised(site, (k + 1) * (b.style?.jut ?? 0));
    const top = y + b.storey;
    for (const [from, to] of [
      [0, margin],
      [width - margin, width],
    ]) {
      if (margin < 0.05) continue;
      mesh.box("shop_wood", wood, wall, [from, to], [y, y + 0.2 * up], [0, 0.08], "ftdlr");
      mesh.box("shop_wood", wood, wall, [from, to], [top - 0.17 * up, top], [0, 0.06], "ftdlr");
      const post: Spot = from ? [width - 0.14, width] : [0, 0.14];
      mesh.box("shop_wood", wood, wall, post, [y + 0.2 * up, top - 0.17 * up], [0, 0.056], "flr");
      mesh.box("shop_wood", wood, wall, [from, to], [y + b.window.sill - 0.15, y + b.window.sill], [0, 0.07], "ftd");
      if (margin < 0.6) continue;
      const [near, far] = from ? [from, to - 0.14] : [to, 0.14];
      mesh.bar(
        "shop_wood",
        wood,
        [inFrame(wall, near, y + b.window.sill, 0), inFrame(wall, far, top - 0.2 * up, 0)],
        wall.out,
        [0.14, 0.045],
      );
    }
    for (let n = 0; n <= bays; n++) {
      const u = Math.max(0.1, Math.min(width - 0.1, margin + n * bay));
      put(kit.bracket("painted_wood", true), [u, y - 0.02, k * (b.style?.jut ?? 0)], tint, { scale: [1.1, 0.7, 0.62] });
    }
  }
}
export function addOrnament(site: Site, roof: Roof, units: Unit[]) {
  const { b, side, kit, put } = site;
  const { style } = b;
  const { face, width } = b.sides[side];
  if (!style || face !== "front") return;
  const taken = takenBy(b, side);
  const windows = upper(b, side).filter((o) => !taken(o));
  const trim = hexOf(surroundOf(b.colours.trim));
  const shown = side === shownOn(b);
  const lowest = Math.min(...windows.map(({ y }) => y));
  const levels = [...new Set(windows.map(({ y }) => y.toFixed(2)))];
  if (style.shutters) {
    const { paint, closed, missing } = style.shutters;
    windows.forEach(({ u, y, width: wide, height }, n) => {
      const state = shown && n === closed ? "closed" : shown && n === missing ? "single" : "open";
      put(kit.shutters(rounded(wide), rounded(height), state), [u, y, 0], hexOf(colour(paint)));
    });
  }
  if (style.boxes && shown) {
    const { bloom, level, from, count } = style.boxes;
    const flat = windows.filter(({ y }) => y.toFixed(2) === levels[level % levels.length]);
    for (const { u, y, width: wide } of flat.slice(Math.min(from, Math.max(0, flat.length - count))).slice(0, count)) {
      put(kit.flowerBox(rounded(wide)), [u, y - 0.12, 0.04], hexOf(colour(FLOWERS[bloom])));
      const count = Math.max(2, Math.round(wide / 0.34));
      for (let k = 0; k < count; k++)
        put(PLANTS[bloom], [u + ((k + 0.5) / count - 0.5) * (wide - 0.06), y + 0.07, 0.26], white, {
          turn: site.fittings.plants[k % site.fittings.plants.length],
          scale: [0.85, 0.85, 0.85],
        });
    }
  }
  if (style.frame) addTimbers(site);
  const { margin, bays, bay } = b.sides[side];
  if (style.anchors && shown) {
    const { kind, level } = style.anchors;
    const y = b.ground + level * b.storey - 0.1;
    const piers = [1, bays - 1].filter((n, k, all) => all.indexOf(n) === k && n > 0 && n < bays);
    for (const n of piers) put(kit.anchor(kind), [margin + n * bay, y, 0], white);
  }
  if (!shown) return;
  if (style.arch) addArch(site, units);
  if (style.garden) {
    const scale = Math.min(1.5, (width - 1.6) / GARDEN.wide);
    const at = [width / 2, floorOf(b).y, -Math.max(1.6, (b.sides[1].width - GARDEN.deep) / 2)] as const;
    put(kit.winterGarden(), at, hexOf(colour("#d8cdb2")), { scale: [scale, 1, 1] });
  }
  if (style.piece === "oriel") addOriel(site, hexOf(colour(style.sash)));
  if (style.piece === "turret") addTurret(site);
  const middle = middleBay(b, side, 1 - (style.lean ?? 0));
  const free = windows.filter(({ y }) => y < lowest + 0.05).map(({ u }) => u);
  if (style.piece === "balcony" || (style.balcony && !style.piece)) {
    const wide = rounded(Math.min(width - 0.6, style.piece ? 3.4 : 1.7));
    if (middle !== null) put(kit.balcony(wide), [style.piece ? width / 2 : middle, lowest - 0.24, 0], trim);
  }
  if (style.piece === "clock") {
    const u = free.length > 1 ? (free[0] + free[1]) / 2 : 0.4;
    put(kit.clock(), [u, b.ground + 0.75, 0], white);
  }
  if (style.piece === "portal")
    for (const { u, wide, floor, high } of units.filter((one) => one.kind === "stairs" && one.side === side))
      put(kit.portal(1, HEAD), [u, floor, 0], trim, { scale: [wide, high / HEAD, 1] });
  if (style.hoist && !roof.slopes.includes(side))
    put(kit.hoist(), [width / 2, b.eaves + b.roof.rise * 0.66, 0], hexOf(colour("#5a3a26")));
}
export function loftsOf(b: House, side: number, roof: Roof): Opening[] {
  if (!b.style || b.sides[side].face !== "front" || roof.slopes.includes(side) || !roof.slopes.length) return [];
  const wide = b.sides[side].width;
  const { rise } = b.roof;
  const [w, h] = [Math.min(0.9, b.window.width), Math.min(1.35, b.window.height)];
  const out: Opening[] = [];
  for (const y of [0.35, 0.35 + h + 0.95]) {
    const room = wide * (1 - (y + h + 0.3) / rise) - 0.5;
    if (room < w) break;
    const count = y < 1 ? Math.max(1, Math.min(3, Math.floor(room / (w + 0.8)))) : 1;
    for (let k = 0; k < count; k++)
      out.push({
        kind: "window",
        u: wide / 2 + (k - (count - 1) / 2) * (w + 0.8),
        y: b.eaves + y,
        width: w,
        height: h,
      });
  }
  return out;
}
export function addJetties(site: Site, lifts: Spot[]) {
  const { b, side, mesh, frame, wallAt } = site;
  const { width } = b.sides[side];
  const { slot, tint } = wallAt(b.ground + 0.1);
  const wood = tintOf("shop_wood", b.colours.trim);
  lifts.forEach(([y, out], k) => {
    const under = k ? lifts[k - 1][1] : 0;
    const top = lifts[k + 1]?.[0] ?? b.eaves;
    mesh.box("shop_wood", wood, frame, [0, width], [y, y], [under, out], "d");
    mesh.box(slot, tint, frame, [0, width], [y, top], [0, out], "lr");
  });
}
export const raised = (site: Site, out: number) => ({ ...site.frame, at: inFrame(site.frame, 0, 0, out) });
