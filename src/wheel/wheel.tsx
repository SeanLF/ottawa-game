import { cn } from "cn";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { factsOf } from "../chrome/facts.ts";
import { Keys, Sf } from "../chrome/glyphs";
import { Kbd } from "../chrome/ui/kbd";
import { useView } from "../chrome/view";
import { say } from "../shell/words.ts";
import { shelf } from "../taking/shelf.ts";
import { aboutOf, barred, lit, nameOf, numberOf, open, pushed, seenAs, slotsOf, wants as wanted, wheel } from ".";
import { pages, type Slot } from "./slots.ts";
import { shortest } from "./swing.ts";

/** The ring of Steer in the dress of the menu. The white wedge swings on a spring to what he points at, the short way round, as in the marking menu of Kokonut UI (MIT). */
const HOLE = 116, BAND = 112, EDGE = 3, OUTWARD = 9, ACROSS = 2 * (HOLE + BAND + OUTWARD), OUT = HOLE + BAND / 2, FULL = 8, REST = 250, rem = (px: number): string => `${px / 16}rem`;
/** The whole ring, for a page with one thing: a wedge that begins where it ends would be no wedge. */
const whole = (further = 0): string => { const inner = HOLE + EDGE, outer = HOLE + BAND - EDGE + further; return [outer, inner].map((r, k) => `M0 ${-r}A${r} ${r} 0 1 ${1 - k} 0 ${r}A${r} ${r} 0 1 ${1 - k} 0 ${-r}Z`).join(""); };
const wedge = (n: number, of: number, further = 0): string => {
  if (of === 1) return whole(further);
  const inner = HOLE + EDGE, outer = HOLE + BAND - EDGE + further, at = (r: number, side: number): string => { const a = (n + side / 2) / of * 2 * Math.PI, gap = side * (EDGE + 3); return `${(r * Math.sin(a) - gap * Math.cos(a)).toFixed(1)} ${(-r * Math.cos(a) - gap * Math.sin(a)).toFixed(1)}`; };
  return `M${at(outer, -1)}A${outer} ${outer} 0 0 1 ${at(outer, 1)}L${at(inner, 1)}A${inner} ${inner} 0 0 0 ${at(inner, -1)}Z`;
};
const scenes = import.meta.glob<string>("./scenes/*.webp", { query: "?url", import: "default", eager: true }), sceneAt = (s: Slot): string | undefined => (s.set?.style ? scenes[`./scenes/${s.id}.webp`] : undefined);
/** The box that a wedge fills, for the picture that is cut to it. */
const boxOf = (n: number, of: number): { x: number; y: number; width: number; height: number } => {
  const a = (n - 0.5) / of * 2 * Math.PI, b = (n + 0.5) / of * 2 * Math.PI, turns = [a, b, ...[0, 1, 2, 3, 4].map((q) => q * Math.PI / 2).filter((q) => q > a && q < b)], outer = HOLE + BAND + OUTWARD, all = turns.flatMap((q) => [HOLE, outer].map((far) => [far * Math.sin(q), -far * Math.cos(q)]));
  const xs = all.map(([x]) => x), ys = all.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};
