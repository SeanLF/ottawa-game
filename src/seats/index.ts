import { hush, note, see } from "../chrome/view";
import { happen } from "../core/happens.ts";
import { input } from "../core/controls";
import { me } from "../core/core";
import type { Player } from "../player/player";
import { world } from "../core/world";
import { hails } from "./hail.ts";
import { type Aboard, banks, offered, type Seat } from "./places.ts";
import { AGAIN as WAITS, meant, twice } from "./rest.ts";

const LATELY = 0.7,
  RUNS = 7,
  STROLLS = 0.6,
  REMINDS = 6000,
  TELLS = 5,
  LOOKS = 0.25,
  SLOW = 0.25,
  SHOW = 1600,
  AGAIN = 1,
  SAYS = "Sit down",
  OUT = "Get off",
  GONG = "Ring the gong",
  JUMPS = "Get off while it drives",
  STAYS = 30000,
  ROOMS = new Set(["thumb"]);
/** Offers him the seat that he stands at, and lets him up again. */
export const resting = (walker: Player): { step: (dt: number) => void } => {
  let since = 0,
    said = 0,
    rested = 0,
    says: Aboard["says"] = SAYS;
  const mine = (): boolean => see("told") && (see("notice").says === says || see("notice").says === "Ride the train");
  const free = (): boolean => {
    const { game, camera, ride } = world.get();
    return (
      see("ready") &&
      game === "none" &&
      camera !== "photo" &&
      ride === "walk" &&
      see("hand") === "empty" &&
      me.lift < 0.5 &&
      input.layers.every((l) => ROOMS.has(l))
    );
  };
  const seat = (): Seat | null => {
    const z = walker.eye();
    if (z === null || !free() || walker.trip() || walker.speed() > RUNS) return null;
    const all = [...banks.values()],
      best = meant(
        { x: me.x, y: me.y, z: z + me.lift, look: me.look },
        all.flatMap((b) => [...b.near(me.x, me.y)]),
        all.flatMap((b) => [...(b.sat?.() ?? [])]),
      );
    return best?.on || walker.speed() <= SLOW ? best : null;
  };
  /** The bus that was offered a moment ago: its doors may just begin to close. */
  let lately: { seat: Seat; t: number } | null = null;
  /** The bus or the tram that is there, or the seat beside a driver, with the other key: the first one takes. */
  input.on("fare", () => {
    const on = walker.aboard();
    if (on?.takes && offered.within) {
      on.takes.go();
      if (see("notice").action) hush();
      open = false;
      return true;
    }
    if (walker.seated() || !free()) return false;
    const now2 = seat(),
      to = now2?.on ? now2 : lately && now() - lately.t < LATELY ? lately.seat : offered.fare?.();
    if (!to || !walker.sit(to)) return false;
    if (to.on?.takes?.direct) to.on.takes.go();
    lately = null;
    offered.seated = true;
    offered.fare = offered.second = null;
    if (see("notice").action) hush();
    return true;
  });
  const him = { x: 0, y: 0, z: 0, look: 0 };
  let asked = -Infinity,
    next = "",
    open = false;
  const now = (): number => performance.now() / 1000;
  /** While the doors are shut he is asked once more, or told where he can get off. */
  const asks = (on: Aboard): void => {
    asked = now();
    if (!walker.getsOff()) {
      note({ symbol: "", says: on.out ? `You can get off at ${on.out}` : "You cannot get off here" }, SHOW * 2);
      return;
    }
    note({ symbol: "", says: JUMPS, action: "arms" }, WAITS * 1000);
  };
  const off = (): boolean => {
    const on = walker.aboard();
    if (on?.open === false && offered.within && !twice(asked, now())) {
      asks(on);
      return true;
    }
    asked = -Infinity;
    if (see("notice").action) hush();
    if (!walker.sit(null) && on) asks(on);
    return true;
  };
  /** On a bus or a train he hears the next stop, and at a stop which key lets him out. */
  const along = (on: Aboard): void => {
    /** From one without doors he steps off when he likes. */
    if (on.open === undefined) {
      if (offered.within && (!open || (on.v < STROLLS && !see("told")))) {
        const other = on.takes
          ? { says: on.takes.says, action: "board" }
          : on.rings
            ? { says: on.ringing ?? GONG, action: "jump" }
            : null;
        open = true;
        note({ symbol: "", says: on.leaves ?? OUT, action: "arms", ...(other && { other }) }, REMINDS);
      }
      return;
    }
    if (on.next !== undefined && on.next !== next) {
      next = on.next;
      if (next) note({ symbol: "", says: next }, SHOW * 2);
    }
    if (on.open !== open) {
      open = on.open;
      if (open)
        note(
          {
            symbol: "",
            says: OUT,
            action: "arms",
            ...(on.takes && { other: { says: on.takes.says, action: "board" } }),
          },
          STAYS,
        );
      else if (on.takes && offered.within) note({ symbol: "", says: on.takes.says, action: "board" }, SHOW * 3);
      else if (see("notice").says === OUT) hush();
    }
    if (on.tries && !twice(asked, now())) asks(on);
    on.tries = false;
  };
  input.on("sit", () => {
    if (walker.seated()) return off();
    const to = seat() ?? (lately && free() && now() - lately.t < LATELY ? lately.seat : null);
    if (!to || !walker.sit(to)) return false;
    lately = null;
    offered.ride = false;
    offered.seated = true;
    if (see("notice").action) hush();
    return true;
  });
  return {
    step: (dt) => {
      if (offered.off) {
        offered.off = false;
        if (walker.seated()) walker.sit(null);
      }
      offered.seated = walker.seated();
      hails.him =
        !walker.seated() && walker.eye() !== null && walker.speed() < STROLLS && !walker.trip() && free() ? him : null;
      if (hails.him) Object.assign(him, { x: me.x, y: me.y, z: walker.eye(), look: me.look });
      const on = walker.aboard();
      if (on) along(on);
      else {
        next = "";
        open = false;
      }
      if (walker.seated()) {
        offered.ride = false;
        if (on?.open !== false && (see("hand") !== "empty" || world.get().game !== "none")) walker.sit(null);
        offered.now = false;
        if ((rested += dt) >= TELLS) {
          if (!walker.stands()) happen("sat", undefined, rested);
          rested = 0;
        }
        return;
      }
      if ((since += dt) < LOOKS) return;
      since = 0;
      said += LOOKS;
      /** What else he could take or do here goes before a bench, and so does news. A bus is there for some seconds only, so it goes before them. */
      const found = seat(),
        both = found?.on !== undefined && offered.prize,
        best = both ? null : found,
        to = best?.on || !see("told") || mine() ? best : null,
        now = to?.on?.says ?? SAYS;
      offered.ride = to?.on !== undefined;
      offered.second = both && found?.on ? `Ride the ${found.on.what ?? "bus"}` : null;
      if (both && found?.on) {
        lately = { seat: found, t: performance.now() / 1000 };
        found.on.holds?.();
      }
      if (to?.on) {
        lately = { seat: to, t: performance.now() / 1000 };
        to.on.holds?.();
      }
      offered.now = to !== null;
      if (!offered.now) {
        if (mine()) hush();
        return;
      }
      if (mine() && now === says && said < AGAIN) return;
      says = now;
      said = 0;
      note(
        {
          symbol: "",
          says: to?.on?.takes?.direct ? "Ride the train" : says,
          action: "arms",
          ...(to?.on?.takes?.direct && { other: { says: to.on.takes.says, action: "board" } }),
        },
        SHOW,
      );
    },
  };
};
