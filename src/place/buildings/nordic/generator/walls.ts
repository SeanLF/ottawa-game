import type { Hole, Skin } from "./build-site.ts";
import { loft, outline } from "./curved-loft.ts";
import type { House } from "./house-styles.ts";
import type { Colour, Slot } from "./material-slots.ts";
import { fireSkin, hexOf, tintOf, wallSlot } from "./material-slots.ts";
import type { Frame, Mesh, Spot } from "./mesh-writer.ts";
import { inFrame } from "./mesh-writer.ts";

export function partySkin({ style }: House, own: Skin): Skin {
  if (style?.party) return { slot: style.party.slot, tint: tintOf(style.party.slot, style.party.colour) };
  return style ? fireSkin(own.slot, own.tint) : own;
}
export type Band = Skin & { from: number; to: number };
export function bandsOf(b: House, side: number, fabric: string, foot: number): Band[] {
  const skin = (part: "body" | "base" | "top"): Skin => {
    const hex = b.colours[part === "body" ? "wall" : part];
    const slot = wallSlot(b.walls[part], hex, fabric);
    const own = { slot, tint: tintOf(slot, hex) };
    return b.sides[side].face === "party" ? partySkin(b, own) : own;
  };
  const [body, base, top] = [skin("body"), skin("base"), skin("top")];
  const last = b.ground + (b.floors - 2) * b.storey;
  const raised = b.floors > 2 && (b.walls.top !== b.walls.body || b.colours.top !== b.colours.wall);
  const party = b.sides[side].face === "party";
  const bands: Band[] = [
    { ...(party ? body : base), from: foot, to: b.ground },
    { ...body, from: b.ground, to: raised ? last : Number.POSITIVE_INFINITY },
  ];
  if (raised) bands.push({ ...top, from: last, to: Number.POSITIVE_INFINITY });
  if (b.style?.boards && b.sides[side].face === "front") {
    const under = bands[bands.length - 1];
    under.to = b.eaves;
    bands.push({ slot: "timber", tint: tintOf("timber", b.style.boards), from: b.eaves, to: Number.POSITIVE_INFINITY });
  }
  return bands.reduce<Band[]>((kept, band) => {
    const under = kept.at(-1);
    if (under?.slot === band.slot && hexOf(under.tint) === hexOf(band.tint)) under.to = band.to;
    else kept.push(band);
    return kept;
  }, []);
}
function strips(width: number, from: number, line: Spot[], holes: Hole[]): Spot[][] {
  const top = Math.min(...line.map(([, y]) => y));
  const levels = [...new Set([from, top, ...holes.flatMap(({ y }) => y)])].toSorted((p, q) => p - q);
  const above = line.toReversed().filter(([, y]) => y > top + 1e-6);
  const out: Spot[][] = [[[0, top], [width, top], ...above]];
  let open: { u0: number; u1: number; from: number }[] = [];
  const close = (gone: typeof open, at: number) => {
    for (const { u0, u1, from: low } of gone)
      out.push([
        [u0, low],
        [u1, low],
        [u1, at],
        [u0, at],
      ]);
  };
  for (const [k, low] of levels.slice(0, -1).entries()) {
    const middle = (low + levels[k + 1]) / 2;
    const cuts = holes.filter(({ y: [y0, y1] }) => y0 < middle && y1 > middle).toSorted((p, q) => p.u[0] - q.u[0]);
    const edges = [0, ...cuts.flatMap(({ u }) => u), width];
    const now = Array.from({ length: edges.length / 2 }, (_, n) => ({ u0: edges[n * 2], u1: edges[n * 2 + 1] }));
    const same = open.filter((o) => now.some((n) => n.u0 === o.u0 && n.u1 === o.u1));
    close(
      open.filter((o) => !same.includes(o)),
      low,
    );
    open = now.map((n) => same.find((o) => o.u0 === n.u0 && o.u1 === n.u1) ?? { ...n, from: low });
  }
  close(open, top);
  return out.filter((shape) => shape.length > 2);
}
type Wall = { frame: Frame; width: number; bands: Band[]; line: Spot[]; holes: Hole[]; thrifty: boolean };
export function addWall(mesh: Mesh, { frame, width, bands, line, holes, thrifty }: Wall) {
  for (const { slot, tint, from, to } of bands) {
    const top = Number.isFinite(to)
      ? ([
          [0, to],
          [width, to],
        ] as Spot[])
      : line;
    const inside = holes.filter(({ y }) => y[0] >= from - 1e-6 && y[0] < to);
    if (thrifty && !inside.some(({ lining }) => lining))
      for (const shape of strips(width, from, top, inside)) mesh.sheet(slot, tint, frame, shape, []);
    else
      mesh.sheet(
        slot,
        tint,
        frame,
        [[0, from], [width, from], ...top.toReversed()],
        inside.map(({ u, y, rise, line }) => {
          const low = Math.max(y[0], from + 0.02);
          return line?.map(([at, up]): Spot => [at, Math.max(low, up)]) ?? outline({ u, y: [low, y[1]], rise });
        }),
      );
    for (const hole of inside) reveal(mesh, hole.lining?.slot ?? slot, hole.lining?.tint ?? tint, frame, hole);
  }
}
function reveal(mesh: Mesh, slot: Slot, tint: Colour, frame: Frame, hole: Hole) {
  const { u, y, deep, bottom, back, top = true, rise = 0 } = hole;
  const [u0, u1] = u;
  const [y0, y1] = y;
  const put = mesh.quad.bind(mesh, slot, tint, frame);
  if (rise && !deep) return;
  if (rise || hole.line) {
    const line = hole.line ?? outline(hole);
    loft(
      mesh,
      slot,
      tint,
      frame,
      [0, -deep].map((out) => ({ line, out })),
      bottom,
    );
    if (back) mesh.plate(slot, tint, line.toReversed(), [], ([a, b]) => inFrame(frame, a, b, -deep));
    return;
  }
  put([u0, y0, 0], [u0, y0, -deep], [u0, y1, -deep], [u0, y1, 0]);
  put([u1, y0, -deep], [u1, y0, 0], [u1, y1, 0], [u1, y1, -deep]);
  if (top) put([u0, y1, -deep], [u1, y1, -deep], [u1, y1, 0], [u0, y1, 0]);
  if (bottom) put([u0, y0, 0], [u1, y0, 0], [u1, y0, -deep], [u0, y0, -deep]);
  if (back) put([u0, y0, -deep], [u1, y0, -deep], [u1, y1, -deep], [u0, y1, -deep]);
}
