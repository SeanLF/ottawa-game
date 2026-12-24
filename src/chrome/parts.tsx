import { defineRegistry, useBoundProp } from "@json-render/react";
import { cn } from "cn";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { input } from "../controls";
import { catalog, type How } from "./catalog";
import { isPadKey, PadGlyph, Sf } from "./glyphs";
import pad from "./pad.json";
import { Card } from "./ui/card";
import { Kbd } from "./ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { bind, useView } from "./view";

const One = ({ kind, name }: How) => {
  if (kind === "key") return <Kbd>{name}</Kbd>;
  if (kind === "button") return isPadKey(name) ? <PadGlyph k={name} className="size-6" /> : null;
  return kind === "symbol" ? <Sf name={name} className="text-muted-foreground" /> : <span className="text-muted-foreground">{name}</span>;
};
const Row = ({ says, also, how }: { says: string; also: string | null; how: How[] }) => (
  <li data-key={how[0]?.kind === "button" ? how[0].name : undefined} className="group/row flex min-h-7.5 items-center justify-between gap-3 leading-tight data-lit:text-ring in-data-[side]:min-h-7 in-data-[side]:justify-end in-data-[side]:gap-2 in-data-[side=right]:flex-row-reverse in-data-[side=top]:flex-row-reverse max-sm:in-data-[side]:flex-row-reverse">
    <span>{says}{also && <small className="block text-xs text-muted-foreground group-data-lit/row:text-ring">{also}</small>}</span>
    <span className="flex shrink-0 items-center gap-1">{how.map((h) => <One key={h.kind + h.name} {...h} />)}</span>
  </li>
);

interface Lead { d: string; x: number; y: number }
const lit = Object.entries(pad.shapes).filter(([k]) => isPadKey(k));
const Pad = ({ children }: { children: ReactNode }) => {
  const stage = useRef<HTMLDivElement>(null), photo = useRef<HTMLDivElement>(null), [size, setSize] = useState([1, 1]), [leads, setLeads] = useState<Lead[]>([]);
  useLayoutEffect(() => {
    const at = stage.current, picture = photo.current;
    if (!at || !picture) return;
    const draw = () => {
      const all = at.getBoundingClientRect(), p = picture.getBoundingClientRect(), k = p.width / pad.wide;
      setSize([all.width, all.height]);
      setLeads([...at.querySelectorAll<HTMLElement>("[data-dot]")].map((card) => {
        const r = card.getBoundingClientRect(), [dx, dy] = (card.dataset.dot ?? "").split(",").map(Number), side = card.parentElement?.dataset.side, x = p.left - all.left + dx * k, y = p.top - all.top + dy * k;
        const u = side === "top" ? r.left + r.width / 2 - all.left : side === "left" ? r.right - all.left + 6 : r.left - all.left - 6, v = side === "top" ? r.bottom - all.top + 2 : r.top + r.height / 2 - all.top;
        return { d: `M${u} ${v}L${side === "top" ? u : u + (x - u) * 0.35} ${v}L${x} ${y}`, x, y };
      }));
    };
    const sized = new ResizeObserver(draw);
    sized.observe(at);
    return () => sized.disconnect();
  }, []);
  useEffect(() => {
    const keys = [...stage.current?.querySelectorAll<HTMLElement | SVGElement>("[data-key]") ?? []];
    let frame = 0;
    const watch = () => { for (const e of keys) e.toggleAttribute("data-lit", isPadKey(e.dataset.key ?? "") && input.down.has(e.dataset.key as never)); frame = requestAnimationFrame(watch); };
    watch();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div ref={stage} className="relative grid grid-cols-[1fr_300px_1fr] items-center gap-x-5.5 max-sm:grid-cols-2 max-sm:items-start max-sm:gap-x-3.5">
      {children}
      <div ref={photo} className="relative col-start-2 row-start-2 max-sm:col-span-2 max-sm:col-start-1 max-sm:row-start-1 max-sm:mx-auto max-sm:mb-3.5 max-sm:w-55">
        <img src="/pad/pad.webp" alt="" width={640} height={414} className="block h-auto w-full" />
        <svg viewBox={`0 0 ${pad.wide} ${pad.high}`} className="absolute inset-0 size-full" aria-hidden>
          {lit.map(([k, points]) => <polygon key={k} data-key={k} points={points.join(" ")} className="fill-transparent data-lit:fill-[#4da0ffb3]" />)}
        </svg>
      </div>
      <svg viewBox={`0 0 ${size[0]} ${size[1]}`} className="pointer-events-none absolute inset-0 size-full overflow-visible stroke-[#8e8e93] stroke-1 max-sm:hidden" aria-hidden>
        {leads.map((l) => <g key={`${l.x} ${l.y}`}><path d={l.d} className="fill-none" /><circle cx={l.x} cy={l.y} r={2.5} className="fill-white" /></g>)}
      </svg>
    </div>
  );
};
const place = { top: "col-span-3 row-start-1 mb-5.5 justify-self-center max-sm:col-span-2 max-sm:row-start-2 max-sm:mb-2.5", left: "col-start-1 row-start-2 justify-items-end text-right max-sm:row-start-3 max-sm:justify-items-start max-sm:text-left", right: "col-start-3 row-start-2 max-sm:col-start-2 max-sm:row-start-3" };

const Stats = ({ children }: { children: ReactNode }) => {
  const large = useView("stats") === "large", busy = [useView("finding"), useView("map") === "large"].some(Boolean);
  return (
    <Card aria-label="Statistics" role="region" className={cn("pointer-events-none absolute top-3.5 left-3.5 z-10 flex-row gap-3 rounded-[10px] bg-[#14181acc] px-2.5 py-2 font-mono text-xs font-medium text-[#f3f5f4] tabular-nums ring-0 max-sm:top-16", large && "grid gap-0", busy && "max-sm:hidden")}>
      {children}
    </Card>
  );
};
export const { registry } = defineRegistry(catalog, {
  components: {
    Tabs: ({ props, bindings, children }) => {
      const [value, set] = useBoundProp<string>(props.value ?? undefined, bindings?.value);
      return (
        <Tabs value={value} onValueChange={(v) => set(String(v))} className="gap-3.5">
          <TabsList className="mx-auto touch:h-10!">{props.tabs.map((t) => <TabsTrigger key={t.value} value={t.value} className="px-3.5 text-xs font-semibold">{t.label}</TabsTrigger>)}</TabsList>
          <TabsContent value={value}>{children}</TabsContent>
        </Tabs>
      );
    },
    Grid: ({ props, children }) => <div className={cn("grid gap-x-9", props.columns === 2 && "sm:grid-cols-2")}>{children}</div>,
    Stack: ({ children }) => <ul>{children}</ul>,
    Row: ({ props }) => <Row {...props} />,
    Pad: ({ children }) => <Pad>{children}</Pad>,
    PadSide: ({ props, children }) => <div data-side={props.side} className={cn("grid content-center gap-3.5 max-sm:content-start max-sm:gap-1", place[props.side])}>{children}</div>,
    PadCard: ({ props, children }) => <ul data-dot={props.dot.join()}>{children}</ul>,
    Stats: ({ children }) => <Stats>{children}</Stats>,
    Frames: () => <canvas ref={bind("frames")} width={360} height={72} className="mb-1.5 h-9 w-59" />,
    Reading: ({ props }) => <div className="flex justify-between gap-1.5"><span className="text-[#aab4b0]">{props.says}</span><b className="font-medium" ref={bind(props.name)} /></div>,
  },
});
