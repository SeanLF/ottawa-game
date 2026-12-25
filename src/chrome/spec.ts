import type { Spec } from "@json-render/core";
import { type Control, layered, mouse, touch } from "../controls";
import { conflicts } from "../controls/resolve.ts";
import { readings } from "../stats";
import { catalog, type How } from "./catalog";
import { type Family, isPadKey } from "../controls/family.ts";
import { cap } from "./glyphs";
import { end, open, partsOf, shut, steps } from "./guide.ts";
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
  const rows = [...pointers, ...typed], half = finger ? rows.length : Math.ceil(rows.length / 2), stack = { direction: "vertical", gap: "none", align: "stretch", justify: null, className: null };
  const columns = [rows.slice(0, half), rows.slice(half)].filter((c) => c.length).map((c, n) => put(`column ${n}`, "Stack", stack, c));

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
    put("frames", "Frames", {}, [], { $state: "/stats", eq: "large" }),
    ...readings.filter((r) => !r.copies).flatMap((r) => [
      put(`reading ${r.name}`, "Reading", { says: r.says, name: r.name }, [], r.small ? undefined : { $state: "/stats", eq: "large" }),
      ...(r.name === "at" ? [put("copies", "Copies", { all: readings.filter((c) => c.copies).map(({ says, name }) => ({ says, name })) }, [], { $state: "/stats", eq: "large" })] : []),
    ]),
  ], { $state: "/stats", neq: "off" });

  put("game", "Game", {});

  const step = (rule: { eq: string } | { neq: string }) => ({ $state: "/step", ...rule }), panel = (rule: { eq: string } | { neq: string }) => ({ $state: "/sheet", ...rule });
  const lines = [
    ...steps.map((s) => ({ id: s.id, says: s.says, when: [step({ eq: s.id })], beside: true })),
    { id: "open", says: open, when: [step({ eq: "world" }), panel({ eq: "world" })], beside: false },
    { id: "shut", says: shut, when: [step({ neq: "world" }), step({ neq: "end" }), panel({ eq: "world" })], beside: false },
    { id: "end", says: end, when: [step({ eq: "end" })], beside: false },
  ];
  const asked = lines.flatMap(({ id, says, when, beside }) => Object.entries(says).map(([who, line]) => put(`guide ${id} ${who}`, "Line", { parts: partsOf(line) }, [], [...when, { $state: "/device", eq: who }, ...(beside && who === "pad" ? [panel({ neq: "world" })] : [])])));
  put("guide", "Lines", {}, asked);

  const told = catalog.validate({ root: "sheet", elements });
  if (!told.success) throw new Error(`the page does not fit the catalog: ${told.error?.message ?? "unknown"}`);
  return (root: "sheet" | "stats" | "guide" | "game"): Spec => ({ root, elements });
};
