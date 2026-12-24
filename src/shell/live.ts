import type { Asked, Change, City } from "./records";
import { evolve, nothing } from "./records";

const AGAIN = 5000, CLOSED = 2, ears = new Set<(now: City, old: City) => void>();
let city = nothing;
const take = (next: City): void => { const old = city; city = next; ears.forEach((f) => { f(next, old); }); };
const post = (path: string, type: string, body: BodyInit) => fetch(path, { method: "POST", headers: { "content-type": type }, body });
export const live = {
  get: (): City => city,
  on: (f: (now: City, old: City) => void) => { ears.add(f); return () => { ears.delete(f); }; },
  follow: (): void => {
    const line = new EventSource("/city/news");
    line.addEventListener("city", (e) => take(JSON.parse(e.data) as City));
    line.addEventListener("change", (e) => { const c = JSON.parse(e.data) as Change; if (c.kind in city) take(evolve(city, c)); });
    line.addEventListener("error", () => { if (line.readyState === CLOSED) setTimeout(live.follow, AGAIN); });
  },
  send: async (asked: Asked): Promise<boolean> => { const r = await post("/city", "application/json", JSON.stringify(asked)); if (!r.ok) console.warn("refused", await r.text()); return r.ok; },
  picture: async (id: string, jpeg: Blob): Promise<boolean> => (await post(`/city/shot/${id}`, "image/jpeg", jpeg)).ok,
};
