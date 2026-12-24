import { type Control, controls as all, input, mouse, type PadKey, type Source, touch } from "../controls";
import { button, cap, glyph, symbol } from "./glyphs";
import { need } from "./need";
import pad from "./pad.json";

const finger = matchMedia("(hover: none)").matches, groups: { side: string; keys: string[]; dot: number[] }[] = [...pad.groups, { side: "top", keys: ["Touchpad"], dot: [751, 120] }];
const controls = all.filter((c) => !c.hidden);
const known = (k: string): k is PadKey => k in glyph;
const line = (says: string, ...how: Node[]) => {
  const row = document.createElement("li"), text = document.createElement("span"), keys = document.createElement("span");
  text.textContent = says;
  keys.className = "how";
  keys.append(...how);
  row.append(text, keys);
  return row;
};
const word = (text: string) => { const e = document.createElement("span"); e.textContent = text; return e; };
const byKeys = (c: Control) => line(c.says, ...new Map(c.keyboard.filter((k) => k !== "=").map(cap).map((k) => [k.textContent, k])).values());
export const help = () => {
  const sheet = need<HTMLDialogElement>("#help"), desk = need<HTMLElement>("#desk"), stage = need<HTMLElement>("#stage"), lines = need<SVGSVGElement>("#leads"), tabs = [...sheet.querySelectorAll<HTMLButtonElement>("[role=tab]")];
  tabs[0].textContent = finger ? "Touch" : "Keyboard and mouse";
  desk.append(...(finger ? touch : mouse).map((m) => line(m.says, symbol(m.symbol), word(m.how))), ...(finger ? [] : controls.filter((c) => c.keyboard.length).map(byKeys)));

  const cards = groups.flatMap((g) => {
    const keys = g.keys.filter(known).filter((k) => controls.some((c) => c.gamepad.includes(k)));
    if (!keys.length) return [];
    const card = document.createElement("ul"), left = g.side === "left" || (g.side === "top" && g.dot[0] < pad.wide / 2 - 10);
    card.className = g.keys[0] === "Touchpad" ? "top" : left ? "left" : "right";
    const rows = keys.map((key) => { const row = line(controls.filter((c) => c.gamepad.includes(key)).map((c) => c.says).join(". "), button(key)); row.dataset.key = key; return row; });
    card.append(...rows);
    return [{ card, dot: g.dot, rows }];
  }).sort((a, b) => a.dot[1] - b.dot[1]);
  for (const { card } of cards) need<HTMLElement>(`#stage .${card.className === "top" ? "above" : card.className === "left" ? "west" : "east"}`).append(card);
  const make = (tag: string, set: Record<string, string>) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };
  const shapes = Object.entries(pad.shapes).filter(([k]) => controls.some((c) => c.gamepad.includes(k as PadKey))).map(([k, p]) => make("polygon", { points: p.join(" "), "data-key": k }));
  need<SVGSVGElement>("#lit").append(...shapes);
  const draw = () => {
    const all = stage.getBoundingClientRect(), photo = need<HTMLElement>("#photo").getBoundingClientRect(), k = photo.width / pad.wide;
    lines.setAttribute("viewBox", `0 0 ${all.width} ${all.height}`);
    lines.replaceChildren(...cards.flatMap(({ card, dot }) => {
      const r = card.getBoundingClientRect(), x = photo.left - all.left + dot[0] * k, y = photo.top - all.top + dot[1] * k, top = card.className === "top";
      const u = top ? r.left + r.width / 2 - all.left : card.className === "left" ? r.right - all.left + 6 : r.left - all.left - 6, v = top ? r.bottom - all.top + 2 : r.top + r.height / 2 - all.top, bend = top ? u : u + (x - u) * 0.35;
      return [make("path", { d: `M${u} ${v}L${bend} ${v}L${x} ${y}` }), make("circle", { cx: String(x), cy: String(y), r: "2.5" })];
    }));
  };
  const view = (s: Source) => {
    sheet.dataset.view = s;
    tabs.forEach((t) => { const on = t.value === s; t.ariaSelected = String(on); t.tabIndex = on ? 0 : -1; });
    if (sheet.open && s === "pad") draw();
  };
  tabs.forEach((t, n) => {
    t.onclick = () => view(t.value as Source);
    t.onkeydown = (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { tabs[1 - n].focus(); view(tabs[1 - n].value as Source); } };
  });
  const live = [...stage.querySelectorAll<HTMLElement | SVGElement>("[data-key]")];
  const watch = () => {
    if (!sheet.open) return;
    for (const e of live) e.classList.toggle("lit", input.down.has(e.dataset.key as PadKey));
    requestAnimationFrame(watch);
  };
  const toggle = () => {
    if (sheet.open) { sheet.close(); return; }
    sheet.showModal();
    sheet.focus();
    input.lend("sheet", true);
    view(input.source);
    watch();
  };
  sheet.addEventListener("close", () => input.lend("sheet", false));
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener("keydown", (e) => { if (!/^(\?|h|H|F1)$/.test(e.key)) e.stopPropagation(); });
  need<HTMLButtonElement>("#help .shut").onclick = () => sheet.close();
  need<HTMLButtonElement>("#ask").onclick = toggle;
  addEventListener("resize", () => { if (sheet.open) draw(); });
  input.heard(view);
  input.on("help", toggle);
  return { close: () => { if (!sheet.open) return false; sheet.close(); return true; } };
};
