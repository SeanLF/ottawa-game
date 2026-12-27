import { cn } from "cn";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Cue, Hint, Keys, Sf } from "../chrome/glyphs";
import { Board } from "../chrome/board";
import { english } from "../chrome/places";
import { learned, suggest, taken } from "../chrome/suggest.ts";
import { Badge } from "../chrome/ui/badge";
import { Button } from "../chrome/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../chrome/ui/popover";
import { Switch } from "../chrome/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "../chrome/ui/tooltip";
import { show, useFrame, useView } from "../chrome/view";
import { input } from "../core/controls";
import { live } from "./live";
import { enough } from "./records";
import { details, PIN, SENT, tell, unsent } from "./tell.ts";
import { PUBLIC } from "../core/ways.ts";
import { sent as gone } from "./mine.ts";
import { since } from "../chrome/said.ts";

const MOVE = { mouse: "Click in the city to move the pin.", touch: "Tap in the city to move the pin.", pad: "" },
  READ = 700,
  SURE = 4000,
  looks = {
    new: { says: "Not started", colour: "bg-[#ff9500]" },
    doing: { says: "In progress", colour: "bg-ring" },
    done: { says: "Done", colour: "bg-[#34c759]" },
    seen: { says: "Done", colour: "" },
    kept: { says: "Waiting to send automatically.", colour: "bg-[#8e8e93]" },
  };
const AWAY = "Unable to connect. Your note is saved and will send automatically.",
  OTHER = "Notes are temporarily unavailable during an update. Your note is saved and will send automatically.";
