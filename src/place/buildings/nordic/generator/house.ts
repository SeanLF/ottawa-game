import type { Arch } from "./arch-layout.ts";
import { addArch } from "./arches.ts";
import type { Hole, Placed, Site } from "./build-site.ts";
import type { Unit } from "./chain.ts";
import { addCornice } from "./cornice.ts";
import type { Dormer } from "./dormers.ts";
import { dormersOf } from "./dormers.ts";
import { addFelt, FELTED } from "./felt-cladding.ts";
import type { Fittings } from "./fittings.ts";
import { fittingsOf, spotOf } from "./fittings.ts";
import type { House } from "./house-styles.ts";
import type { Kit } from "./instanced-kit.ts";
import { fitted, rounded } from "./instanced-kit.ts";
import type { Layout, Opening } from "./js/facade.js";
import { fasciasOf, openings } from "./js/facade.js";
import { addLoggias } from "./loggia.ts";
import { colour, hexOf, ROOF_SLOT, STONE, shaded, surroundOf, tintOf, trimSlot, wallSlot } from "./material-slots.ts";
import type { Frame, Spot } from "./mesh-writer.ts";
import { Mesh } from "./mesh-writer.ts";
import { addJetties, addOrnament, loftsOf, raised, takenBy } from "./ornament.ts";
import { DRESSED } from "./ornament-pieces.ts";
import type { Roof } from "./roof.ts";
import { addRoof, heightAt, roofOf, sawLights, wallTop } from "./roof.ts";
import { addHut, addStacks, addStands, addYard } from "./rooftop.ts";
import { addShopfront, addSign } from "./shop.ts";
import { sideFrame } from "./side-frame.ts";
import type { Hung } from "./signs.ts";
import { addTimber } from "./timber-framing.ts";
import { addCourses, addDownpipe, addHead, addQuoins, isWooden } from "./trim.ts";
import { DORMER } from "./trim-pieces.ts";
import { addWall, bandsOf } from "./walls.ts";

