import { cn } from "cn";
import { Kbd } from "../chrome/ui/kbd";
import { Keys, Sf } from "../chrome/glyphs";
import { useView } from "../chrome/view";
import { barred, lit, pushed, wheel } from ".";
import { pages } from "./slots.ts";

/** Taken by `shoot.ts` of the models that stand in the city. What has none keeps its symbol. */
const pictures = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
/** The ring of Steer, a little wider for the pictures. What is chosen grows, and its wedge lights up. */
const HOLE = 90, BAND = 106, EDGE = 5, ACROSS = 2 * (HOLE + BAND), OUT = HOLE + BAND / 2, FULL = 8, REST = 250;
const wedge = (n: number, of: number): string => {
  const inner = HOLE + EDGE, outer = HOLE + BAND - EDGE, at = (r: number, side: number): string => { const a = (n + side / 2) / of * 2 * Math.PI, gap = side * EDGE / 2; return `${(r * Math.sin(a) - gap * Math.cos(a)).toFixed(1)} ${(-r * Math.cos(a) - gap * Math.sin(a)).toFixed(1)}`; };
  return `M${at(outer, -1)}A${outer} ${outer} 0 0 1 ${at(outer, 1)}L${at(inner, 1)}A${inner} ${inner} 0 0 0 ${at(inner, -1)}Z`;
};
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
        <svg viewBox={`${-ACROSS / 2} ${-ACROSS / 2} ${ACROSS} ${ACROSS}`} className="absolute inset-0 size-full" aria-hidden>
          {slots.map((one, n) => (n === now.at || lit(one)) && <path key={one.id} d={wedge(n, slots.length)} strokeWidth="6" strokeLinejoin="round" className={n === now.at ? "fill-ring/22 stroke-ring/22" : "fill-foreground/7 stroke-foreground/7"} />)}
        </svg>
        {slots.map((one, n) => {
          const way = n / slots.length * 2 * Math.PI, number = quick.indexOf(one.id), at = n === now.at, picture = pictures[`./pictures/${one.id}.webp`], big = slots.length <= FULL;
          return (
            <span key={one.id} role="menuitem" aria-label={one.says} aria-current={lit(one) || undefined} style={{ left: ACROSS / 2 + OUT * Math.sin(way), top: ACROSS / 2 - OUT * Math.cos(way) }}
              className={cn("absolute grid -translate-1/2 place-items-center transition-[scale] duration-120 ease-sheet", big ? "size-21" : slots.length <= FULL * 1.5 ? "size-18" : "size-16", at && "scale-118", barred(one) && "opacity-35 grayscale")}>
              {picture ? <img src={picture} alt="" draggable={false} className="size-full drop-shadow-[0_2px_3px_rgb(0_0_0/0.28)]" /> : <Sf name={one.symbol} className="size-10 text-foreground/85" />}
              {number >= 0 && <small className="absolute right-0 bottom-0 text-[11px] tabular-nums text-muted-foreground">{number + 1}</small>}
            </span>
          );
        })}
        <div className="absolute inset-0 m-auto flex size-42 flex-col items-center justify-center gap-0.5 text-center">
          <b className="text-[15px] font-semibold">{s?.says ?? pages[now.page].says}</b>
          <span className="h-4 text-xs text-muted-foreground">{wants ? `Needs ${wants.toLowerCase()}` : s && lit(s) ? "In use" : ""}</span>
          <span className="relative mt-1.5 flex gap-1.5">{pages.map(({ says }, n) => <i key={says} className={cn("size-1.5 rounded-full", n === now.page ? "bg-foreground" : "bg-foreground/25")} />)}</span>
        </div>
      </div>
      <ul className="absolute top-[calc(50%+214px)] flex gap-4 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-lift *:flex *:items-center *:gap-1.5">
        {pad && <li><Keys action="point" />Choose</li>}
        <li><Keys action="nextpage" />{pages[(now.page + 1) % pages.length].says}</li>
        {!pad && <li><Kbd>1–8</Kbd>Give it a number</li>}
        <li><Keys action="unwheel" />Leave it</li>
      </ul>
    </div>
  );
};
