import { input } from "../controls";
import { me } from "../core";
import { type State, world } from "../world";
import type { Player } from "./player";

const ORDER: State["camera"][] = ["eyes", "shoulder", "photo"], FADE = "opacity 0.25s";
export const views = (player: Player): void => {
  const panels = document.querySelector<HTMLElement>("#ui");
  let before: State["camera"] = "eyes", lent = false, last: State["ride"] = "bike";
  const show = (on: boolean) => { if (panels) { panels.style.transition = FADE; panels.style.opacity = on ? "" : "0"; panels.inert = !on; } };
  const back = () => world.set({ camera: before === "photo" ? "eyes" : before });
  if (world.get().camera === "photo") world.set({ camera: "eyes" });
  if (world.get().ride !== "walk") last = world.get().ride;
  input.on("view", () => world.set({ camera: ORDER[(ORDER.indexOf(world.get().camera) + 1) % ORDER.length] }));
  input.on("board", () => { if (world.get().camera !== "photo") world.set({ ride: world.get().ride === "walk" ? (me.dream ? "board" : last === "board" ? "bike" : last) : "walk" }); });
  input.on("panels", () => show(panels?.inert ?? false));
  input.on("unphoto", back);
  input.on("longer", () => player.zoom(0.8));
  input.on("wide", () => player.zoom(1.25));
  world.on((now, old) => {
    if (now.camera !== old.camera) { before = old.camera; const on = now.camera === "photo"; input.layer("photo", on); show(!on); }
    if (now.ride === old.ride) return;
    if (now.ride !== "walk") { last = now.ride; if (now.camera === "eyes") { lent = true; world.set({ camera: "shoulder" }); } }
    else if (lent) { lent = false; if (now.camera === "shoulder") world.set({ camera: "eyes" }); }
  });
};
