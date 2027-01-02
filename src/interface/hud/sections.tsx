import { cn } from "cn";
import { useEffect, useRef } from "react";
import { input } from "../../base/core/controls.ts";
import { stops } from "./focus-navigation.ts";
import type { Inside } from "./page.tsx";
import { Hint } from "./stick-navigation.tsx";
import { Button } from "./ui/button.tsx";

export const Sections = <T extends string>({
  items,
  now,
  go,
  inside,
  turns = true,
}: {
  items: readonly { value: T; label: string }[];
  now: T;
  go: (value: T) => void;
  inside: Inside;
  turns?: boolean;
}) => {
  const list = useRef<HTMLUListElement>(null),
    seen = useRef(now),
    pressed = useRef(false);
  useEffect(() => {
    if (!turns) return;
    const by = (n: number) => () =>
      go(items[(items.findIndex(({ value }) => value === now) + n + items.length) % items.length].value);
    input.on("nextpart", by(1));
    input.on("lastpart", by(-1));
    return () => {
      input.on("nextpart", () => undefined);
      input.on("lastpart", () => undefined);
    };
  }, [turns, items, now, go]);
  useEffect(() => {
    const all = inside.current;
    if (seen.current === now || !all) return;
    seen.current = now;
    all.scrollTop = 0;
    if (pressed.current) {
      pressed.current = false;
      return;
    }
    const own = stops(all).filter((e) => !list.current?.contains(e));
    (own.find((e) => e.ariaCurrent) ?? own[0])?.focus({ preventScroll: true });
    if (document.activeElement instanceof HTMLElement) document.activeElement.scrollIntoView({ block: "nearest" });
  }, [now, inside]);
  return (
    <div className="mb-6 -ml-3 flex items-center gap-2">
      {turns && <Hint action="lastpart" />}
      <ul ref={list} className="flex flex-wrap gap-1">
        {items.map(({ value, label }) => (
          <li key={value}>
            <Button
              variant="ghost"
              aria-current={value === now || undefined}
              onClick={() => {
                pressed.current = value !== now;
                go(value);
              }}
              className={cn(
                "h-10 rounded-full px-4 text-[.9375rem] max-sm:px-3 font-semibold outline-none in-data-[by=keys]:focus:ringing",
                value === now && "bg-pressed",
              )}
            >
              {label}
            </Button>
          </li>
        ))}
      </ul>
      {turns && <Hint action="nextpart" />}
    </div>
  );
};
