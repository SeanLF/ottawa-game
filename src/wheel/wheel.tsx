import { cn } from "cn";
import { Kbd } from "../chrome/ui/kbd";
import { Keys, PadGlyph, Sf } from "../chrome/glyphs";
import { useView } from "../chrome/view";
import { barred, lit, pushed, wheel } from ".";
import { pages } from "./slots.ts";

/** The ring of Steer: a hole of 84, a band of 92, and what is chosen grows. */
const HOLE = 84, BAND = 92, ACROSS = 2 * (HOLE + BAND), OUT = HOLE + BAND / 2, FULL = 8, REST = 250;
let turned = 0;
/** Held open by one button: what he has, what he rides and what he plays. */
export const Wheel = () => {
  const now = useView("wheel"), quick = useView("quick"), pad = useView("device") === "pad";
  useView("hand");
  if (!now) return null;
  const { slots } = pages[now.page], s = now.at === null ? null : slots[now.at], wants = s && barred(s);
  return (
    <div role="menu" aria-label="Quick wheel" className="fixed inset-0 z-30 grid cursor-none place-items-center bg-black/20" onPointerMove={(e) => pushed(e.movementX, e.movementY)} onClick={wheel.take}
      onWheel={(e) => { if (e.timeStamp - turned > REST && Math.abs(e.deltaY) > 2) { turned = e.timeStamp; wheel.turn(Math.sign(e.deltaY)); } }}>
      <div className="relative rounded-full bg-card/95 shadow-lift transition-[opacity,scale] duration-120 ease-sheet starting:scale-96 starting:opacity-0 motion-reduce:starting:scale-100" style={{ width: ACROSS, height: ACROSS }}>
        {slots.map((one, n) => {
          const way = n / slots.length * 2 * Math.PI, number = quick.indexOf(one.id), at = n === now.at;
          return (
            <span key={one.id} role="menuitem" aria-label={one.says} aria-current={lit(one) || undefined} style={{ left: ACROSS / 2 + OUT * Math.sin(way), top: ACROSS / 2 - OUT * Math.cos(way) }}
              className={cn("absolute grid size-14 -translate-1/2 place-items-center rounded-full transition-[background-color,color,scale] duration-100", at ? "scale-116 bg-ring text-white" : lit(one) ? "bg-ring/15 text-ring" : "text-foreground/80", barred(one) && "opacity-35")}>
              <Sf name={one.symbol} className={slots.length > FULL ? "size-7.5" : "size-9"} />
              {number >= 0 && <small className={cn("absolute right-0.5 bottom-0 text-[11px] tabular-nums", at ? "text-white/80" : "text-muted-foreground")}>{number + 1}</small>}
            </span>
          );
        })}
        <div className="absolute inset-0 m-auto flex size-40 flex-col items-center justify-center gap-0.5 text-center">
          <b className="text-[15px] font-semibold">{s?.says ?? pages[now.page].says}</b>
          <span className="h-4 text-xs text-muted-foreground">{wants ? `Needs ${wants.toLowerCase()}` : s && lit(s) ? "In use" : ""}</span>
          <span className="relative mt-1.5 flex gap-1.5">{pages.map(({ says }, n) => <i key={says} className={cn("size-1.5 rounded-full", n === now.page ? "bg-foreground" : "bg-foreground/25")} />)}</span>
        </div>
      </div>
      <ul className="absolute top-[calc(50%+194px)] flex gap-4 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-lift *:flex *:items-center *:gap-1.5">
        {pad && <li><PadGlyph k="Gamepad_Right2D" />Choose</li>}
        <li><Keys action="nextpage" />{pages[(now.page + 1) % pages.length].says}</li>
        {!pad && <li><Kbd>1–8</Kbd>Give it a number</li>}
        <li><Keys action="unwheel" />Leave it</li>
      </ul>
    </div>
  );
};
