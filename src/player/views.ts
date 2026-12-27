import { input } from "../core/controls";
import { offer, see, show as tell } from "../chrome/view";
import { uni } from "../core/core";
import { emotes } from "../emotes";
import { sky } from "../fly/sky.ts";
import { fits } from "../rides/needs.ts";
import { type State, world } from "../core/world";
import { owned, rows } from "./move.ts";
import type { Player } from "./player";

const FADE = "opacity 0.25s",
  LOOK = 300,
  TIMES = 5,
  /** Metres a second at which one can step out. */ STILL = 1.5;
export const views = (player: Player): void => {
  const panels = document.querySelector<HTMLElement>("#ui");
  let before: State["camera"] = "eyes",
    lent = false,
    wasOut = false,
    last: State["ride"] = "bike";
  const show = (on: boolean) => {
    if (panels) {
      panels.style.transition = FADE;
      panels.style.opacity = on ? "" : "0";
      panels.inert = !on;
    }
  };
  const back = () => world.set({ camera: before === "photo" ? "eyes" : before });
  /** On a ride, in the air and for a dance or a cartwheel the shoulder view is lent to him; what he chose himself comes back after it. */
  const lends = (): void => {
    const { ride, camera } = world.get(),
      out = ride !== "walk" || sky.up || sky.asks === "up" || emotes.outside();
    if (out === wasOut) return;
    wasOut = out;
    if (out && camera === "eyes") {
      lent = true;
      world.set({ camera: "shoulder" });
    }
    if (!out && lent) {
      lent = false;
      if (camera === "shoulder") world.set({ camera: "eyes" });
    }
  };
  if (world.get().camera === "photo") world.set({ camera: "eyes" });
  emotes.heard(lends);
  if (world.get().ride !== "walk" && owned(world.get().ride)) last = world.get().ride;
  /** The photo camera lies on the wheel, so this only steps in and out of his eyes. */
  input.on("view", () => {
    const { camera } = world.get();
    if (camera === "photo") back();
    else world.set({ camera: camera === "eyes" ? "shoulder" : "eyes" });
  });
  input.on("board", () => {
    if (world.get().camera !== "photo") world.set({ ride: world.get().ride === "walk" ? last : "walk" });
  });
  /** Out of anything with a motor once it stands, with the button that also took it. */
  input.on("leave", () => {
    const { ride, camera } = world.get();
    if (ride === "walk" || camera === "photo" || rows[ride].draw !== "motor" || player.pose().speed > STILL)
      return false;
    world.set({ ride: "walk" });
    return true;
  });
  input.on("photo", () => {
    if (world.get().camera === "photo") back();
    else world.set({ camera: "photo" });
  });
  input.on("panels", () => show(panels?.inert ?? false));
  input.on("unphoto", back);
  input.on("longer", () => player.zoom(0.8));
  input.on("wide", () => player.zoom(1.25));
  input.on("lace", () => {
    if (!iced || world.get().ride !== "walk") return false;
    world.set({ ride: "skates" });
    return true;
  });
  let said = 0,
    iced = false,
    opened = false,
    usual: State["ride"] | null = null;
  setInterval(() => {
    lends();
    if (!opened && see("ready")) {
      opened = true;
      const { ride: was } = world.get(),
        ride = fits(was, uni.uSeason.value.x);
      if (ride !== was) world.set({ ride });
    }
    const now = player.onIce(),
      { ride, camera } = world.get();
    /** Said again while he stands on the ice in his boots, for the first time may lie behind the loading screen. */
    if (
      now &&
      ride === "walk" &&
      camera !== "photo" &&
      see("ready") &&
      see("hand") === "empty" &&
      !player.seated() &&
      !see("told") &&
      said < TIMES
    ) {
      said += 1;
      offer("arms", "Put on the ice skates");
    }
    if (now === iced) return;
    iced = now;
    said = 0;
    if (now && ride === "walk") {
      usual = last;
      last = "skates";
    } else if (!now && usual && ride === "walk") {
      last = usual;
      usual = null;
    } else if (!now && ride === "skates" && camera !== "photo") offer("board", "Take off the ice skates");
  }, LOOK);
  world.on((now, old) => {
    if (now.camera !== old.camera) {
      before = old.camera;
      const on = now.camera === "photo";
      input.layer("photo", on);
      show(!on);
    }
    if (now.ride === old.ride) return;
    tell("told", false);
    if (now.ride !== "walk" && owned(now.ride)) last = now.ride;
    lends();
  });
};
