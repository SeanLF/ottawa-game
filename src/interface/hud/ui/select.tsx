import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "cn";
import { Sf } from "@/interface/hud/glyphs.tsx";
import { clear } from "../popover-boundary.ts";

function Select<Value>({ ...props }: SelectPrimitive.Root.Props<Value>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectTrigger({ className, children, ...props }: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "flex h-7 shrink-0 cursor-default items-center gap-1.5 rounded-md bg-muted pr-2 pl-2.75 font-medium outline-none select-none data-popup-open:bg-pressed touch:h-9",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="flex">
        <Sf name="chevron.up.chevron.down" className="size-3" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectValue({ ...props }: SelectPrimitive.Value.Props) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectContent({ className, children, ...props }: SelectPrimitive.Popup.Props) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side="bottom"
        align="end"
        sideOffset={4}
        collisionBoundary={clear()}
        collisionPadding={14}
        alignItemWithTrigger={false}
        className="isolate z-40"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "max-h-(--available-height) min-w-45 origin-(--transform-origin) overflow-y-auto rounded-xl bg-popover p-1.25 text-sm text-popover-foreground shadow-sheet outline-hidden select-none transition-[opacity,scale] duration-150 ease-sheet data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
          {...props}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({ className, children, note, ...props }: SelectPrimitive.Item.Props & { note?: string }) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex h-7 cursor-default items-center gap-1.5 rounded-md pr-2.5 pl-6 outline-none data-disabled:text-muted-foreground data-highlighted:not-data-disabled:bg-ring data-highlighted:not-data-disabled:text-white touch:h-10",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemIndicator className="absolute left-1.75 flex">
        <Sf name="checkmark" className="size-2.75" />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText className="flex-1">{children}</SelectPrimitive.ItemText>
      {note && <span className="text-xs">{note}</span>}
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("mx-2.5 my-1.25 h-px bg-border", className)}
      {...props}
    />
  );
}

export { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue };
