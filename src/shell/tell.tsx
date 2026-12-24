import { cn } from "cn";
import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Cues, Keys, Sf } from "../chrome/glyphs";
import { Board } from "../chrome/board";
import { english } from "../chrome/places";
import { Button } from "../chrome/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../chrome/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "../chrome/ui/tooltip";
import { show, useFrame, useView } from "../chrome/view";
import { input } from "../controls";
import { live } from "./live";
import { enough } from "./records";
import { PIN, tell, unsent } from "./tell.ts";

const MOVE = { mouse: "Click in the city to move the pin.", touch: "Tap in the city to move the pin.", pad: "Move the pin with the direction buttons." }, READ = 700, looks = { new: { says: "Not started yet", colour: "bg-[#ff9500]" }, doing: { says: "Being worked on", colour: "bg-ring" }, done: { says: "Done", colour: "bg-[#34c759]" }, seen: { says: "Done", colour: "" }, kept: { says: "Not sent yet. It is sent by itself.", colour: "bg-[#8e8e93]" } };
const KEPT = { sent: "", away: "Nothing answers at the other end right now. Your note is kept and is sent by itself.", refused: "This page and the part that stores notes are different versions. Your note is kept and is sent by itself when they match." };
interface Told { text: string; answer: string; state: keyof typeof looks }
const Dot = ({ id, wish }: { id: string; wish: Told }) => {
  const since = useRef(0), { says, colour } = looks[wish.state];
  const turned = (open: boolean) => { if (open) since.current = performance.now(); else if (wish.state === "done" && performance.now() - since.current > READ) tell.seen(id); };
  return (
    <div ref={tell.mark(id)} className="invisible absolute top-0 left-0">
      <Popover onOpenChange={turned}>
        <PopoverTrigger openOnHover delay={80} closeDelay={150} aria-label={wish.text} className="absolute grid size-7 -translate-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:scale-115 focus-visible:shadow-aim">
          <i className={cn("size-3.5 rounded-full border-2 border-white shadow-raise", colour)} />
        </PopoverTrigger>
        <PopoverContent side="top" sideOffset={0} initialFocus={false} className="w-max max-w-72 gap-1 rounded-xl px-3 py-2">
          <p className="break-words whitespace-pre-line">{wish.text}</p>
          <p className="flex items-baseline gap-1.5 text-muted-foreground"><i className={cn("size-2 shrink-0 rounded-full", colour)} /><span className="break-words">{wish.answer || says}</span></p>
        </PopoverContent>
      </Popover>
    </div>
  );
};
const Field = () => {
  const { pin, busy, wrong } = useSyncExternalStore(tell.on, tell.get), { notes, fate } = useSyncExternalStore(unsent.on, unsent.get), trouble = wrong ? `This cannot be stored: ${wrong}` : notes.length ? KEPT[fate] : "", [text, setText] = useState(""), field = useRef<HTMLTextAreaElement>(null), device = useView("device"), pad = device === "pad";
  useEffect(() => { field.current?.focus(); }, [pin]);
  const send = () => { void tell.send(text).then((taken) => { if (taken) setText(""); }); };
  const type = (name: string) => { if (name === "enter") send(); else setText((t) => (name === "erase" ? t.slice(0, -1) : t + (name === "space" ? " " : name))); };
  useEffect(() => { for (const name of ["space", "erase", "enter"]) input.on(name, () => type(name)); });
  useFrame((dt) => tell.nudge(input.stick("nudge"), dt));
  useEffect(() => { show("telling", true); return () => show("telling", false); }, []);
  const press = (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  return (
    <div className={cn("pointer-events-auto absolute bottom-(--foot) left-1/2 z-20 max-w-[calc(100%-28px)] -translate-x-1/2 rounded-2xl bg-popover shadow-sheet max-sm:bottom-44", pad ? "w-max px-2 pb-2" : "w-105")} role="dialog" aria-label="Ask for a change">
      <div className="flex items-end gap-1 p-1.5 pl-3.5">
        <textarea ref={field} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={press} rows={1} maxLength={2000} placeholder="What should change here?" aria-label="What should change here?" enterKeyHint="send" inputMode={pad ? "none" : undefined} className="field-sizing-content max-h-40 min-h-8 flex-1 resize-none bg-transparent py-1.75 text-sm outline-none select-text placeholder:text-muted-foreground touch:text-[16px]" />
        {pad ? <Cues actions={["untell", "enter"]} className="flex h-8 items-center gap-3 pr-2 text-xs font-medium whitespace-nowrap" /> : <Button variant="ghost" size="icon" aria-label="Send" disabled={!enough(text) || busy} onClick={send} className="rounded-full text-ring"><Sf name="arrow.up.circle.fill" className="size-6.5" /></Button>}
      </div>
      <p role="status" className={cn("px-3.5 pb-2 text-xs text-muted-foreground", trouble && "text-foreground")}>{trouble || <>{pin?.what && <><b className="font-medium text-foreground">{english(pin.what)}</b><span aria-hidden> · </span></>}{MOVE[device]}</>}</p>
      {pad && <Board press={type} />}
    </div>
  );
};
export const Tell = () => {
  const { open } = useSyncExternalStore(tell.on, tell.get), city = useSyncExternalStore(live.on, live.get), { notes } = useSyncExternalStore(unsent.on, unsent.get);
  const wishes: [string, Told][] = [...Object.entries(city.wish).filter(([, w]) => w.state !== "seen"), ...notes.filter((n) => !Object.hasOwn(city.wish, n.id)).map((n): [string, Told] => [n.id, { text: n.value.text, answer: "", state: "kept" }])];
  return (
    <>
      <Tooltip>
        <TooltipTrigger render={<Button variant="pill" size="round" aria-label="Ask for a change" aria-expanded={open} onClick={() => (open ? tell.close() : tell.open())}><Sf name="text.bubble" /></Button>} />
        <TooltipContent side="bottom">Ask for a change<Keys action="tell" /></TooltipContent>
      </Tooltip>
      {createPortal(
        <div className="pointer-events-none fixed inset-0 overflow-hidden text-sm text-foreground select-none *:[div]:pointer-events-auto">
          {wishes.map(([id, wish]) => <Dot key={id} id={id} wish={wish} />)}
          {open && <div ref={tell.mark(PIN)} className="invisible pointer-events-none! absolute top-0 left-0"><i className="absolute bottom-0 left-0 h-4 w-0.75 -translate-x-1/2 rounded-full bg-white shadow-raise" /><i className="absolute bottom-3.5 left-0 size-6 -translate-x-1/2 rounded-full border-3 border-white bg-[#ff9500] shadow-raise" /></div>}
          {open && <Field />}
        </div>, document.body)}
    </>
  );
};
