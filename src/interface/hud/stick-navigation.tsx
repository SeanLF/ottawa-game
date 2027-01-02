import { useEffect, useRef } from "react";
import type { PadKey } from "../../base/contracts/controls.ts";
import { native } from "../../base/controls/gamepad-button-mapping.ts";
import { keyOn } from "../../base/controls/gamepad-types.ts";
import { cap } from "../../base/controls/key-labels.ts";
import { input, layered } from "../../base/core/controls.ts";
import { rove } from "./focus-navigation.ts";
import { push, rest, type Way } from "./gamepad-keyboard-layout.ts";
import { PadGlyph, Sf } from "./glyphs.tsx";
import type { Leads } from "./menu-actions.ts";
import type { Inside } from "./page.tsx";
import { Kbd } from "./ui/kbd.tsx";
import { useFrame, useView } from "./view.ts";

const byKeys = () => document.documentElement.dataset.by === "keys";
const SPEED = 1100,
  inMenu = layered("sheet");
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
export const Hint = ({ action, or }: { action: string; or?: string }) => {
  const c = inMenu.find((one) => one.action === action),
    k = keyOn(useView("family"), c?.gamepad),
    device = useView("device");
  if (or && (device === "touch" || !(device === "pad" ? k : c?.keyboard.length)))
    return <Sf name={or} className="size-4.5" />;
  return <Cap keys={c?.keyboard.slice(0, 1) ?? []} buttons={k ? [k] : []} />;
};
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
