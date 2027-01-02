import { missing } from "../../base/core/load-failure.ts";
import { PUBLIC } from "../../base/core/public-paths.ts";
import { aside } from "../browser-page/new-build-check.ts";
import type { Asked, Change, City } from "./city-change-records.ts";
import { evolve, nothing } from "./city-change-records.ts";
import type { Fate } from "./note-outbox.ts";

const AGAIN = 5000,
  QUIET = 40000,
  CLOSED = 2,
  REFUSED = 422,
  ears = new Set<(now: City, old: City, whole: boolean) => void>();
let city = nothing,
  hush = (): void => {};
const take = (next: City, whole = false): void => {
  const old = city;
  city = next;
  ears.forEach((f) => {
    f(next, old, whole);
  });
};
const post = (path: string, type: string, body: BodyInit) =>
  fetch(path, { method: "POST", headers: { "content-type": type }, body });
export const live = {
  get: (): City => city,
  on: (f: (now: City, old: City, whole: boolean) => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  follow: (): void => {
    if (PUBLIC) return;
    hush();
    const line = new EventSource(aside("/city/news", location)),
      guard = setInterval(() => {
        if (line.readyState === CLOSED || performance.now() - heard > QUIET) live.follow();
      }, AGAIN);
    let heard = performance.now();
    hush = () => {
      clearInterval(guard);
      line.close();
    };
    for (const name of ["city", "change", "here"])
      line.addEventListener(name, () => {
        heard = performance.now();
      });
    line.addEventListener("city", (e) => take({ ...nothing, ...(JSON.parse(e.data) as City) }, true));
    line.addEventListener("change", (e) => {
      const c = JSON.parse(e.data) as Change;
      if (c.kind in city) take(evolve(city, c));
    });
  },
  send: async (asked: Asked): Promise<Fate> => {
    if (PUBLIC) return "refused";
    const r = await post("/city", "application/json", JSON.stringify(asked)).catch(missing("the answer from the city"));
    if (r?.status === REFUSED) console.warn("refused", await r.text());
    return r?.ok ? "sent" : r?.status === REFUSED ? "refused" : "away";
  },
  picture: async (id: string, jpeg: Blob): Promise<boolean> => (await post(`/city/shot/${id}`, "image/jpeg", jpeg)).ok,
};
