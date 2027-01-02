import { input } from "../../base/core/controls.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { offer, see, show as tell } from "../../base/core/ui-store.ts";
import { type State, world } from "../../base/core/world-settings.ts";
import { emotes } from "../emotes/index.ts";
import { sky } from "../flying/balloon-controls.ts";
import { fits } from "../rides/surface-needs.ts";
import { leaving } from "./dismount-request.ts";
import { owned, rows } from "./move.ts";
import type { Player } from "./player.ts";

const FADE = "opacity 0.25s",
  LOOK = 300,
  TIMES = 5;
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
  input.on("view", () => {
    const { camera } = world.get();
    if (camera === "photo") back();
    else world.set({ camera: camera === "eyes" ? "shoulder" : "eyes" });
  });
  input.on("board", () => {
    if (world.get().camera === "photo") return;
    if (world.get().ride === "walk") world.set({ ride: last });
    else if (!leaving.ask()) world.set({ ride: "walk" });
  });
  input.on("leave", () => {
    const { ride, camera } = world.get();
    if (ride === "walk" || camera === "photo" || rows[ride].draw !== "motor") return false;
    if (leaving.ask()) return true;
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
