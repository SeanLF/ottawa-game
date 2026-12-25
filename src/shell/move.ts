import { aside } from "../news.ts";
import { type Bundle, HERE, pack, read, unpack } from "./hand.ts";

const PATIENCE = 1500, STUCK = 3000, HAND = /^#hand=([\w-]{36})$/;
const here = (): string => location.pathname + location.search;
const post = (path: string, body?: string) => fetch(path, { method: "POST", signal: AbortSignal.timeout(PATIENCE), ...(body && { headers: { "content-type": "application/json" }, body }) });

const stand = () => new Promise((done) => { setTimeout(done, STUCK); });
/** Safari can ignore the change of name without a word, so a page that is still here after STUCK ms says so and reloads under its own name. */
export const moveOn = async (me: Bundle["me"], busy: () => boolean, stuck: (step: string) => unknown): Promise<void> => {
  const there = aside(here(), location), text = there.startsWith(location.origin) ? null : pack(localStorage, me);
  if (text) try {
    const [given] = await Promise.all([post("/city/hand", text), fetch(there, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(PATIENCE) })]);
    if (busy()) return;
    if (given.ok) {
      location.replace(`${there}#hand=${((await given.json()) as { id: string }).id}`);
      await stand();
      stuck("the change of name did not happen");
      if (busy()) return;
    } else stuck(`the door did not take the hand-over, ${given.status}`);
  } catch (e) { stuck(`no hand-over, ${String(e)}`); }
  location.reload();
  await stand();
  stuck("the reload did not happen");
};

const taken = async (id: string): Promise<boolean> => {
  try {
    const r = await post(`/city/hand/${id}`), got = r.ok ? read(await r.text()) : null;
    if (!got) return false;
    unpack(localStorage, got);
    sessionStorage.setItem("me", JSON.stringify(got.me));
    document.documentElement.style.cssText = got.kept.veil ?? "";
    return true;
  } catch (e) { console.warn("the hand-over is lost", String(e)); return false; }
};
export const arrive = async (): Promise<boolean> => {
  const id = HAND.exec(location.hash)?.[1];
  if (id) history.replaceState(null, "", here());
  if (new URLSearchParams(location.search).has("still")) return true;
  if (id && !(await taken(id))) { location.replace(aside(here(), location)); return false; }
  localStorage.setItem(HERE, String(Date.now()));
  return true;
};
