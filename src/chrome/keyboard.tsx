import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { layered, mouse } from "../core/controls";
import { Sf } from "./glyphs";
import { say } from "../shell/words.ts";
import { boardOf, type KeyCap } from "./keycaps.ts";

const mapOnly = layered("map").filter(
  (c) => !layered().some((b) => b.action === c.action && b.keyboard.join() === c.keyboard.join()),
);
const board = boardOf(layered(), mapOnly);
const One = ({
  k: { code, cap, told },
  half,
  point,
}: {
  k: KeyCap;
  half: boolean;
  point: (k: KeyCap | null) => void;
}) => (
  <span
    data-code={code}
    onPointerEnter={() => point(told ? { code, cap, told } : null)}
    className={cn(
      "flex min-h-0 min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-lg px-1.75 py-1.5 leading-none transition-colors duration-100 data-down:bg-ring data-down:text-white",
      told ? "bg-foreground/14" : "bg-foreground/4 text-foreground/25",
      half && "items-center justify-center py-0",
    )}
  >
    <b className={cn("text-[.9375rem] font-semibold", half && "text-xs")}>{cap}</b>
    {!half && !!told?.word.length && (
      <span className="text-xs leading-3.5 tracking-tight text-balance">{told.word.map(say).join(", ")}</span>
    )}
  </span>
);
/** The keyboard with what each key does written on it. A key he presses lights up. */
export const Keyboard = () => {
  const root = useRef<HTMLDivElement>(null),
    [on, point] = useState<KeyCap | null>(null);
  useEffect(() => {
    const at = (code: string) => root.current?.querySelector(`[data-code="${CSS.escape(code)}"]`),
      all = board.flat().flatMap((p) => p.keys);
    const down = (e: KeyboardEvent) => {
        at(e.code)?.setAttribute("data-down", "");
        const k = all.find((one) => one.code === e.code);
        if (k?.told) point(k);
      },
      up = (e: KeyboardEvent) => {
        at(e.code)?.removeAttribute("data-down");
      },
      none = () => {
        for (const e of root.current?.querySelectorAll("[data-down]") ?? []) e.removeAttribute("data-down");
      };
    addEventListener("keydown", down, true);
    addEventListener("keyup", up, true);
    addEventListener("blur", none);
    return () => {
      removeEventListener("keydown", down, true);
      removeEventListener("keyup", up, true);
      removeEventListener("blur", none);
    };
  }, []);
  return (
    <div className="mx-auto max-w-[76rem]">
      <div ref={root} onPointerLeave={() => point(null)} className="grid gap-1.5">
        {board.map((row, n) => (
          <div key={n} className={cn("flex gap-1.5", n ? "h-15.5" : "h-11")}>
            {row.map((p) => (
              <span key={p.keys[0].code} className="flex min-w-0 flex-col gap-1" style={{ flex: `${p.wide} 1 0` }}>
                {p.keys.map((k) => (
                  <One key={k.code} k={k} half={p.keys.length > 1} point={point} />
                ))}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p role="status" className="mt-4 h-6 text-center text-base">
        {on?.told && (
          <>
            <b className="mr-2 font-semibold">{on.cap || "Space"}</b>
            <span>{on.told.says.map(say).join(". ")}</span>
          </>
        )}
      </p>
      <ul className="mt-4 flex justify-center gap-12">
        {mouse.map((m) => (
          <li key={m.says} className="flex items-center gap-3">
            <Sf name={m.symbol} className="size-7 text-muted-foreground" />
            <span className="grid">
              <b className="font-semibold">{m.says}</b>
              <span className="text-sm text-muted-foreground">{m.how}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
