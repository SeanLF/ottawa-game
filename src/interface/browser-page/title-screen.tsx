import { words } from "../../base/core/translation.ts";
import "./hud-mount.css";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { input } from "../../base/core/controls.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { saves } from "../../play/saves/index.ts";
import { reads, up } from "../hud/credits.ts";
import { rove, wayOf } from "../hud/focus-navigation.ts";
import { Behind, Here, Rows, useRows } from "../hud/game-page.tsx";
import { useThumbs } from "../hud/stick-navigation.tsx";
import { useFrame, useView } from "../hud/view.ts";

const none = (): void => undefined;
const Title = () => {
  useSyncExternalStore(words.on, words.get);
  const page = useView("page"),
    rows = useRows(saves.goOn, false),
    all = useSyncExternalStore(saves.on, saves.get),
    inside = useRef<HTMLDivElement>(null);
  useFrame(() => {
    input.read(false);
  });
  useThumbs({ page: `title ${page}`, inside, leads: reads(page) ? "scroll" : "tiles", turn: none });
  useEffect(() => {
    const keys = (e: KeyboardEvent): void => {
      const way = wayOf(e);
      if (e.key === "Escape") show("page", up(see("page")));
      if (!way || !inside.current) return;
      if (reads(see("page"))) inside.current.scrollBy({ top: -way[1] * 160, behavior: "smooth" });
      else rove(inside.current, way);
      e.preventDefault();
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, []);
  if (page)
    return (
      <main
        ref={inside}
        tabIndex={-1}
        className="menu fixed inset-0 z-50 overflow-y-auto bg-(--well) px-12 pt-10 pb-16 text-foreground outline-none backdrop-blur-2xl max-sm:px-5"
      >
        <div className="mx-auto max-w-[75rem]">
          <Behind />
        </div>
      </main>
    );
  return (
    <main className="menu fixed inset-0 z-50 flex flex-col justify-end bg-linear-to-r from-black/70 via-black/25 to-transparent p-12 text-white max-sm:p-5">
      <h1 className="text-7xl leading-none font-bold tracking-tighter">Ottawa</h1>
      <p className="mt-2 text-lg">A free game</p>
      <p className="mb-7 min-h-6 text-lg opacity-80">{all.all.find((s) => s.id === all.branch.tip)?.place}</p>
      <div ref={inside} tabIndex={-1} className="-ml-4 w-84 max-w-full outline-none">
        <Rows rows={rows} className="hover:bg-white/15 in-data-[by=keys]:focus:bg-white/20" />
        <Here className="mt-4 opacity-80" />
      </div>
    </main>
  );
};
document.querySelector<HTMLElement>("#cover .info")?.setAttribute("hidden", "");
input.layer("sheet", true);
input.on("close", () => show("page", up(see("page"))));
const root = document.querySelector("#ui");
if (!root) throw new Error("no #ui");
createRoot(root).render(<Title />);
