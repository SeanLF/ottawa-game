import { cn } from "cn";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { show, useView } from "./view";

export const Levels = ({ className }: { className?: string }) => {
  const floor = useView("floor"), all = useView("floors"), size = useView("map");
  if (floor === null || size === "small") return null;
  return (
    <ToggleGroup aria-label="Level" orientation="vertical" spacing={0} value={[String(floor)]} onValueChange={([v]) => { if (v) show("floor", Number(v)); }} className={cn("flex flex-col rounded-lg bg-card p-0.5 shadow-lift", className)}>
      {[...all].sort((a, b) => b - a).map((level) => <ToggleGroupItem key={level} value={String(level)} aria-label={`Level ${level}`} className="size-7 min-w-0 rounded-[7px]! bg-transparent! p-0! text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-96 aria-pressed:bg-ring! aria-pressed:text-white touch:size-10">{level}</ToggleGroupItem>)}
    </ToggleGroup>
  );
};
