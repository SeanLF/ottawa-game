import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogTitle } from "../chrome/ui/dialog";
import { Card } from "../chrome/ui/card";
import { useFrame, useView } from "../chrome/view";
import { cn } from "cn";
import { input } from "../controls";
import { feats, honours } from ".";
import type { Feat } from "./rules.ts";

const SHOWS = 4800, LEAVES = 220, SPEED = 900;
/** Three hand chimes that rise, over a harp. */
const LOUD = 0.55, bell = new Audio("/sounds/honour-1.mp3"), ring = (): void => { bell.volume = LOUD; bell.currentTime = 0; bell.play().catch(() => {}); };
bell.preload = "none";
const useHonours = () => useSyncExternalStore(honours.on, honours.get);
const Words = ({ feat: { title, line, reward }, large = false }: { feat: Feat; large?: boolean }) => (
  <>
    <p className={cn("font-semibold text-balance", large ? "text-xl leading-6.5" : "text-[15px]")}>{title}</p>
    <p className="mt-1 text-[13px] leading-4.5 text-pretty">{line}</p>
    <p className="mt-1.5 text-xs text-muted-foreground">Reward: {reward}</p>
  </>
);
/** What the Registrar cannot keep to themself: one line, no bell. */
const Remark = ({ says }: { says: string }) => {
  useEffect(() => { const t = setTimeout(honours.hushed, 1400 + says.length * 55); return () => clearTimeout(t); }, [says]);
  return <Card role="status" className="pointer-events-none! absolute bottom-24 left-3.5 z-10 w-max max-w-[min(340px,calc(100vw-28px))] gap-0 rounded-[10px] px-3 py-2 text-[13px] leading-4.5 text-pretty shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:-translate-x-6 starting:opacity-0 motion-reduce:transition-opacity max-sm:bottom-40">{says}</Card>;
};
export const Announced = () => {
  const { now, remark } = useHonours(), game = useView("game"), ready = useView("ready"), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large", useView("step") !== "", !ready].some(Boolean);
  const small = !!game && (!!game.hearts || (game.leaves?.now ?? 0) > 0 || game.line !== ""), shown = now && !busy ? now : null, rung = useRef(""), [leaves, setLeaves] = useState(false);
  useEffect(() => {
    if (!shown) return;
    if (rung.current !== shown.id) { rung.current = shown.id; ring(); }
    const away = setTimeout(() => setLeaves(true), SHOWS), next = setTimeout(() => { setLeaves(false); honours.next(); }, SHOWS + LEAVES);
    return () => { clearTimeout(away); clearTimeout(next); setLeaves(false); };
  }, [shown]);
  if (!shown) return remark && !busy ? <Remark key={remark} says={remark} /> : null;
  return (
    <Card key={shown.id} role="status" aria-label="Achievement" className={cn("pointer-events-none! absolute bottom-3.5 left-3.5 z-10 gap-0 rounded-2xl shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:-translate-x-6 starting:opacity-0 motion-reduce:transition-opacity max-sm:bottom-28", (game?.hearts || game?.counts.length) && "bottom-24", small ? "w-80 max-w-[calc(100vw-28px)] px-3.5 py-2.5" : "w-80 max-w-[calc(100%-28px)] px-4 py-3", leaves && "-translate-x-6 opacity-0")}>
      {small ? <><p className="text-[15px] font-semibold">{shown.title}</p><p className="mt-1 text-[13px] leading-4.5 text-pretty">{shown.line}</p></> : <><p className="mb-0.5 text-xs text-muted-foreground">The Registrar announces</p><Words feat={shown} /></>}
    </Card>
  );
};
export const Roll = ({ close }: { close: () => void }) => {
  const { won } = useHonours(), open = useView("sheet") === "feats", popup = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const [got, left] = useMemo(() => [feats.filter((f) => f.id in won).sort((a, b) => won[b.id] - won[a.id]), feats.filter((f) => !(f.id in won))], [won]);
  useFrame((dt) => { const [, y] = open ? input.stick("leaf") : [0, 0]; if (y && list.current) list.current.scrollTop -= y * SPEED * dt; });
  return (
    <Dialog open={open} onOpenChange={(on) => { if (!on) close(); }}>
      <DialogContent ref={popup} initialFocus={popup} className="flex max-h-[min(640px,calc(100dvh-28px))] max-w-[calc(100%-28px)] flex-col gap-0 rounded-2xl p-0 sm:max-w-[520px]">
        <div className="flex items-baseline gap-2 border-b border-border px-4.5 py-3"><DialogTitle className="text-[17px] font-semibold">Achievements</DialogTitle><span className="text-[13px] text-muted-foreground tabular-nums">{got.length} of {feats.length}</span></div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4.5 pb-4">
          {got.map((f) => <div key={f.id} className="border-b border-border py-3 last:border-0"><Words feat={f} /></div>)}
          {left.length > 0 && <ul aria-label="Not yet" className="grid grid-cols-2 gap-2 pt-3 max-sm:grid-cols-1">{left.map((f) => <li key={f.id} className="flex justify-between rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground"><span className="font-semibold">???</span>{f.rare[0].toUpperCase() + f.rare.slice(1)}</li>)}</ul>}
        </div>
      </DialogContent>
    </Dialog>
  );
};
