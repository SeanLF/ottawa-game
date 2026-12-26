import { say } from "../shell/words.ts";
import tells from "./tells.json";

const make = (name: string, look: string, text = "", ...inside: Node[]): HTMLElement => { const e = document.createElement(name); e.className = look; e.textContent = text; e.append(...inside); return e; };
const device = (): "pad" | "touch" | "keys" => (navigator.getGamepads?.().some(Boolean) ? "pad" : matchMedia("(pointer: coarse)").matches ? "touch" : "keys");
const column = (title: string, ...inside: Node[]): HTMLElement => make("section", "text-sm leading-5 text-white/85", "", make("h2", "mb-1 font-semibold text-white", say(title)), ...inside);
/** What he can read while the city comes: what this is, how he moves with what he has in his hands, and what is kept. */
export const tellsInto = (place: HTMLElement): void => {
  const { about, moves, yours } = tells, words = (all: readonly string[]): Node[] => all.map((one) => make("p", "text-pretty not-first:mt-1", say(one)));
  const rows = moves[device()].map(([what, does]) => make("div", "contents", "", make("dt", "font-medium whitespace-nowrap text-white", say(what)), make("dd", "", say(does))));
  place.replaceChildren(column(about.title, ...words(about.says)), column(moves.title, make("dl", "grid grid-cols-[auto_1fr] gap-x-3", "", ...rows)), column(yours.title, ...words(yours.says)));
  place.children[2].classList.add("max-sm:hidden");
  place.hidden = false;
};
