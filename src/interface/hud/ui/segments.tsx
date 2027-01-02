import { cn } from "cn";
import { Glide } from "./sliding-highlight.tsx";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group.tsx";

export const Segments = <T extends string>({
  says,
  items,
  value,
  set,
  className,
  each,
}: {
  says?: string;
  items: readonly { value: T; label: string }[];
  value: T | null;
  set: (value: T) => void;
  className?: string;
  each?: string;
}) => (
  <ToggleGroup
    aria-label={says}
    spacing={0}
    value={value ? [value] : []}
    onValueChange={([next]) => {
      const one = items.find((i) => i.value === next);
      if (one) set(one.value);
    }}
    className={cn("chooses flex w-full rounded-lg bg-muted p-0.5", className)}
  >
    <Glide on="[aria-pressed=true]" className="thumb" />
    {items.map((i) => (
      <ToggleGroupItem
        key={i.value}
        value={i.value}
        className={cn(
          "h-7 min-w-0 flex-auto rounded-[7px]! bg-transparent! px-1.5! text-xs font-semibold text-muted-foreground relative z-1 hover:text-foreground active:scale-96 aria-pressed:text-foreground touch:h-9",
          each,
        )}
      >
        {i.label}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);
