import { hush, note, see } from "../chrome/view";
import { happen } from "../happens.ts";
import { input } from "../controls";
import { me } from "../core";
import type { Player } from "../player/player";
import { world } from "../world";
import { type Aboard, banks, offered, type Seat } from "./places.ts";
import { meant } from "./rest.ts";

const TELLS = 5, LOOKS = 0.25, SLOW = 0.25, SHOW = 1600, AGAIN = 1, SAYS = "Sit down", ROOMS = new Set(["thumb"]);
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
  input.on("sit", () => {
    if (walker.seated()) return walker.sit(null);
    const to = seat();
    if (!to || !walker.sit(to)) return false;
    offered.seated = true;
    if (see("notice").action) hush();
    return true;
  });
  return { step: (dt) => {
    offered.seated = walker.seated();
    if (walker.seated()) { if (see("hand") !== "empty" || world.get().game !== "none") walker.sit(null); offered.now = false; if ((rested += dt) >= TELLS) { if (!walker.stands()) happen("sat", "", rested); rested = 0; } return; }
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
