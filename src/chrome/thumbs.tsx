import { useEffect, useRef } from "react";
import { input, layered, type PadKey } from "../core/controls";
import { native } from "../controls/console.ts";
import { keyOn } from "../controls/family.ts";
import { cap, PadGlyph, Sf } from "./glyphs";
import type { Leads } from "./leads.ts";
import type { Inside } from "./page";
import { rove } from "./rove.ts";
import { push, rest, type Way } from "./split.ts";
import { Kbd } from "./ui/kbd";
import { useFrame, useView } from "./view";

const byKeys = () => document.documentElement.dataset.by === "keys";
const SPEED = 1100,
  inMenu = layered("sheet");
/** Keys on a keyboard, buttons on a controller, nothing on a touch screen. It stands in menus only, so the buttons are the ones that this maker has for yes and back. */
export const Cap = ({ keys, buttons }: { keys: readonly string[]; buttons: readonly PadKey[] }) => {
  const device = useView("device"),
    family = useView("family");
  if (device === "touch" || !(device === "pad" ? buttons : keys).length) return null;
  return (
    <span className="flex gap-1">
      {device === "pad"
        ? buttons.map((k) => <PadGlyph key={k} k={native(family, k)} className="size-6" />)
        : keys.map((k) => (
            <Kbd key={k} className="h-6 min-w-6 rounded-md">
              {cap(k)}
            </Kbd>
          ))}
    </span>
  );
};
/** The key or the button of the menu itself; what stands under it keeps its own. */
export const Hint = ({
  action,
  or,
}: {
  action: string /** The symbol where this hand has no key for it. */;
  or?: string;
}) => {
  const c = inMenu.find((one) => one.action === action),
    k = keyOn(useView("family"), c?.gamepad),
    device = useView("device");
  if (or && (device === "touch" || !(device === "pad" ? k : c?.keyboard.length)))
    return <Sf name={or} className="size-4.5" />;
  return <Cap keys={c?.keyboard.slice(0, 1) ?? []} buttons={k ? [k] : []} />;
};
/** D-pad and left stick choose, the right stick scrolls, L1 and R1 turn the page. `felt` hears every push. */
export const useThumbs = ({
  page,
  inside,
  leads,
  turn,
  felt,
}: {
  page: string;
  inside: Inside;
  leads: Leads;
  turn: (by: number) => void;
  felt?: (way: Way) => void;
}): void => {
  const held = useRef(rest),
    tiles = leads === "tiles",
    rows = leads === "rows";
  useEffect(() => {
    input.on("nexttab", () => turn(1));
    input.on("lasttab", () => turn(-1));
    if (!rows)
      input.on("pick", () => {
        if (tiles && inside.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click();
      });
    const all = inside.current;
    if (!all) return;
    all.scrollTop = 0;
    if (!byKeys() || rows) return;
    if (tiles) rove(all, [0, 0]);
    else all.focus({ preventScroll: true });
  }, [page, turn, inside, tiles, rows]);
  useFrame((dt) => {
    const all = inside.current;
    if (!all) return;
    const leaf = input.stick("leaf")[1];
    if (leaf) all.scrollTop -= leaf * SPEED * dt;
    if (rows) return;
    const [next, way] = push(held.current, input.stick("adjust"), dt);
    held.current = next;
    if (way) felt?.(way);
    if (way && !(tiles && rove(all, way))) all.scrollBy({ top: -way[1] * 160, behavior: "smooth" });
  });
};
