import type { Hole, Site } from "./build-site.ts";
import { fitted } from "./instanced-kit.ts";
import type { Layout, Opening } from "./js/facade.js";
import { openings } from "./js/facade.js";
import type { Colour } from "./material-slots.ts";
import { colour, hexOf, mixed, STONE, shaded, tintOf, WHITE } from "./material-slots.ts";
import type { Frame, Point, Spot } from "./mesh-writer.ts";
import { behind, edgeOn, inFrame } from "./mesh-writer.ts";
import type { Awning } from "./shop-look.ts";
import { FASCIA } from "./shop-pieces.ts";
import type { Hung } from "./signs.ts";

type Line = { from: Spot; to: Spot; floor?: number };
const PIER = 0.28;
const SET = 0.1;
const RECESS = 0.75;
const SPLAY = 0.42;
const JAMB = 0.34;
const ROOM = 1.2;
const CORNER = 1.4;
const LEAST = 1.3;
const LONGEST = 3.6;
const COARSE = 0.2;
const IRON = "#2c2e30";
const PALE = "#d3c8b0";
const GLOOM = "#33383a";
const cut = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, k) => ({
    at: from + ((to - from) * (k + 0.5)) / count,
    wide: (to - from) / count,
  }));
function linesOf([u0, u1]: Spot, door: { u: number; wide: number; floor: number } | null) {
  if (!door) return { lines: [{ from: [u0, -SET], to: [u1, -SET] } as Line], mouth: null };
  const [d0, d1] = [door.u - door.wide / 2, door.u + door.wide / 2];
  const near = (edge: number, at: number) => (Math.abs(edge - at) < 0.45 ? edge : at);
  const [m0, m1] = [near(u0, Math.max(u0, d0 - SPLAY)), near(u1, Math.min(u1, d1 + SPLAY))];
  const deep = -SET - RECESS;
  const { floor } = door;
  const lines: Line[] = [
    { from: [u0, -SET], to: [m0, -SET] },
    { from: [m0, -SET], to: [d0, deep], floor },
    { from: [d1, deep], to: [m1, -SET], floor },
    { from: [m1, -SET], to: [u1, -SET] },
  ];
  const mouth: Spot[] = [
    [m0, 0.02],
    [m1, 0.02],
    [m1, -SET],
    [d1, deep - 0.12],
    [d0, deep - 0.12],
    [m0, -SET],
  ];
  return { lines: lines.filter(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.05), mouth };
}
function paintIn(b: Layout, own: string, trading: boolean): Colour {
  if (trading) return colour(own);
  return mixed(shaded(colour(b.colours.trim), 0.55), colour(GLOOM), 0.55);
}
export function addShopfront(site: Site, front: Opening, door: Opening | undefined, rank: number, trading: boolean) {
  const { b, mesh, kit, frame, street, put, fittings } = site;
  const look = fittings.shops[rank];
  const { riser, style, pitch, awning } = look;
  const [u0, u1] = [front.u - front.width / 2, front.u + front.width / 2];
  const { head } = b.shop;
  const levels = cut(u0, u1, Math.ceil(u1 - u0)).map(({ at }) => street(at, 0.1));
  const [low, high] = [Math.min(...levels), Math.max(...levels)];
  const sill = Math.min(Math.max(b.shop.riser, high + 0.25), head - LEAST);
  const paint = paintIn(b, look.paint, trading);
  const tint = hexOf(paint);
  const pavement = tintOf("cut_stone", STONE);
  const step = door && { u: door.u, wide: fitted(door.width)[0], floor: street(door.u, 0.05) + 0.02 };
  const { lines, mouth } = linesOf([u0, u1], step ?? null);

  for (const { from, to, floor } of lines) {
    const [du, dout] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(du, dout);
    const turn = (Math.atan2(dout, du) * 180) / Math.PI;
    for (const { at, wide } of cut(0, long, Math.max(1, Math.round(long / pitch)))) {
      const [u, out] = [from[0] + (du * at) / long, from[1] + (dout * at) / long];
      const [w, sx] = fitted(wide, COARSE);
      const [h, sy] = fitted(head - sill, COARSE);
      put(kit.pane(w, h, style), [u, sill, out], tint, { turn, scale: [sx, sy, 1] });
      const foot = floor ?? street(u, 0.05);
      const [rise, sr] = fitted(sill - foot, COARSE);
      const skin = riser === "panel" ? tint : riser === "stone" ? hexOf(pavement) : hexOf(shaded(paint, 1.4));
      put(kit.riser(w, rise, riser), [u, foot, out], skin, { turn, scale: [sx, sr, 1] });
    }
  }
  if (step && mouth) {
    const [h, sy] = fitted(head - step.floor);
    put(kit.shopDoor(step.wide, h), [step.u, step.floor, -SET - RECESS], tint, { scale: [1, sy, 1] });
    const lay = (y: number, list: Spot[]) => list.map(([u, out]) => inFrame(frame, u, y, out));
    mesh.face("cut_stone", pavement, lay(step.floor, mouth));
    mesh.quad(
      "cut_stone",
      pavement,
      frame,
      [mouth[0][0], step.floor - 0.4, 0.02],
      [mouth[1][0], step.floor - 0.4, 0.02],
      [mouth[1][0], step.floor, 0.02],
      [mouth[0][0], step.floor, 0.02],
    );
    mesh.face("shop_wood", shaded(WHITE, 0.8), lay(head - 0.03, mouth).toReversed());
  }

  const foot = low - 0.15;
  addRoom(site, { u: [u0, u1], y: [foot, head] });
  for (const { from, to, floor } of lines)
    if (floor === undefined)
      mesh.quad(
        "timber",
        WHITE,
        frame,
        [from[0], sill - 0.02, -SET - 0.05],
        [to[0], sill - 0.02, -SET - 0.05],
        [to[0], sill - 0.02, -SET - 0.65],
        [from[0], sill - 0.02, -SET - 0.65],
      );

  const [start, end] = [u0 - PIER, u1 + PIER];
  for (const u of [start + 0.14, end - 0.14]) {
    const foot = street(u, 0.05);
    const [h, sy] = fitted(head + FASCIA.from - foot);
    put(kit.pilaster(h), [u, foot, 0], tint, { scale: [1, sy, 1] });
    if (trading) put(kit.corbel(), [u, head + 0.05, 0.02], tint);
  }
  for (const { at, wide } of cut(start, end, Math.ceil((end - start) / LONGEST))) {
    const [w, sx] = fitted(wide);
    put(kit.fascia(w), [at, head, 0], hexOf(shaded(paint, 0.86)), { scale: [sx, 1, 1] });
  }
  if (awning && trading) addAwning(site, [start + PIER, end - PIER], head - 0.03, awning);
  return { u: [u0, u1], y: [foot, head], deep: JAMB, bottom: false, back: false } as Hole;
}
function meetsShop({ b, side }: Site, [u0, u1]: Spot, end: "low" | "high") {
  const next = (side + (end === "low" ? 1 : 3)) % 4;
  const [own, other] = [b.sides[side].width, b.sides[next].width];
  const gap = end === "low" ? u0 : own - u1;
  return openings(b, next).some(({ kind, u, width }) => {
    const theirs = end === "low" ? other - u - width / 2 : u - width / 2;
    return kind === "shopfront" && Math.max(gap, theirs) < CORNER;
  });
}
function addRoom(site: Site, { u: [u0, u1], y: [foot, head] }: { u: Spot; y: Spot }) {
  const { b, side, mesh, frame } = site;
  const { width } = b.sides[side];
  const back = SET + RECESS + ROOM;
  const [low, high] = (["low", "high"] as const).map((end) => meetsShop(site, [u0, u1], end));
  const wall = (at: Frame, from: number, to: number, out: number) => {
    if (to - from > 0.05)
      mesh.quad("room", WHITE, at, [from, foot, out], [to, foot, out], [to, head, out], [from, head, out]);
  };
  wall(frame, low ? back : u0, high ? width - back : u1, -back);
  if (low) wall(behind(frame, -JAMB), -u0, -JAMB, 0);
  else wall(edgeOn(frame, u0, 1), JAMB, back, 0);
  if (high) wall(behind(frame, -JAMB), JAMB - width, -u1, 0);
  else wall(edgeOn(frame, u1, -1), -back, -JAMB, 0);
  const inset = side % 2 ? back : JAMB;
  const [from, to] = [low ? inset : u0, high ? width - inset : u1];
  const put = mesh.quad.bind(mesh, "room", WHITE, frame);
  put([from, foot, -JAMB], [to, foot, -JAMB], [to, foot, -back], [from, foot, -back]);
  put([from, head, -back], [to, head, -back], [to, head, -JAMB], [from, head, -JAMB]);
}
function addAwning({ kit, put }: Site, [from, to]: Spot, y: number, { shade: paint, striped }: Awning) {
  const shade = hexOf(colour(paint));
  for (const { at, wide } of cut(from, to, Math.ceil((to - from) / LONGEST))) {
    const [w, sx] = fitted(wide);
    const more = { scale: [sx, 1, 1] as const };
    const spot: Point = [at, y, 0.06];
    put(kit.awningFrame(w), spot, IRON, more);
    if (striped) {
      put(kit.awning(w, "dark"), spot, shade, more);
      put(kit.awning(w, "light"), spot, PALE, more);
    } else put(kit.awning(w, "whole"), spot, shade, more);
  }
}
export function addSign({ mesh, kit, frame, put }: Site, sign: Hung) {
  const { shape, u, y, width: w, height: h } = sign;
  const [s0, t0, s1, t1] = sign.uv;
  const spread = ([u, v]: Spot): Spot => [s0 + (s1 - s0) * u, t1 + (t0 - t1) * v];
  const show = (at: Frame, outline: Spot[]) =>
    mesh.face(
      "sign",
      WHITE,
      outline.map(([p, q]) => inFrame(at, (p - 0.5) * w, y + q * h, 0)),
      outline.map(spread),
    );
  const square: Spot[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const rim = tintOf("shop_wood", sign.ink);
  if (shape === "notice") {
    show({ ...frame, at: inFrame(frame, u, 0, -SET - 0.03) }, square);
    return;
  }
  if (shape === "fascia") {
    show({ ...frame, at: inFrame(frame, u, 0, 0.075) }, square);
    mesh.box("shop_wood", rim, frame, [u - w / 2, u + w / 2], [y, y + h], [FASCIA.field, 0.075], "lrtd");
    return;
  }
  const outline: Spot[] =
    shape === "square"
      ? square
      : shape === "flag"
        ? [
            [0, 0],
            [0.5, 0.18],
            [1, 0],
            [1, 1],
            [0, 1],
          ]
        : Array.from({ length: 20 }, (_, k): Spot => {
            const a = (k / 20) * 2 * Math.PI;
            return [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2];
          });
  const thick = shape === "flag" ? 0.004 : 0.022;
  const middle: Frame = { ...frame, at: inFrame(frame, u, 0, 0.16 + w / 2) };
  for (const way of [-1, 1] as const) {
    const at = edgeOn({ ...middle, at: inFrame(middle, way * thick, 0, 0) }, 0, way);
    if (shape === "flag")
      for (const half of [
        [outline[0], outline[1], [0.5, 1], outline[4]],
        [outline[1], outline[2], outline[3], [0.5, 1]],
      ] as Spot[][])
        show(at, half);
    else show(at, outline);
  }
  if (shape !== "flag") {
    const face = edgeOn(middle, 0, 1);
    outline.forEach(([p, q], k) => {
      const [p1, q1] = outline[(k + 1) % outline.length];
      const at = (a: number, c: number, out: number) => inFrame(face, (a - 0.5) * w, y + c * h, out);
      mesh.face("painted_metal", colour(IRON), [
        at(p, q, -thick),
        at(p1, q1, -thick),
        at(p1, q1, thick),
        at(p, q, thick),
      ]);
    });
  }
  put(kit.signArm(), [u, y + h + 0.05, 0], hexOf(tintOf("iron", IRON)));
}
