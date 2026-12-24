import type { World } from "../chrome";
import { input } from "../controls";
import { symbol } from "./glyphs";
import { need } from "./need";
import { english, find, landmarks, type Place, placesOf, type Plan } from "./places";

const metres = new Intl.NumberFormat("en", { style: "unit", unit: "meter" }), kilometres = new Intl.NumberFormat("en", { style: "unit", unit: "kilometer", maximumFractionDigits: 1 });
const distance = (far: number) => far < 995 ? metres.format(Math.round(far / 10) * 10) : kilometres.format(far / 1000);
export const search = (world: World, visit: (plan: Plan, land?: boolean) => void) => {
  const box = need<HTMLElement>("#find"), field = need<HTMLInputElement>("#find input"), list = need<HTMLElement>("#found"), none = need<HTMLElement>("#none");
  let places: Place[] = [], shown: Place[] = [], at = 0;
  const load = async () => { if (!places.length && world.roads().length) places = placesOf(world, await landmarks); };
  const mark = (k: number) => {
    at = k;
    [...list.children].forEach((o, n) => { o.ariaSelected = String(n === k); });
    if (list.children[k]) { field.setAttribute("aria-activedescendant", list.children[k].id); list.children[k].scrollIntoView({ block: "nearest" }); } else field.removeAttribute("aria-activedescendant");
  };
  const open = (on: boolean) => { box.classList.toggle("open", on); field.ariaExpanded = String(on && shown.length > 0); };
  const go = (p?: Place) => {
    if (!p) return;
    field.value = "";
    field.blur();
    visit(p.plan(), true);
  };
  const show = () => {
    const found = find(places, field.value, world.me);
    shown = found.map((f) => f.place);
    list.replaceChildren(...found.map(({ place, far }, k) => {
      const row = document.createElement("li"), name = document.createElement("span"), also = document.createElement("small");
      row.id = `found-${k}`;
      row.role = "option";
      name.textContent = english(place.name);
      also.textContent = distance(far);
      row.append(symbol(place.kind === "landmark" ? "building.columns.fill" : "road.lanes"), name, also);
      row.onclick = () => go(place);
      row.onpointermove = () => { if (at !== k) mark(k); };
      return row;
    }));
    none.textContent = found.length || !field.value.trim() ? "" : "Nothing found";
    mark(0);
    open(true);
  };
  field.addEventListener("focus", () => { load().then(() => { if (document.activeElement === field) show(); }); });
  field.addEventListener("input", show);
  field.addEventListener("blur", () => open(false));
  list.addEventListener("pointerdown", (e) => e.preventDefault());
  field.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (way && shown.length) { e.preventDefault(); mark((at + way + shown.length) % shown.length); }
    if (e.key === "Enter") go(shown[at]);
    if (e.key === "Escape") { if (field.value) { field.value = ""; show(); } else field.blur(); }
  });
  input.on("search", () => field.focus());
};
