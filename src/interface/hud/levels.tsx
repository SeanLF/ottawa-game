import { cn } from "cn";
import { useEffect } from "react";
import { input } from "../../base/core/controls.ts";
import { show } from "../../base/core/ui-store.ts";
import { Cue } from "./glyphs.tsx";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group.tsx";
import { useView } from "./view.ts";

export const Levels = ({ className }: { className?: string }) => {
  const floor = useView("floor"),
    all = useView("floors"),
    size = useView("map"),
    pad = useView("device") === "pad",
    drives = floor !== null && all.length > 1 && size === "large";
  useEffect(() => {
    input.layer("levels", drives);
    return () => input.layer("levels", false);
  }, [drives]);
  useEffect(() => {
    const go = (by: number) => {
      const up = [...all].sort((a, b) => a - b),
        next = up[up.indexOf(floor ?? 0) + by];
      if (next !== undefined) show("floor", next);
    };
    input.on("upper", () => go(1));
    input.on("lower", () => go(-1));
  });
  if (floor === null || all.length < 2 || size === "small") return null;
  const big = pad && drives;
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 rounded-lg bg-card p-0.5 shadow-lift",
        big && "rounded-xl p-1",
        className,
      )}
    >
      {big && <Cue action="upper" className="mt-0.5 size-6.5" />}
      <ToggleGroup
        aria-label="Level"
        orientation="vertical"
        spacing={0}
        value={[String(floor)]}
        onValueChange={([v]) => {
          if (v) show("floor", Number(v));
        }}
        className="flex flex-col"
      >
        {[...all]
          .sort((a, b) => b - a)
          .map((level) => (
            <ToggleGroupItem
              key={level}
              value={String(level)}
              aria-label={`Level ${level}`}
              className={cn(
                "size-7 min-w-0 rounded-[7px]! bg-transparent! p-0! text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-96 aria-pressed:bg-ring! aria-pressed:text-white touch:size-10",
                big && "size-10 text-base",
              )}
            >
              {level}
            </ToggleGroupItem>
          ))}
      </ToggleGroup>
      {big && <Cue action="lower" className="mb-0.5 size-6.5" />}
    </div>
  );
};
