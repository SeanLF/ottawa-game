import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { keyOn } from "../controls/family.ts";
import { cap, PadGlyph, Shown } from "./glyphs";
import { Button } from "./ui/button";
import { Kbd } from "./ui/kbd";
import { useView } from "./view";

/** The key or the button of an action in one square, so a change of device moves nothing. Return is an arrow there, as on the key itself. */
export const Mark = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), c = useView("keys").find((one) => one.action === action), key = c?.keyboard[0], k = keyOn(useView("family"), c?.gamepad);
  if (device === "touch" || !(key || k)) return null;
  return (
    <span className={cn("grid size-6 shrink-0 place-items-center *:col-start-1 *:row-start-1", className)}>
      {key && <Shown on={device === "mouse"}><Kbd className="h-5.5 min-w-5.5 rounded-md bg-[color-mix(in_srgb,currentColor_16%,transparent)] px-1 text-[0.6875rem] font-semibold text-inherit">{key === "Enter" ? "↵" : cap(key)}</Kbd></Shown>}
      {k && <Shown on={device === "pad"}><PadGlyph k={k} solid className="size-6" /></Shown>}
    </span>
  );
};
/** A button that a key or a controller presses too: first the mark, then the word, close together. */
export const Act = ({ action, children, className, ...props }: ComponentProps<typeof Button> & { action: string; children: ReactNode }) => <Button className={cn("gap-2", className)} {...props}><Mark action={action} /><span>{children}</span></Button>;