let turned = 0;
/** The two buttons that turn the page stand at the ends of the row they turn. */
const TURNS = "h-7! w-auto! min-w-7! text-sm!";
const Hub = ({ s, says }: { s: Slot | null; says: string }) => {
  if (!s) return <b className="text-xl font-bold tracking-tight">{says}</b>;
  const wants = barred(s), facts = factsOf(s).slice(0, 3);
  return (
    <>
      <b className="text-lg leading-5.5 font-bold tracking-tight text-balance">{nameOf(s)}</b>
      {wants ? <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground"><Sf name={s.hand ? "lock.fill" : "snowflake"} className="size-4" />{wanted(s)}</span>
        : facts.length ? <dl className="mt-2 grid w-34 grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 text-left text-xs text-muted-foreground">{facts.map((f) => <div key={f.says} className="contents"><dt>{f.says}</dt><dd className="h-1 overflow-hidden rounded-full bg-foreground/18"><i className="block h-full rounded-full bg-foreground transition-[width] duration-200 ease-sheet" style={{ width: `${Math.round(f.share * 100)}%` }} /></dd></div>)}</dl>
          : <span className="mt-1.5 w-38 text-xs leading-4 text-balance text-muted-foreground">{aboutOf(s)}</span>}
      {shelf.all(s.id).length > 1 && <span className="mt-2 flex items-center gap-1.5 text-xs font-medium"><Keys action="nextmake" className={TURNS} />{say(`${shelf.all(s.id).length} of these`)}</span>}
      {lit(s) && <span className="mt-2 flex items-center gap-1 text-xs font-medium"><i className="grid size-4 place-items-center rounded-full bg-[#34c759] text-white"><Sf name="checkmark" className="size-2.5" /></i>In use</span>}
    </>
  );
};
/** How much of its full size the wheel has room for: all of it on a desk, less on a phone. */
const useFit = (open: boolean): [RefObject<HTMLDivElement | null>, number] => {
  const room = useRef<HTMLDivElement>(null), [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const e = room.current;
    if (!open || !e) return;
    const measure = (): void => { const full = ACROSS / 16 * Number.parseFloat(getComputedStyle(document.documentElement).fontSize); setFit(Math.min(1, e.clientWidth / full, e.clientHeight / full)); }, seen = new ResizeObserver(measure);
    seen.observe(e);
    measure();
    return () => seen.disconnect();
  }, [open]);
  return [room, fit];
};
/** Held open by one button: what he has, what he rides and what he plays. */
export const Wheel = () => {
  const now = useView("wheel"), quick = useView("quick"), pad = useView("device") === "pad", finger = useView("device") === "touch", round = useRef<HTMLDivElement>(null), swung = useRef<{ page: number; angle: number } | null>(null), [room, fit] = useFit(now !== null);
  useView("hand");
  if (!now) { swung.current = null; return null; }
  const { says } = pages[now.page], slots = slotsOf(now.page), s = now.at === null ? null : slots[now.at], big = slots.length <= FULL;
  if (now.at !== null) { const goal = now.at / slots.length * 360, last = swung.current; swung.current = { page: now.page, angle: last?.page === now.page ? last.angle + shortest(last.angle, goal) : goal }; }
  return (
    <div role="menu" aria-label="Quick wheel" className="menu fixed inset-0 z-30 flex cursor-none flex-col items-center justify-center gap-3 bg-[#0c0f12]/45 pt-[max(.75rem,env(safe-area-inset-top))] pr-[max(.75rem,env(safe-area-inset-right))] pb-[max(.75rem,env(safe-area-inset-bottom))] pl-[max(.75rem,env(safe-area-inset-left))] thumbs:low:flex-row backdrop-blur-md transition-opacity duration-120 starting:opacity-0" onPointerMove={(e) => { if (e.pointerType === "mouse") pushed(e.movementX, e.movementY); }}
      onClick={(e) => { const r = finger ? round.current?.getBoundingClientRect() : null; if (!r) { wheel.take(); return; } const x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, far = Math.hypot(x, y) * ACROSS / 2; if (far < HOLE || far > ACROSS / 2 + OUTWARD) wheel.shut(); else wheel.tapped(x, y); }}
      onWheel={(e) => { if (e.timeStamp - turned > REST && Math.abs(e.deltaY) > 2) { turned = e.timeStamp; wheel.turn(Math.sign(e.deltaY)); } }}>
      <div className="flex max-w-full shrink-0 items-center gap-1.5 rounded-full thumbs:max-sm:rounded-3xl thumbs:low:rounded-3xl bg-[#0c0f12]/70 p-1 text-foreground">
      {!(pad && now.by === "wheel") && <Keys action={pad ? "wheel" : "lastpage"} className={cn(TURNS, "ml-2")} />}
      <ol className="flex gap-1 text-sm font-semibold thumbs:max-sm:flex-wrap thumbs:max-sm:justify-center thumbs:low:flex-col">{pages.map((p, n) => open(n) && <li key={p.says} aria-current={n === now.page || undefined} onClick={finger ? (e) => { e.stopPropagation(); wheel.to(n); } : undefined} className={cn("rounded-full px-3.5 py-1.5 text-muted-foreground touch:py-2.5 thumbs:low:py-2 thumbs:low:text-center", n === now.page && "bg-white text-[#1d1d1f]")}>{p.says}</li>)}</ol>
      {(pad ? now.by !== "moves" : now.by !== "arms") && <Keys action="nextpage" className={cn(TURNS, "mr-2")} />}
      </div>
      <div ref={room} className="grid max-h-[29.75rem] min-h-0 w-full thumbs:low:self-stretch min-w-0 flex-1 place-items-center">
      <div style={{ width: rem(ACROSS * fit), height: rem(ACROSS * fit) }}><div className="origin-top-left" style={{ width: rem(ACROSS), transform: `scale(${fit})` }}>
      <div key={now.page} ref={round} className="relative shrink-0 transition-[opacity,scale] duration-180 ease-sheet starting:scale-94 starting:opacity-0 motion-reduce:starting:scale-100" style={{ width: rem(ACROSS), height: rem(ACROSS) }}>
        <svg viewBox={`${-ACROSS / 2} ${-ACROSS / 2} ${ACROSS} ${ACROSS}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <circle r={HOLE - 6} className="fill-[#0c0f12]/72" />
          {slots.map((one, n) => <path key={one.id} d={wedge(n, slots.length)} strokeWidth="6" strokeLinejoin="round" className={barred(one) ? "fill-[#0c0f12]/35 stroke-[#0c0f12]/35" : "fill-[#0c0f12]/72 stroke-[#0c0f12]/72"} />)}
          <defs>{slots.map((one, n) => sceneAt(one) && <clipPath key={one.id} id={`cut-${one.id}`}><path d={wedge(n, slots.length)} /></clipPath>)}</defs>
          {swung.current?.page === now.page && s && <path d={wedge(0, slots.length, OUTWARD)} strokeWidth="6" strokeLinejoin="round" style={{ rotate: `${swung.current.angle}deg` }} className="swings fill-white stroke-white" />}
          {slots.map((one, n) => { const scene = sceneAt(one); return scene && <image key={one.id} href={scene} {...boxOf(n, slots.length)} preserveAspectRatio="xMidYMid slice" clipPath={`url(#cut-${one.id})`} className={cn("transition-[filter] duration-180 ease-sheet", now.at !== null && n !== now.at && "brightness-60 saturate-75")} />; })}
        </svg>
        {slots.map((one, n) => {
          const way = n / slots.length * 2 * Math.PI, number = numberOf(quick, one), at = n === now.at, scene = sceneAt(one), picture = seenAs(one), far = OUT + (at ? OUTWARD / 2 : 0), wants = barred(one) !== null;
          return (
            <span key={one.id} role="menuitem" aria-label={nameOf(one)} aria-current={lit(one) || undefined} style={{ left: rem(ACROSS / 2 + far * Math.sin(way)), top: rem(ACROSS / 2 - far * Math.cos(way)) }}
              className={cn("absolute grid -translate-1/2 place-items-center transition-[scale,left,top] duration-180 ease-sheet", slots.length <= 6 ? "size-30" : big ? "size-24" : slots.length <= FULL * 1.5 ? "size-20" : "size-16", at && "scale-114 text-[#1d1d1f]")}>
              {scene ? null : picture ? <img src={picture} alt="" draggable={false} className={cn("size-full object-contain", wants && "[filter:grayscale(1)_opacity(.38)]")} /> : <Sf name={one.symbol} className="size-9" />}
              {lit(one) && <i className={cn("absolute grid size-4.5 place-items-center rounded-full bg-[#34c759] text-white", scene ? "top-6 left-1/2 -translate-x-1/2" : "top-0 left-0")}><Sf name="checkmark" className="size-3" /></i>}
              {number > 0 && !pad && !finger && <small className={cn("absolute right-0 bottom-0 text-xs font-medium tabular-nums", at ? "text-[#56565b]" : "text-muted-foreground")}>{number}</small>}
            </span>
          );
        })}
        <div className="absolute inset-0 m-auto flex size-54 flex-col items-center justify-center rounded-full px-4 text-center"><Hub s={s} says={says} /></div>
      </div>
      </div></div>
      </div>
      {finger && <i aria-hidden className="hidden w-24 shrink-0 thumbs:low:block" />}
      {/** It stays only while the button is down, so it says what letting go does and needs no way out. */}
      {!finger && <ul className="flex shrink-0 gap-5 rounded-full bg-[#0c0f12]/60 px-4 py-2 text-sm text-muted-foreground *:flex *:items-center *:gap-2">
        {pad && <li><Keys action="point" />Choose</li>}
        <li className={cn(s && "text-foreground")}><Keys action={now.by} />{s ? "Let go to take it" : "Let go to close"}</li>
        {!pad && s && <li><Kbd>1–8</Kbd>Assign shortcut</li>}
      </ul>}
    </div>
  );
};
