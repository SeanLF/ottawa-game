import { useSyncExternalStore } from "react";
import { keyOn } from "../../base/controls/gamepad-types.ts";
import { cap } from "../../base/controls/key-labels.ts";
import { layered } from "../../base/core/controls.ts";
import { say } from "../../base/core/translation.ts";
import { world } from "../../base/core/world-settings.ts";
import { PadGlyph } from "../../interface/hud/glyphs.tsx";
import { Kbd } from "../../interface/hud/ui/kbd.tsx";
import { useView } from "../../interface/hud/view.ts";
import { rows } from "../player/move.ts";
import { doable, type Trick } from "./rules.ts";

const jump = layered().find((c) => c.action === "jump"),
  look = layered().find((c) => c.action === "look");
const arrowOf = ({ way }: Trick): { side: string; sign: string } | null =>
  !way
    ? null
    : way[0]
      ? { side: way[0] < 0 ? "-x" : "+x", sign: way[0] < 0 ? "←" : "→" }
      : { side: way[1] < 0 ? "-y" : "+y", sign: way[1] < 0 ? "↓" : "↑" };
const Press = ({ row }: { row: Trick }) => {
  const device = useView("device"),
    tab = useView("tab"),
    pad = device === "pad" || tab === "pad",
    family = useView("family"),
    to = arrowOf(row),
    hop = keyOn(family, jump?.gamepad),
    stick = pad ? keyOn(family, look?.gamepad) : null,
    arrow = look?.keyboard.find((k) => to && k.endsWith(to.side));
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {pad ? hop && <PadGlyph k={hop} className="size-6" /> : <Kbd>{cap(jump?.keyboard[0] ?? "")}</Kbd>}
      {to &&
        (stick ? (
          <span className="flex items-center gap-0.5">
            <PadGlyph k={stick} className="size-6" />
            <b className="font-semibold">
              {to.sign}
              {row.both ? " ←" : ""}
            </b>
          </span>
        ) : (
          arrow && <Kbd>{cap(arrow)}</Kbd>
        ))}
    </span>
  );
};
export const Tricks = () => {
  const { ride } = useSyncExternalStore(world.on, world.get),
    touch = useView("device") === "touch",
    all = ride === "walk" ? [] : doable(ride);
  if (touch || !all.length) return null;
  return (
    <section aria-label="Tricks" className="mx-auto mb-7 max-w-[76rem] rounded-2xl bg-muted px-5 pt-4 pb-3">
      <h2 className="text-[.9375rem] font-semibold">
        {say("Tricks")}: {say(rows[ride as keyof typeof rows].label)}
      </h2>
      <ul className="mt-2 grid grid-cols-3 gap-x-9 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {all.map((row) => (
          <li key={row.id} className="flex min-h-10 items-center justify-between gap-3 text-[.9375rem]">
            <span className="min-w-0">
              {say(row.says)}
              {row.how && <span className="block text-sm leading-4 text-muted-foreground">{say(row.how)}</span>}
            </span>
            <Press row={row} />
          </li>
        ))}
      </ul>
    </section>
  );
};
