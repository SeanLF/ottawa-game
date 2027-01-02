import { Command as CommandPrimitive } from "cmdk";
import { cn } from "cn";
import type * as React from "react";

import { Sf } from "@/interface/hud/glyphs.tsx";

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn("flex flex-col overflow-hidden rounded-lg bg-card text-popover-foreground", className)}
      {...props}
    />
  );
}

function CommandInput({ className, children, ...props }: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <label
      data-slot="command-input-wrapper"
      className="flex h-9 shrink-0 cursor-text items-center gap-1.5 pr-1.5 pl-2.25 touch:h-10"
    >
      <Sf name="magnifyingglass" className="size-4.5 text-muted-foreground" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "min-w-0 flex-1 bg-transparent text-sm outline-hidden select-text placeholder:text-muted-foreground touch:text-[max(1rem,16px)]",
          className,
        )}
        {...props}
      />
      {children}
    </label>
  );
}

function CommandList({ className, children, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn(
        "scrolls aims scroll-py-2 overflow-x-hidden overflow-y-auto border-t border-border p-2.5 outline-none",
        className,
      )}
      {...props}
    >
      <i aria-hidden className="glide halo" />
      {children}
    </CommandPrimitive.List>
  );
}

function CommandEmpty({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn("px-2 py-1.5 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground first-of-type:[&_[cmdk-group-heading]]:pt-0",
        className,
      )}
      {...props}
    />
  );
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "group/command-item aim flex h-8 cursor-pointer items-center gap-2.25 rounded-[7px] px-2 text-sm outline-hidden select-none data-selected:bg-muted aimed:bg-transparent touch:h-10.5",
        className,
      )}
      {...props}
    />
  );
}

function CommandShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn("ml-auto text-xs text-muted-foreground tabular-nums", className)}
      {...props}
    />
  );
}

export { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut };
