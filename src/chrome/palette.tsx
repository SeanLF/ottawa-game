import { useEffect, useState } from "react";
import { english } from "./places";
import { type Entry, pages, seek } from "./entries.ts";
import { Sf } from "./glyphs";
import { settings } from "./settings";
import { sections } from "../you/sections.ts";
import { NAMES } from "./tabs.ts";
import { Button } from "./ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, CommandShortcut } from "./ui/command";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Kbd } from "./ui/kbd";
import { useSeen } from "./seen.ts";

/** Finds a page or a single setting while the menu is open. The key opens and closes it at once. */
export const Palette = ({ go }: { go: (to: Entry) => void }) => {
  const [open, setOpen] = useState(false),
    [text, setText] = useState(""),
    found = text.trim().length > 1 ? seek([...pages, ...settings(), ...sections], text) : pages;
  useSeen(open);
  const turn = (to: boolean) => {
    setText("");
    setOpen(to);
  };
  useEffect(() => {
    const keys = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.repeat || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      e.stopPropagation();
      turn(!open);
    };
    addEventListener("keydown", keys, true);
    return () => removeEventListener("keydown", keys, true);
  }, [open]);
  return (
    <>
      <Button
        variant="ghost"
        aria-label="Search the menu"
        onClick={() => turn(true)}
        className="h-10 gap-2 rounded-full bg-muted px-3.5 text-muted-foreground max-sm:px-2.5"
      >
        <Sf name="magnifyingglass" className="size-5" />
        <Kbd className="max-sm:hidden thumbs:hidden">{/Mac|iP/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</Kbd>
      </Button>
      <Dialog open={open} onOpenChange={turn}>
        <DialogContent
          showCloseButton={false}
          finalFocus={false}
          className="menu top-[16dvh] w-120 touch:slim:top-3.5 touch:low:top-2 touch:low:w-(--across) touch:low:max-w-184 touch:low:[&_[cmdk-list-sizer]]:grid touch:low:[&_[cmdk-list-sizer]]:grid-cols-2 translate-y-0 gap-0 overflow-hidden rounded-3xl bg-[#262c32] p-0 ring-1 ring-white/12 transition-none"
        >
          <DialogTitle className="sr-only">Search the menu</DialogTitle>
          <Command
            className="bg-transparent [&_.halo]:rounded-xl [&_.halo]:bg-pressed [&_.halo]:shadow-none [&_[cmdk-item]]:h-10 [&_[cmdk-item]]:text-[.9375rem] [&_[data-slot=command-input-wrapper]]:h-12 [&_[data-slot=command-input-wrapper]]:px-4"
            shouldFilter={false}
            vimBindings={false}
            loop
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                turn(false);
              }
            }}
          >
            <CommandInput
              autoFocus
              value={text}
              onValueChange={setText}
              placeholder="Search the menu"
              className="h-12 text-[.9375rem]"
            />
            <CommandList className="max-h-[min(26rem,60dvh)] touch:slim:max-h-[calc(var(--seen,100dvh)-5rem)] touch:low:max-h-[calc(var(--seen,100dvh)-4rem)] touch:low:py-1">
              <CommandEmpty>Nothing found</CommandEmpty>
              {found.map((e) => (
                <CommandItem
                  key={`${e.tab} ${e.id ?? ""}`}
                  value={`${e.tab} ${e.id ?? ""}`}
                  onSelect={() => {
                    turn(false);
                    go(e);
                  }}
                >
                  <Sf name={e.symbol} className="size-4.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{english(e.says)}</span>
                  {e.id && <CommandShortcut>{NAMES[e.tab].says}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
};