type Built = { mesh: Mesh; placed: Placed[] };
type Plot = {
  b: House;
  units?: Unit[];
  arch?: Arch | null;
  clear?: boolean;
  fabric: string;
  foot: number;
  street: (side: number, u: number, out: number) => number;
  signs: Hung[];
  trading: number;
  fronts?: (site: Site) => { holes: Hole[]; taken: (o: Opening) => boolean } | null;
  ground?: (site: Site) => { holes: Hole[]; taken: (o: Opening) => boolean };
  walled?: (site: Site, holes: Hole[]) => void;
};
const DARK = "#34383a";
const WHITE_PAINT = "#ffffff";
const CHIMNEY = "#7a4a3a";
const POT = "#a5694a";
const MOST = 1500;
const PLAINER = [2, 1, 3, 0];
const STEP = 0.17;
const OVER_STREET = 0.25;
const LEAST_WINDOW = 0.6;
const WOODEN = new Set(["clapboard", "board", "timber", "metal", "glass"]);
const CLOTH_STEP = 0.4;
const PANE = -0.072;
const depthOf = (b: Layout) => (WOODEN.has(b.walls.body) ? 0.12 : 0.18);
const trimOf = ({ colours: { trim } }: Layout) => {
  const slot = trimSlot(trim);
  return { slot, tint: hexOf(tintOf(slot, trim)) };
};
const sillOf = ({ colours: { trim } }: Layout) => ({ slot: "cut_stone", tint: hexOf(surroundOf(trim)) }) as const;
const stepsOf = (b: Layout) => {
  const { slot, tint } = trimOf(b);
  return slot === "cut_stone" ? tint : hexOf(tintOf("cut_stone", STONE));
};
const holeAt = ({ u, width: w }: Opening, y: number, h: number, rest: Partial<Hole> = {}): Hole => ({
  u: [u - rounded(w) / 2, u + rounded(w) / 2],
  y: [y, y + h],
  deep: 0,
  bottom: false,
  back: false,
  ...rest,
});
function addWindow(site: Site, o: Opening): Hole | null {
  const { b, side, kit, plain, street, put } = site;
  const y = Math.max(o.y, street(o.u, 0.1) + OVER_STREET);
  const [w, h] = [rounded(o.width), rounded(o.y + o.height - y)];
  if (h < LEAST_WINDOW) return null;
  const blind = o.kind === "blind";
  const surround = b.style && !blind && !isWooden(site.wallAt(y).slot) && !b.style.shutters ? b.style.surround : "none";
  const dressed = surround !== "none" && w >= LEAST_WINDOW;
  const head = dressed ? { deep: 0 } : blind && isWooden(site.wallAt(y).slot) ? {} : addHead(site, o.u, [y, y + h], w);
  const trim = b.style && !isWooden(site.wallAt(y).slot) ? sillOf(b) : trimOf(b);
  if (dressed) {
    const stone = hexOf(surroundOf(b.colours.trim));
    put(kit.dressing(w, h, surround), [o.u, y, 0], stone);
    put(kit.sill(rounded(w + 2 * DRESSED[surround] - 0.1), "cut_stone"), [o.u, y, 0], stone);
  } else if (head.deep !== 0) put(kit.sill(w, trim.slot), [o.u, y, 0], trim.tint);
  if (blind) return holeAt(o, y, h, { deep: 0.08, back: true, ...head });
  const deep = plain ? 0 : depthOf(b);
  const old = site.fittings.sashes[side] === "trim" ? hexOf(shaded(colour(b.colours.trim), 0.85)) : DARK;
  const paint = b.style ? hexOf(colour(b.style.sash)) : old;
  const front = b.sides[side].face === "front";
  const clear = front && site.clear;
  put(kit.window(b.window.kind, w, h, b.window.bars, clear), [o.u, y, -deep], paint);
  if (clear)
    put("pane_upper", [o.u, y + 0.03, PANE - deep], WHITE_PAINT, { kind: "upper", scale: [w - 0.08, h - 0.06, 1] });
  const { curtain, cloth, size, lamp } = site.fittings.rooms[spotOf(side, o)];
  if (clear && lamp) put(kit.pendant(), [o.u, y + h - 0.5, -deep - 0.75], WHITE_PAINT);
  if (curtain) {
    const [[cw, sx], [ch, sy]] = [w, h].map((v) => fitted(v, CLOTH_STEP));
    put(kit.curtain(cw, ch, curtain, size), [o.u, y, -deep], hexOf(tintOf("curtain", cloth)), {
      scale: [sx, sy, 1],
    });
  }
  return holeAt(o, y, h, { deep: deep && deep + 0.02, ...head });
}
function addDoor({ b, side, kit, street, put, fittings }: Site, o: Opening): Hole {
  const floor = street(o.u, 0.4);
  const y = b.use === "home" ? Math.max(o.y, floor + 0.03) : floor + 0.02;
  const [w, h] = [rounded(o.width), rounded(Math.min(o.height, b.ground - 0.2 - y))];
  const climb = y - floor;
  const steps = Math.max(1, Math.round(climb / STEP));
  put(kit.door(w, h, fittings.glazed[spotOf(side, o)]), [o.u, y, -depthOf(b)], hexOf(colour(b.colours.door)));
  put(kit.surround(w, h, fittings.porch), [o.u, y, 0], hexOf(colour(b.colours.trim)));
  if (climb > 0.05)
    put(kit.stoop(rounded(w + 0.4), steps), [o.u, floor, 0], stepsOf(b), { scale: [1, climb / (steps * STEP), 1] });
  return holeAt(o, y, h, { deep: depthOf(b) + 0.02, bottom: true });
}
function addGate({ b, kit, street, put }: Site, o: Opening): Hole {
  const y = street(o.u, 0.3) + 0.02;
  const h = rounded(o.height - y);
  put(kit.gate(rounded(o.width), h), [o.u, y, -depthOf(b)], hexOf(colour(b.colours.door)));
  return holeAt(o, y, h, { deep: depthOf(b) + 0.02, bottom: true });
}
function openingsIn(site: Site, roof: Roof, trading: number, taken: (o: Opening) => boolean): Hole[] {
  const { b, side } = site;
  const shown = takenBy(b, side);
  const all = [...openings(b, side), ...loftsOf(b, side, roof)].filter((o) => !taken(o) && !shown(o));
  const fascias = fasciasOf(b);
  const rankOf = (shop: number | undefined) => {
    const known = b.sides.flatMap((_, s) =>
      openings(b, s)
        .filter((o) => o.kind === "shopfront" && o.shop === shop)
        .flatMap((o) => fascias.filter((f) => f.side === s && Math.abs(f.u - o.u) < 1e-6)),
    );
    return known[0]?.rank ?? 0;
  };
  const inFront = (door: Opening, front: Opening) => Math.abs(door.u - front.u) < front.width / 2;
  const fronts = all.filter(({ kind }) => kind === "shopfront");
  return [
    ...all.flatMap((o): (Hole | null)[] => {
      if (o.kind === "window" || o.kind === "attic" || o.kind === "blind") return [addWindow(site, o)];
      if (o.kind === "gate") return [addGate(site, o)];
      if (o.kind === "door") return fronts.some((front) => inFront(o, front)) ? [] : [addDoor(site, o)];
      if (o.kind !== "shopfront") return [];
      const door = all.find((d) => d.kind === "door" && inFront(d, o));
      const rank = rankOf(o.shop);
      return [addShopfront(site, o, door, rank, rank < trading)];
    }),
    ...addLoggias(site, all),
  ].filter((hole) => hole !== null);
}
function addTopper(site: Site, roof: Roof, fabric: string) {
  const { b, mesh, kit, put } = site;
  const { x, z, width: w, depth: d, height: h, masonry } = b.topper;
  if (!h || (b.roof.kind === "saw" && !masonry)) return;
  const buried = roof.slopes.length ? 0.7 : 0;
  const foot = heightAt(b, roof, x, z) - buried;
  if (!masonry) return addHut(site, foot, fabric);
  const top = foot + h + buried;
  const frame: Frame = { at: [x, 0, z], u: [-1, 0, 0], out: [0, 0, -1] };
  const tint = tintOf("brick_red", CHIMNEY);
  mesh.box("brick_red", tint, frame, [-w / 2, w / 2], [foot, top], [-d / 2, d / 2], "fblr");
  const spot = [b.width / 2 - x, top, -b.depth / 2 - z] as const;
  put(kit.chimneyHead(w, d), spot, hexOf(tint));
  put(kit.chimneyPots(site.fittings.roof.pots), spot, hexOf(tintOf("cut_stone", POT)));
}
function addDormer({ b, kit, put }: Site, { at, sill, height: h, out }: Dormer) {
  const trim = colour(b.colours.trim);
  const slot = ROOF_SLOT[b.roof.roofing];
  put(kit.dormer(h), [at, sill, out], b.style ? hexOf(colour(b.style.sash)) : hexOf(trim));
  put(kit.dormerRoof(slot), [at, sill + h + 0.12, out], hexOf(tintOf(slot, b.colours.roof)));
  put(kit.window("sash", DORMER.half * 2, h, b.window.bars), [at, sill, out - 0.1], hexOf(shaded(trim, 0.85)));
}
export function buildHouse(plot: Plot, kit: Kit): Built {
  const fittings = plot.b.fittings ?? fittingsOf(plot.b);
  for (let n = 0; ; n++) {
    const built = builtWith(plot, fittings, kit, new Set(PLAINER.slice(0, n)));
    if (plot.fronts || built.mesh.triangles <= MOST || n === PLAINER.length) return built;
  }
}
function builtWith(plot: Plot, fittings: Fittings, kit: Kit, thrifty: Set<number>): Built {
  const { b, fabric, foot, street, signs, trading } = plot;
  const mesh = new Mesh();
  const placed: Placed[] = [];
  const roof = roofOf(b);
  const dormers = dormersOf(b, roof);
  for (const [side, { width }] of b.sides.entries()) {
    const frame = sideFrame(b, side);
    const bands = bandsOf(b, side, fabric, foot);
    const jut = side ? 0 : (b.style?.jut ?? 0);
    const lifts = Array.from(
      { length: jut ? b.floors - 1 : 0 },
      (_, k): Spot => [b.ground + k * b.storey, (k + 1) * jut],
    );
    const liftAt = (y: number) =>
      y < b.eaves - 0.01 || b.roof.kind === "facing" ? (lifts.findLast(([from]) => y >= from - 0.01)?.[1] ?? 0) : 0;
    const site: Site = {
      ...{ b, side, mesh, kit, frame, plain: thrifty.has(side), clear: plot.clear ?? false, fittings },
      street: (u, out) => street(side, u, out),
      wallAt: (y) => bands.findLast(({ from }) => from <= y) ?? bands[0],
      put: (name, [u, y, out], tint, more) =>
        placed.push({ mesh: name, side, at: [u, y, out > -0.5 ? out + liftAt(y) : out], tint, ...more }),
    };
    const own = plot.fronts?.(site) ?? (b.sides[side].face === "front" ? plot.ground?.(site) : null);
    const grown = b.style?.timber && b.sides[side].face === "front" ? addTimber(site) : null;
    const taken = (o: Opening) => own?.taken(o) || grown?.taken(o) || way?.taken(o) || false;
    const way = plot.arch ? addArch(site, plot.arch) : null;
    const holes = [
      ...openingsIn(site, roof, trading, taken),
      ...(own?.holes ?? []),
      ...(grown?.holes ?? []),
      ...(way?.holes ?? []),
    ];
    const line = wallTop(b, roof, side);
    const wall = { width, line, holes, thrifty: thrifty.has(side) };
    addWall(mesh, { ...wall, frame, bands: lifts.length ? [{ ...bands[0], to: b.ground }] : bands });
    for (const [k, [from, out]] of lifts.entries()) {
      const to = lifts[k + 1]?.[0] ?? Number.POSITIVE_INFINITY;
      addWall(mesh, { ...wall, frame: raised(site, out), bands: [{ ...site.wallAt(from + 0.1), from, to }] });
    }
    if (lifts.length) addJetties(site, lifts);
    addOrnament(site, roof, plot.units ?? []);
    plot.walled?.(site, holes);
    for (const sign of signs) if (sign.side === side) addSign(site, sign);
    for (const dormer of dormers) if (dormer.side === side) addDormer(site, dormer);
    if (!b.style?.timber) addCornice(site, roof);
    addCourses(site);
    addQuoins(site, roof, holes);
    if (!plot.fronts) addDownpipe(site, roof, plot.units ?? []);
    addStands(site, fittings.roof.pitched[side]);
    if (!side) {
      addTopper(site, roof, fabric);
      addStands(site, fittings.roof.flat);
      addYard(site);
      addStacks(site, roof, fabric);
    }
    if (side === 1)
      for (const { u, y, out, width: w, height: h } of sawLights(b))
        site.put(kit.window("factory", w, h, 0), [u, y, out - 0.05], DARK);
  }
  const slot = wallSlot(b.walls.top, b.colours.top, fabric);
  const bare = thrifty.size === PLAINER.length;
  addRoof(b, roof, mesh, dormers, { slot, tint: tintOf(slot, b.colours.top) }, bare);
  if (!roof.slopes.length && b.roof.kind !== "saw" && mesh.triangles < MOST - FELTED) addFelt(b, mesh, fittings.felt);
  return { mesh, placed };
}
