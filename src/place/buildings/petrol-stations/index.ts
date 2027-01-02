import type { BufferGeometry } from "three";
import type { Kind } from "../../../base/design/item-kind.ts";
import type { Row, Shape, Stock } from "../../street/furniture/shape-catalogue.ts";
import kinds from "./kinds.json" with { type: "json" };
import raw from "./sites.json" with { type: "json" };
import * as gas from "./station-layout.ts";
import type { Site, Stand } from "./station-sites.ts";

const CELL = 128,
  MADE = { gas: { layout: gas.layout, shape: gas.shape, row: kinds.gas as unknown as gas.Row } };
const sites = raw as unknown as Site[];
let laid: (Stand & { kind: keyof typeof MADE })[] | null = null;
const stands = () =>
  (laid ??= sites.flatMap((s) => {
    const kind = s.kind as keyof typeof MADE;
    return MADE[kind].layout(s, MADE[kind].row).map((stand) => ({ ...stand, kind }));
  }));
export const roofsTaken: number[] = sites.flatMap((s) => s.roofs.map((r) => r.own));
export const withSites = <T extends Pick<Stock, "kinds" | "rows">>(data: T): T => {
  const had = data.kinds ?? [],
    rows: Record<string, Row[]> = Object.fromEntries(
      Object.entries(data.rows ?? {}).map(([k, list]) => [k, [...list]]),
    );
  const more = stands().map((s, k): Kind => {
    const [x, y] = s.at;
    (rows[`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`] ??= []).push([
      had.length + k,
      x,
      y,
      s.face,
      0,
      ...(s.words ? ([null, 1, s.words] as const) : []),
    ]);
    return {
      name: "site",
      city: s.city,
      see: s.see,
      near: s.near,
      looks: [{ parts: s.parts }],
      ...(s.glow && { glow: s.glow }),
    };
  });
  return { ...data, rows, kinds: [...had, ...more] };
};
export const siteShapes = (): Map<string, Shape> => {
  const made = new Map<string, Shape>(),
    build = (name: string, fine: boolean, kind: keyof typeof MADE): BufferGeometry =>
      MADE[kind].shape(name, fine, MADE[kind].row);
  for (const { parts, kind } of stands())
    for (const [name] of parts)
      if (!made.has(name)) made.set(name, { near: build(name, true, kind), far: build(name, false, kind) });
  return made;
};