interface Told {
  text: string;
  answer: string;
  state: keyof typeof looks;
}
const Dot = ({ id, wish }: { id: string; wish: Told }) => {
  const since = useRef(0),
    { says, colour } = looks[wish.state];
  const turned = (open: boolean) => {
    if (open) since.current = performance.now();
    else if (wish.state === "done" && performance.now() - since.current > READ) tell.seen(id);
  };
  return (
    <div ref={tell.mark(id)} className="invisible absolute top-0 left-0">
      <Popover onOpenChange={turned}>
        <PopoverTrigger
          openOnHover
          delay={80}
          closeDelay={150}
          aria-label={wish.text}
          className="absolute grid size-7 -translate-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:scale-115 focus-visible:shadow-aim"
        >
          <i className={cn("size-3.5 rounded-full border-2 border-white shadow-raise", colour)} />
        </PopoverTrigger>
        <PopoverContent
          side="top"
          sideOffset={0}
          initialFocus={false}
          className="w-max max-w-72 gap-1 rounded-xl px-3 py-2"
        >
          <p className="break-words whitespace-pre-line">{wish.text}</p>
          <p className="flex items-baseline gap-1.5 text-muted-foreground">
            <i className={cn("size-2 shrink-0 rounded-full", colour)} />
            <span className="break-words">{wish.answer || says}</span>
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
};
/** Asked here by its own name, because only then does the build leave the list out of the public page: its licence does not let it go out. */
declare const __PUBLIC__: boolean;
let words: readonly string[] = [];
/** The words for the one he types: the place at the pin, his own from earlier notes, and the common ones. */
const useOffers = (draft: string, names: readonly string[], on: boolean) => {
  const [known, setKnown] = useState(words),
    [at, move] = useState(0),
    { wish } = useSyncExternalStore(live.on, live.get),
    own = useMemo(() => learned(Object.values(wish).map((w) => w.text)), [wish]);
  const list = useMemo(() => (on ? suggest(draft, { names, own, known }) : []), [on, draft, names, own, known]);
  useEffect(() => {
    if (typeof __PUBLIC__ === "undefined" && on && !words.length)
      import("../chrome/words.txt?raw")
        .then(({ default: text }) => {
          words = text.trim().split("\n");
          setKnown(words);
        })
        .catch((e: unknown) => {
          console.warn("no words to suggest", String(e));
        });
  }, [on]);
  useEffect(() => move(0), [draft]);
  return {
    list,
    at: Math.min(at, Math.max(0, list.length - 1)),
    next: () => move((n) => (list.length ? (n + 1) % list.length : 0)),
  };
};
const Offers = ({ list, at }: { list: readonly string[]; at: number }) => (
  <div aria-live="off" className="mx-auto mt-2 flex h-9 items-center justify-center gap-2">
    {list.map((word, n) => (
      <Badge key={word} size="xl" variant={n === at ? "chosen" : "default"}>
        {word}
        {n === at && <Cue action="accept" className="size-5.5" />}
      </Badge>
    ))}
    {list.length > 1 && <Cue action="another" className="size-6" />}
  </div>
);
/** What somebody sent from this browser: the way back to each place, and a way to take a note back. */
const Mine = () => {
  const all = useSyncExternalStore(gone.on, gone.get),
    [wrong, tellWrong] = useState("");
  const drop = async (id: string): Promise<void> => {
    tellWrong((await gone.drop(id)) ? "" : "It could not be deleted. Please try again.");
  };
  if (!all.length) return null;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md font-medium outline-none focus-visible:shadow-aim">
        <Sf name="chevron.right" className="size-3.5 transition-transform group-open:rotate-90" />
        {`Your notes: ${all.length}`}
      </summary>
      <ul className="mt-2 scrolls grid max-h-44 gap-1.5 overflow-y-auto">
        {all.map((n) => (
          <li key={n.id} className="rounded-lg bg-muted px-2.5 py-2">
            <p className="line-clamp-3 break-words whitespace-pre-line select-text">{n.text}</p>
            <p className="mt-1 flex items-baseline gap-3 text-muted-foreground">
              <span className="min-w-0 flex-1 truncate">
                {n.place ? `${n.place}, ${since(n.at, Date.now())}` : since(n.at, Date.now())}
              </span>
              <a
                href={n.way}
                className="font-medium text-foreground outline-none hover:underline focus-visible:shadow-aim"
              >
                Go there
              </a>
              <button
                type="button"
                onClick={() => void drop(n.id)}
                className="cursor-pointer font-medium text-foreground outline-none hover:underline focus-visible:shadow-aim"
              >
                Delete
              </button>
            </p>
          </li>
        ))}
      </ul>
      {wrong && (
        <p role="status" className="mt-1.5">
          {wrong}
        </p>
      )}
    </details>
  );
};
/** What a visitor of the public page may add. He can read the details before they go anywhere, in a box of their own, so that the form keeps its size. */
const Extras = ({ send }: { send: () => void }) => {
  const { name, adds } = useSyncExternalStore(tell.on, tell.get),
    [words, tellWords] = useState("");
  return (
    <div className="grid gap-2.5 border-t px-3.5 pt-2.5 pb-3 text-xs">
      <input
        value={name}
        onChange={(e) => tell.named(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        maxLength={60}
        autoComplete="nickname"
        placeholder="Name for the credits (optional)"
        aria-label="Name for the credits (optional)"
        className="h-8 rounded-lg bg-muted px-2.5 text-sm outline-none select-text placeholder:text-muted-foreground focus-visible:shadow-aim touch:text-[1rem]"
      />
      <div className="flex items-center gap-3">
        <label className="flex flex-1 cursor-pointer items-center justify-between gap-3">
          <span>Include technical details</span>
          <Switch size="sm" checked={adds} onCheckedChange={(on) => tell.adds(on)} />
        </label>
        <Popover
          onOpenChange={(open) => {
            if (open) tellWords(details());
          }}
        >
          <PopoverTrigger className="cursor-pointer rounded-md font-medium underline decoration-foreground/30 underline-offset-2 outline-none hover:decoration-current focus-visible:shadow-aim">
            What is sent?
          </PopoverTrigger>
          <PopoverContent side="top" className="w-80 max-w-[calc(100vw-1.75rem)]">
            <pre className="scrolls max-h-60 overflow-auto font-mono text-[0.6875rem] break-words whitespace-pre-wrap select-text">
              {words}
            </pre>
          </PopoverContent>
        </Popover>
      </div>
      <p className="text-muted-foreground">
        No account needed. Only the game's creator can read your note, its location and the time in the game. Notes are
        deleted after a year.
      </p>
      <Mine />
    </div>
  );
};
const Field = () => {
  const { pin, busy, wrong, draft, again, aims } = useSyncExternalStore(tell.on, tell.get),
    { notes } = useSyncExternalStore(unsent.on, unsent.get),
    trouble = wrong || (again ? OTHER : notes.length ? AWAY : ""),
    [sure, setSure] = useState(false),
    field = useRef<HTMLTextAreaElement>(null),
    device = useView("device"),
    pad = device === "pad",
    places = pad && aims,
    street = pin?.what ? english(pin.what) : "",
    names = useMemo(() => (street ? [street, ...street.split(" ").filter((w) => /^\p{Lu}/u.test(w))] : []), [street]),
    offers = useOffers(draft, names, pad && !aims);
  useEffect(() => {
    field.current?.focus();
  }, [pin]);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), SURE);
    return () => clearTimeout(t);
  }, [sure]);
  const send = () => {
      void tell.send();
    },
    drop = () => {
      if (sure) tell.write(() => "");
      else if (draft) setSure(true);
    };
  useEffect(() => setSure(false), [draft]);
  const type = (name: string) => {
    if (name === "enter") send();
    else tell.write((t) => (name === "erase" ? t.slice(0, -1) : t + (name === "space" ? " " : name)));
  };
  useEffect(() => {
    for (const name of ["space", "erase", "enter"]) input.on(name, () => type(name));
    input.on("drop", drop);
    input.on("another", offers.next);
    input.on("accept", () => {
      const word = offers.list[offers.at];
      if (word) tell.write((t) => taken(t, word));
    });
    input.on("pin", () => tell.aim(true));
    input.on("write", () => tell.aim(false));
  });
  useFrame((dt) => {
    if (!places) return;
    tell.nudge(input.stick("nudge"), dt);
    tell.turn(input.stick("turn"), dt);
  });
  useEffect(() => {
    show("telling", true);
    return () => show("telling", false);
  }, []);
  const press = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };
  if (places)
    return (
      <div
        role="dialog"
        aria-label="Move the pin"
        className="pointer-events-auto absolute bottom-(--foot) left-1/2 z-20 grid w-max max-w-[calc(100%-1.75rem)] -translate-x-1/2 justify-items-center gap-2.5 rounded-2xl bg-popover px-3.5 pt-3 pb-3.5 shadow-sheet"
      >
        <p role="status" className="flex h-5 items-center text-base font-semibold">
          {street || "Point at something"}
        </p>
        <div className="flex gap-2">
          {["nudge", "turn", "write", "untell"].map((action) => (
            <Hint key={action} actions={[action]} />
          ))}
        </div>
      </div>
    );
  return (
    <div
      className={cn(
        "pointer-events-auto absolute bottom-(--foot) left-1/2 z-20 max-w-[calc(100%-1.75rem)] -translate-x-1/2 rounded-2xl bg-popover shadow-sheet max-sm:bottom-44",
        pad ? "w-max px-3.5 pt-1.5 pb-3.5" : "w-105",
      )}
      role="dialog"
      aria-label="Send feedback"
    >
      <div className={cn("flex items-end gap-1 p-1.5 pl-3.5", pad && "rounded-[0.625rem] bg-muted text-base")}>
        <textarea
          ref={field}
          value={draft}
          onChange={(e) => tell.write(() => e.target.value)}
          onKeyDown={press}
          rows={1}
          maxLength={2000}
          placeholder="Report a problem or suggest an idea"
          aria-label="Report a problem or suggest an idea"
          enterKeyHint="send"
          inputMode={pad ? "none" : undefined}
          className="field-sizing-content max-h-40 min-h-8 flex-1 resize-none bg-transparent py-1.75 text-sm outline-none select-text placeholder:text-muted-foreground touch:text-[1rem]"
        />
        {!pad && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Send"
            disabled={!enough(draft) || busy}
            onClick={send}
            className="rounded-full text-tint"
          >
            <Sf name="arrow.up.circle.fill" className="size-6.5" />
          </Button>
        )}
      </div>
      <div className="flex items-start gap-3 px-3.5 pb-2 text-xs">
        <p
          role="status"
          className={cn("min-w-0 flex-1 text-muted-foreground", trouble && "text-foreground", pad && "w-0")}
        >
          {trouble || (
            <>
              {pin?.what && (
                <>
                  <b className="font-medium text-foreground">{english(pin.what)}</b>
                  {MOVE[device] && <span aria-hidden> · </span>}
                </>
              )}
              {MOVE[device]}
            </>
          )}
        </p>
        {draft && (
          <button
            type="button"
            onClick={drop}
            className={cn(
              "-my-1 flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:shadow-aim",
              sure && "text-destructive hover:text-destructive",
            )}
          >
            <Cue action="drop" className="size-4.5" />
            {sure ? "Press again to clear" : "Clear"}
          </button>
        )}
      </div>
      {PUBLIC && !pad && <Extras send={send} />}
      {pad && <Offers {...offers} />}
      {pad && (
        <Board
          press={type}
          more={[
            { action: "pin" },
            { action: "enter" },
            { action: "untell", says: draft.trim() ? "Keep for later" : "Close" },
          ]}
        />
      )}
    </div>
  );
};
export const Tell = () => {
  const map = useView("map"),
    wheel = useView("wheel"),
    sheet = useView("sheet"),
    sizing = useView("sizing"),
    /** The pins of earlier notes show only while he writes one: then he sees what is asked already. */ covered =
      map === "large" || wheel !== null || sheet !== "none" || sizing;
  const { open, draft, sent } = useSyncExternalStore(tell.on, tell.get),
    rests = !open && draft.trim() !== "",
    city = useSyncExternalStore(live.on, live.get),
    { notes } = useSyncExternalStore(unsent.on, unsent.get);
  const wishes: [string, Told][] = [
    ...Object.entries(city.wish).filter(([, w]) => w.state !== "seen"),
    ...notes
      .filter((n) => !Object.hasOwn(city.wish, n.id))
      .map((n): [string, Told] => [n.id, { text: n.value.text, answer: "", state: "kept" }]),
  ];
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="pill"
              size="round"
              aria-label={rests ? "Finish your note" : "Send feedback"}
              aria-expanded={open}
              onClick={() => (open ? tell.close() : tell.open())}
              className="relative"
            >
              <Sf name="text.bubble" />
              {rests && (
                <i className="absolute top-0 right-0 size-2.5 rounded-full border-2 border-hover bg-[#ff9500]" />
              )}
            </Button>
          }
        />
        <TooltipContent side="bottom">
          {rests ? "Finish your note" : "Send feedback"}
          <Keys action="tell" />
        </TooltipContent>
      </Tooltip>
      {createPortal(
        <div className="pointer-events-none fixed inset-0 overflow-hidden text-sm text-foreground select-none *:[div]:pointer-events-auto">
          {open && (
            <div hidden={covered}>
              {wishes.map(([id, wish]) => (
                <Dot key={id} id={id} wish={wish} />
              ))}
            </div>
          )}
          {open && (
            <div ref={tell.mark(PIN)} className="invisible pointer-events-none! absolute top-0 left-0">
              <i className="absolute bottom-0 left-0 h-4 w-0.75 -translate-x-1/2 rounded-full bg-white shadow-raise" />
              <i className="absolute bottom-3.5 left-0 size-6 -translate-x-1/2 rounded-full border-3 border-white bg-[#ff9500] shadow-raise" />
            </div>
          )}
          {sent && (
            <div ref={tell.mark(SENT)} role="status" className="invisible pointer-events-none! absolute top-0 left-0">
              <Badge variant="raised" size="lg" className="absolute bottom-4 left-0 -translate-x-1/2">
                Sent
              </Badge>
            </div>
          )}
          {open && <Field />}
        </div>,
        document.body,
      )}
    </>
  );
};
