import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { keyOn } from "../../base/controls/gamepad-types.ts";
import { cap } from "../../base/controls/key-labels.ts";
import { PadGlyph, Shown } from "./glyphs.tsx";
import { Button } from "./ui/button.tsx";
import { Kbd } from "./ui/kbd.tsx";
import { useView } from "./view.ts";

export const Mark = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"),
    c = useView("keys").find((one) => one.action === action),
    key = c?.keyboard[0],
    k = keyOn(useView("family"), c?.gamepad);
  if (device === "touch" || !(key || k)) return null;
  return (
    <span className={cn("grid h-5 min-w-5 shrink-0 place-items-center *:col-start-1 *:row-start-1", className)}>
      {key && (
        <Shown on={device === "mouse"}>
          <Kbd className="h-5 min-w-5 rounded-full bg-[color-mix(in_srgb,currentColor_12%,transparent)] px-1.5 text-[0.6875rem] leading-none font-semibold text-inherit">
            {key === "Enter" ? "↵" : cap(key)}
          </Kbd>
        </Shown>
      )}
      {k && (
        <Shown on={device === "pad"}>
          <PadGlyph k={k} className="size-5.5" />
        </Shown>
      )}
    </span>
  );
};
export const Act = ({
  action,
  children,
  className,
  ...props
}: ComponentProps<typeof Button> & { action: string; children: ReactNode }) => (
  <Button className={cn("h-8 gap-2 rounded-full pr-3.5 pl-1.5 touch:pl-3.5", className)} {...props}>
    <Mark action={action} />
    <span>{children}</span>
  </Button>
);
