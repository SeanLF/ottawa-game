import { hush, note, see } from "../chrome/view";
import { happen } from "../happens.ts";
import { input } from "../controls";
import { me } from "../core";
import type { Player } from "../player/player";
import { world } from "../world";
import { type Aboard, banks, offered, type Seat } from "./places.ts";
import { AGAIN as WAITS, meant, twice } from "./rest.ts";

const TELLS = 5, LOOKS = 0.25, SLOW = 0.25, SHOW = 1600, AGAIN = 1, SAYS = "Sit down", OUT = "Get off", JUMPS = "Get off while it drives", STAYS = 30000, ROOMS = new Set(["thumb"]);
/** Offers him the seat that he stands at, and lets him up again. */
export const resting = (walker: Player): { step: (dt: number) => void } => {
  let since = 0, said = 0, rested = 0, says: Aboard["says"] = SAYS;
  const mine = (): boolean => see("told") && see("notice").says === says;
  const free = (): boolean => { const { game, camera, ride } = world.get(); return see("ready") && game === "none" && camera !== "photo" && ride === "walk" && see("hand") === "empty" && me.lift < 0.5 && input.layers.every((l) => ROOMS.has(l)); };
  const seat = (): Seat | null => {
    const z = walker.eye();
    if (z === null || !free() || walker.trip() || walker.speed() > SLOW) return null;
    const all = [...banks.values()];
    return meant({ x: me.x, y: me.y, z: z + me.lift, look: me.look }, all.flatMap((b) => [...b.near(me.x, me.y)]), all.flatMap((b) => [...(b.sat?.() ?? [])]));
  };
  let asked = -Infinity, next = "", open = false;
  const now = (): number => performance.now() / 1000;
  /** While the doors are shut he is asked once more, or told where he can get off. */
  const asks = (on: Aboard): void => {
    asked = now();
    if (!walker.getsOff()) { note({ symbol: "", says: on.out ? `You can get off at ${on.out}` : "You cannot get off here" }, SHOW * 2); return; }
    note({ symbol: "", says: JUMPS, action: "arms" }, WAITS * 1000);
  };
  const off = (): boolean => {
    const on = walker.aboard();
    if (on?.open === false && !twice(asked, now())) { asks(on); return true; }
    asked = -Infinity;
    if (see("notice").action) hush();
    if (!walker.sit(null) && on) asks(on);
    return true;
  };
  /** On a bus or a train he hears the next stop, and at a stop which key lets him out. */
  const along = (on: Aboard): void => {
    if (on.open === undefined) return;
    if (on.next !== undefined && on.next !== next) { next = on.next; if (next) note({ symbol: "", says: next }, SHOW * 2); }
    if (on.open !== open) { open = on.open; if (open) note({ symbol: "", says: OUT, action: "arms" }, STAYS); else if (see("notice").says === OUT) hush(); }
    if (on.tries && !twice(asked, now())) asks(on);
    on.tries = false;
  };
  input.on("sit", () => {
    if (walker.seated()) return off();
    const to = seat();
    if (!to || !walker.sit(to)) return false;
    offered.seated = true;
    if (see("notice").action) hush();
    return true;
  });
  return { step: (dt) => {
    offered.seated = walker.seated();
    const on = walker.aboard();
    if (on) along(on); else { next = ""; open = false; }
    if (walker.seated()) { if (on?.open !== false && (see("hand") !== "empty" || world.get().game !== "none")) walker.sit(null); offered.now = false; if ((rested += dt) >= TELLS) { if (!walker.stands()) happen("sat", "", rested); rested = 0; } return; }
    if ((since += dt) < LOOKS) return;
    since = 0;
    said += LOOKS;
    /** What else he could take or do here goes first, and so does news. */
    const to = !see("told") || mine() ? seat() : null, now = to?.on?.says ?? SAYS;
    offered.now = to !== null;
    if (!offered.now) { if (mine()) hush(); return; }
    if (mine() && now === says && said < AGAIN) return;
    says = now;
    said = 0;
    note({ symbol: "", says, action: "arms" }, SHOW);
  } };
};
