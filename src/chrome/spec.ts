import type { Spec } from "@json-render/core";
import { type Control, layered, mouse, touch } from "../controls";
import { conflicts, PARTS } from "../controls/resolve.ts";
import { readings } from "../stats";
import { catalog, type How } from "./catalog";
import { type Family, isPadKey } from "../controls/family.ts";
import { cap } from "./glyphs";
import pads from "./pads.json";

const low = (s: string) => s[0].toLowerCase() + s.slice(1);
export const makeSpec = (finger: boolean, family: Family, touchpad: boolean) => {
  const pad = pads[family];
  const elements: Spec["elements"] = {};
  const put = (id: string, type: string, props: Record<string, unknown>, children: string[] = [], visible?: Spec["elements"][string]["visible"]) => { elements[id] = { type, props, children, ...(visible ? { visible } : {}) }; return id; };
  const base = layered().filter((c) => !c.hidden);
  const gained = layered("map").filter((c) => !c.hidden).map((c) => { const was = base.find((b) => b.action === c.action); return { ...c, keyboard: c.keyboard.filter((k) => !was?.keyboard.includes(k)), gamepad: c.gamepad.filter((k) => !was?.gamepad.includes(k)) }; });

  const shared = (c: Control) => c.is === "hold" && base.some((b) => b !== c && conflicts([{ ...b, is: "hold", gamepad: [] }, { ...c, gamepad: [] }]).length);
  const keys = (c: Control): How[] => [...(shared(c) ? [{ kind: "word" as const, name: "Hold" }] : []), ...[...new Set(c.keyboard.filter((k) => k !== "=").map(cap))].map((name) => ({ kind: "key" as const, name }))];
  const pointers = (finger ? touch : mouse).map((p) => { const c = finger ? undefined : base.find((b) => b.says === p.says); return put(`point ${p.says}`, "Row", { says: p.says, also: null, how: [{ kind: "symbol", name: p.symbol }, { kind: "word", name: p.how }, ...(c ? keys(c) : [])] }); });
  const typed = finger ? [] : [
    ...base.filter((c) => c.keyboard.length && !mouse.some((m) => m.says === c.says)).map((c) => put(`key ${c.action}`, "Row", { says: c.says, also: null, how: keys(c) })),
    ...gained.filter((c) => c.keyboard.length).map((c) => put(`map key ${c.action}`, "Row", { says: `Map: ${low(c.says)}`, also: null, how: keys(c) })),
  ];
  const parts = new Map(base.map((c) => [`key ${c.action}`, c.part])), under = (part: (typeof PARTS)[number]) => [...(part === "Moving" ? pointers : []), ...typed.filter((id) => (id.startsWith("map key") ? "Map and camera" : parts.get(id)) === part)];
  const lists = finger ? [pointers] : [[PARTS[0], PARTS[1]], [PARTS[2]], [PARTS[3], PARTS[4]]].map((column) => column.map((part) => put(`part ${part}`, "Group", { says: part }, under(part)))), stack = { direction: "vertical", gap: "none", align: "stretch", justify: null, className: null };
  const columns = lists.map((c, n) => put(`column ${n}`, "Stack", stack, c));

  const groups = pad.groups.flatMap(({ side, keys: all, dot }) => {
    const cards = all.filter(isPadKey).filter((k) => touchpad || k !== "Touchpad").flatMap((k) => {
      const says = base.filter((c) => c.gamepad.includes(k)).map((c) => c.says), map = gained.filter((c) => c.gamepad.includes(k)).map((c) => `Map: ${low(c.says)}`), [first, ...rest] = [...says, ...map];
      return first ? [put(`button ${k}`, "Row", { says: first, also: rest.join(". ") || null, how: [{ kind: "button", name: k }] })] : [];
    });
    return cards.length ? [{ side, dot, id: put(`card ${all[0]}`, "PadCard", { dot }, cards) }] : [];
  }).sort((a, b) => a.dot[1] - b.dot[1]);
  const sides = ["top", "left", "right"].map((side) => put(`side ${side}`, "PadSide", { side }, groups.filter((g) => g.side === side).map((g) => g.id)));

  put("sheet", "Tabs", { tabs: [{ label: finger ? "Touch" : "Keyboard and mouse", value: "desk" }, { label: "Controller", value: "pad" }], defaultValue: null, value: { $bindState: "/tab" } }, [
    put("desk", "Grid", { columns: columns.length, gap: "xl", className: null }, columns, { $state: "/tab", eq: "desk" }),
    put("stage", "Pad", {}, sides, { $state: "/tab", eq: "pad" }),
  ]);
  put("stats", "Stats", {}, [
    ...readings.filter((r) => r.head).map((r) => put(`reading ${r.name}`, "Head", { says: r.says, name: r.name, first: r.name === "fps" }, [], r.name === "fps" ? undefined : { $state: "/stats", eq: "large" })),
    put("frames", "Frames", {}, []),
    ...readings.filter((r) => !r.copies && !r.head).flatMap((r) => [
      put(`reading ${r.name}`, "Reading", { says: r.says, name: r.name, starts: r.starts ?? false }, [], { $state: "/stats", eq: "large" }),
      ...(r.name === "at" ? [put("copies", "Copies", { all: readings.filter((c) => c.copies).map(({ says, name }) => ({ says, name })) }, [], { $state: "/stats", eq: "large" })] : []),
    ]),
  ], { $state: "/stats", neq: "off" });

  put("game", "Game", {});

  const told = catalog.validate({ root: "sheet", elements });
  if (!told.success) throw new Error(`the page does not fit the catalog: ${told.error?.message ?? "unknown"}`);
  return (root: "sheet" | "stats" | "game"): Spec => ({ root, elements });
};
