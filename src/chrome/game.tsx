import intro from "./intro.json" with { type: "json" };
import groups from "./credits.json" with { type: "json" };
import {
  licenceOf,
  OPENING,
  type Part,
  partsIn,
  type Piece,
  piecesOf,
  shorter,
  up,
  type Work,
  workOf,
} from "./credits.ts";
import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { saves } from "../saves";
import { grouped, NAME, type Save } from "../saves/rules.ts";
import { Faces } from "../you/faces";
import { Maker, roll } from "../you/maker";
import names from "../you/names.json";
import type { Inside } from "./page";
import { Sf } from "./glyphs";
import { since } from "./said.ts";
import { Hint } from "./thumbs";
import { Button } from "./ui/button";
import { type Leaf, see, show, useView } from "./view";
import { input } from "../core/controls";
import { crowd } from "../shell/here.ts";
import { Export, Import, Stored } from "./transfer";
import { running } from "../page/news.ts";
import { newer } from "../shell/newer.ts";

const FOCUS = "outline-none in-data-[by=keys]:focus:ringing",
  SAID = 2500,
  URL_IN = /(https?:\/\/[^\s,)]+[^\s,).])/;
/** The choice he made last on each page, so that he stands on it again when he comes back. */
const stood = new Map<string, string>();
const go = (to: Leaf): void => {
  stood.set(see("page"), to);
  stood.delete(to);
  show("page", to);
};
const useSaves = () => useSyncExternalStore(saves.on, saves.get);
const Back = ({ says }: { says: string }) => (
  <div className="mb-5 flex items-center gap-3">
    <Button
      variant="ghost"
      onClick={() => show("page", up(see("page")))}
      className={cn(
        "-ml-3 h-9 gap-2 rounded-full px-3 text-xl font-bold tracking-tight in-data-[by=keys]:focus:bg-pressed! in-data-[by=keys]:focus:text-foreground!",
        FOCUS,
      )}
    >
      <Sf name="chevron.right" className="size-4 rotate-180" />
      {says}
    </Button>
    <Hint action="close" />
  </div>
);
/** One saved game. Choosing it asks what to do with it, on the picture itself. */
const Card = ({
  s,
  label,
  first,
  open,
  turn,
}: {
  s: Save;
  label?: string;
  first: boolean;
  open: boolean;
  turn: (id: string) => void;
}) => (
  <li className="overflow-hidden rounded-2xl bg-muted">
    <div className="relative aspect-video">
      {s.picture && (
        <img
          src={s.picture}
          alt=""
          draggable={false}
          className={cn("size-full object-cover transition-[filter] duration-150", open && "brightness-45")}
        />
      )}
      {open ? (
        <div className="absolute inset-0 flex items-center justify-center gap-2.5">
          <Button
            autoFocus
            onClick={() => saves.load(s)}
            className={cn(
              "h-10 rounded-full bg-white px-5 text-[.9375rem] font-semibold text-black hover:bg-white/90",
              FOCUS,
            )}
          >
            Load
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              turn("");
              saves.drop(s.id);
            }}
            className={cn(
              "h-10 rounded-full bg-white/20 px-5 text-[.9375rem] font-semibold text-white hover:bg-white/30 hover:text-white",
              FOCUS,
            )}
          >
            Delete
          </Button>
        </div>
      ) : (
        <button
          type="button"
          aria-current={first || undefined}
          aria-label={`${label ? `${label}, ` : ""}${s.place}, ${since(s.at, Date.now())}`}
          onClick={() => turn(s.id)}
          className={cn("absolute inset-0 rounded-2xl", FOCUS)}
        />
      )}
    </div>
    <div className="flex items-baseline justify-between gap-3 px-4 py-3">
      <p className="min-w-0">
        <b className="block truncate text-[.9375rem] leading-5 font-semibold">{label ?? s.place}</b>
        <span className="text-sm text-muted-foreground">
          {label && s.place && <>{s.place} · </>}
          {since(s.at, Date.now())}
        </span>
      </p>
      <span className="text-sm font-medium tabular-nums">{s.money}</span>
    </div>
  </li>
);
const Loads = () => {
  const groups = grouped(useSaves()),
    [at, turn] = useState(""),
    [editing, edit] = useState("");
  return (
    <>
      <Back says="Load" />
      {groups.length > 0 && (
        <p className="-mt-2 mb-5 text-[.9375rem] text-muted-foreground">Choose a game to load or delete it.</p>
      )}
      {groups.length ? (
        groups.map(({ who, tip, manual, tips }, n) => (
          <section key={who.id} className="mb-8">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              {editing === who.id ? (
                <form
                  className="flex max-w-full flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = new FormData(e.currentTarget).get("name");
                    if (typeof name === "string" && saves.rename(who.id, name)) edit("");
                  }}
                >
                  <input
                    autoFocus
                    name="name"
                    aria-label="Character name"
                    maxLength={NAME}
                    defaultValue={who.name}
                    className={cn("h-9 w-44 rounded-lg bg-muted px-3", FOCUS)}
                  />
                  <Button type="submit">Save</Button>
                  <Button type="button" variant="ghost" onClick={() => edit("")}>
                    Cancel
                  </Button>
                </form>
              ) : (
                <>
                  <h2 className="min-w-0 wrap-anywhere text-lg font-semibold">{who.name || "Unnamed character"}</h2>
                  <Button variant="ghost" onClick={() => edit(who.id)}>
                    Rename
                  </Button>
                </>
              )}
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-4">
              {[...(tip ? [tip] : []), ...manual, ...tips].map((s, k) => (
                <Card
                  key={s.id}
                  s={s}
                  label={s === tip ? "Continue" : s.auto ? "Automatic save" : undefined}
                  first={!n && !k}
                  open={s.id === at}
                  turn={turn}
                />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="text-[.9375rem] text-muted-foreground">Nothing saved yet.</p>
      )}
    </>
  );
};
const linked = (text: string): ReactNode[] =>
  text.split(URL_IN).map((part, k) =>
    k % 2 ? (
      <a
        key={part}
        href={part}
        target="_blank"
        rel="noreferrer"
        tabIndex={-1}
        className="underline decoration-foreground/30 underline-offset-2 hover:decoration-current"
      >
        {new URL(part).hostname.replace(/^www\./, "")}
      </a>
    ) : (
      part
    ),
  );
const TAG =
  "inline-block rounded-md bg-foreground/10 px-1.5 text-xs leading-4.5 font-medium whitespace-nowrap text-foreground/80";
const Licence = ({ text, href }: Piece) =>
  href ? (
    <a href={href} target="_blank" rel="noreferrer" tabIndex={-1} className={cn(TAG, "hover:bg-foreground/20")}>
      {text}
    </a>
  ) : (
    <span className={TAG}>{text}</span>
  );
const Told = ({ line }: { line: string }) => (
  <>
    {piecesOf(line).map((p, k) =>
      p.kind === "licence" ? (
        <Licence key={k} {...p} />
      ) : p.kind === "link" ? (
        <a
          key={k}
          href={p.href}
          target="_blank"
          rel="noreferrer"
          tabIndex={-1}
          className="underline decoration-foreground/30 underline-offset-2 hover:decoration-current"
        >
          {p.text}
        </a>
      ) : (
        <span key={k}>{p.text}</span>
      ),
    )}
  </>
);
/** One work in a long list: its name leads to where it lies. */
const Made = ({ title, author, from, licence }: Work) => (
  <li className="min-w-0 text-sm leading-5">
    <a
      href={from}
      target="_blank"
      rel="noreferrer"
      tabIndex={-1}
      title={title}
      className="block truncate font-medium underline-offset-2 hover:underline"
    >
      {title}
    </a>
    <span className="mt-0.5 flex items-center gap-2 text-muted-foreground">
      <span className="min-w-0 truncate" title={author}>
        {author}
      </span>
      <span className="shrink-0">
        <Licence {...licenceOf(licence)} />
      </span>
    </span>
  </li>
);
const LONG = 12;
/** A card for each part. A long list of works takes the whole width. */
const Section = ({ title, lines, alone }: Part & { alone: boolean }) => {
  const works = lines.flatMap((l) => workOf(l) ?? []),
    long = works.length >= LONG;
  return (
    <section className={cn("mb-3 break-inside-avoid rounded-2xl bg-muted px-5 py-4", long && "[column-span:all]")}>
      {!alone && <h3 className="mb-2 text-[.9375rem] leading-5 font-semibold text-pretty">{title}</h3>}
      <div className="max-w-2xl">
        {lines
          .filter((l) => !long || !workOf(l))
          .map((l) => (
            <p key={l} className="mb-1.5 text-sm leading-5.5 text-pretty wrap-anywhere text-muted-foreground last:mb-0">
              <Told line={long ? shorter(l) : l} />
            </p>
          ))}
      </div>
      {long && (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-8 gap-y-3.5">
          {works.map((w) => (
            <Made key={`${w.title} ${w.from}`} {...w} />
          ))}
        </ul>
      )}
    </section>
  );
};
interface Way {
  id: string;
  says: string;
  line: string;
  symbol: string;
  run: () => void;
}
/** Where a page leads on to. */
const Ways = ({ ways, className }: { ways: Way[]; className?: string }) => {
  const last = stood.get(see("page"));
  return (
    <ul
      className={cn(
        "grid max-w-5xl grid-cols-[repeat(auto-fill,minmax(19rem,1fr))] gap-2.5 max-sm:grid-cols-1",
        className,
      )}
    >
      {ways.map((w, k) => (
        <li key={w.id}>
          <button
            type="button"
            aria-current={(last ? w.id === last : !k) || undefined}
            onClick={w.run}
            className={cn(
              "flex h-full min-h-18 w-full items-center gap-4 rounded-2xl bg-muted px-4 py-3 text-left hover:bg-pressed in-data-[by=keys]:focus:bg-pressed",
              FOCUS,
            )}
          >
            <Sf name={w.symbol} className="size-6 shrink-0" />
            <span className="min-w-0">
              <b className="block text-[.9375rem] leading-5.5 font-semibold">{w.says}</b>
              <span className="block text-sm leading-4.5 text-pretty text-muted-foreground">{w.line}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};
/** Whoever made something that is in here, with the licence: first the groups, then one of them. The text is the file that lies beside the page. */
const Credits = ({ at }: { at: string }) => {
  const [text, read] = useState("");
  useEffect(() => {
    void fetch("/credits.txt")
      .then((r) => r.text())
      .then(read);
  }, []);
  const all = partsIn(text),
    group = groups.find((g) => g.id === at),
    shown = group?.parts.flatMap((t) => all.filter((p) => p.title === t)) ?? [];
  if (group)
    return (
      <>
        <Back says={group.says} />
        <div className="columns-[24rem] gap-3">
          {shown.map((p) => (
            <Section key={p.title} {...p} alone={shown.length === 1 || p.title === group.says} />
          ))}
        </div>
      </>
    );
  return (
    <>
      <Back says="Credits" />
      <div className="-mt-1 mb-5 max-w-2xl">
        {all
          .find((p) => p.title === OPENING)
          ?.lines.map((l) => (
            <p key={l} className="mb-1 text-[.9375rem] leading-5.5 text-pretty text-muted-foreground">
              {linked(l)}
            </p>
          ))}
      </div>
      <Ways ways={groups.map((g) => ({ ...g, id: `credits ${g.id}`, run: () => go(`credits ${g.id}`) }))} />
    </>
  );
};
/** For whoever never reads a README. */
const About = () => {
  const city = useView("sheet") !== "none";
  return (
    <>
      <Back says="About" />
      <div className="max-w-2xl space-y-2 text-pretty">
        <p className="text-lg leading-7">{intro.what}</p>
        <p className="text-[.9375rem] leading-6 text-muted-foreground">{intro.state}</p>
      </div>
      <Ways
        className="my-7"
        ways={[
          ...(city
            ? [
                {
                  id: "tell",
                  says: "Send feedback",
                  symbol: "exclamationmark.bubble.fill",
                  line: "A problem, an idea, or something unfair to anyone. You don't need an account.",
                  run: () => input.run("tell"),
                },
              ]
            : []),
          {
            id: "privacy",
            says: "Privacy",
            symbol: "hand.raised.fill",
            line: "No ads, cookies or trackers. See what is kept, and for how long.",
            run: () => go("privacy"),
          },
          {
            id: "credits",
            says: "Credits",
            symbol: "text.book.closed.fill",
            line: "Who made the maps, models, music and sounds.",
            run: () => go("credits"),
          },
        ]}
      />
      <div className="max-w-2xl space-y-1 text-sm leading-5.5 text-muted-foreground">
        <p>{linked(intro.maker)}</p>
        <p className="select-text">{`Version ${running()}`}</p>
      </div>
    </>
  );
};
const Privacy = () => (
  <>
    <Back says="Privacy" />
    <div className="max-w-5xl columns-[24rem] gap-3">
      {intro.privacy.map(({ title, says }) => (
        <section key={title} className="mb-3 break-inside-avoid rounded-2xl bg-muted px-5 py-4">
          <h3 className="mb-2 text-[.9375rem] leading-5 font-semibold">{title}</h3>
          {says.map((l) => (
            <p key={l} className="mb-2 text-sm leading-5.5 text-pretty text-muted-foreground last:mb-0">
              {linked(l)}
            </p>
          ))}
        </section>
      ))}
    </div>
  </>
);
const Data = () => (
  <>
    <Back says="Your data" />
    <Ways
      ways={[
        {
          id: "export",
          says: "Export my game",
          symbol: "arrow.up.to.line",
          line: "Take your game to another browser or computer.",
          run: () => go("export"),
        },
        {
          id: "import",
          says: "Import a game",
          symbol: "arrow.down.to.line",
          line: "Go on with a game that you exported. Your saves here stay.",
          run: () => go("import"),
        },
      ]}
    />
    <Stored />
  </>
);
interface Row {
  id: string;
  says: string;
  symbol: string;
  line: string;
  off?: boolean /** Only where the menu has no foot, which has the same. */;
  low?: boolean;
  run: () => void;
}
const bare = (): boolean =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
/** What can be done with the game itself, in the city and on the first page. */
export const useRows = (on: () => void, inside: boolean): Row[] => {
  const { waits, asked } = useSyncExternalStore(newer.on, newer.get),
    all = useSaves(),
    [saved, tell] = useState(false),
    timer = useRef(0),
    full = saves.full(),
    many = all.all.length;
  useEffect(() => () => clearTimeout(timer.current), []);
  const save = (): void => {
    if (!saves.save()) return;
    tell(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => tell(false), SAID);
  };
  return [
    { id: "on", says: "Continue", symbol: "play.fill", line: "", run: on },
    ...(inside && waits
      ? [
          {
            id: "renew",
            says: asked ? "Loading" : "Update the game",
            symbol: "arrow.counterclockwise",
            line: "A new version is ready. Your game goes on where you are.",
            off: asked,
            run: newer.ask,
          },
        ]
      : bare()
        ? [
            {
              id: "again",
              says: "Reload",
              symbol: "arrow.counterclockwise",
              line: "Your game goes on where you are.",
              run: () => location.reload(),
            },
          ]
        : []),
    ...(inside
      ? [
          {
            id: "save",
            says: saved ? "Saved" : "Save",
            symbol: saved ? "checkmark" : "square.and.arrow.down.fill",
            line: full ? "Manual save limit reached. Delete a save under Load." : "",
            off: full,
            run: save,
          },
        ]
      : []),
    {
      id: "load",
      says: "Load",
      symbol: "tray.full.fill",
      line: many ? `${many} saved` : "Nothing saved yet",
      off: !many,
      run: () => go("load"),
    },
    {
      id: "fresh",
      says: "New game",
      symbol: "arrow.counterclockwise",
      line: "Your current game is saved.",
      run: saves.fresh,
    },
    {
      id: "plus",
      says: "New game+",
      symbol: "plus",
      line: "Keep your skills, clothes, achievements and discoveries.",
      run: saves.plus,
    },
    {
      id: "data",
      says: "Your data",
      symbol: "shippingbox.fill",
      line: "Export, import or delete",
      run: () => go("data"),
    },
    {
      id: "about",
      says: "About",
      symbol: "questionmark",
      line: "Feedback, privacy and credits",
      run: () => go("about"),
    },
    ...(inside ? [{ id: "quit", says: "Quit", symbol: "power", line: "Your game is saved.", run: saves.quit }] : []),
  ];
};
export const Rows = ({ rows, className }: { rows: Row[]; className?: string }) => (
  <ul className="grid gap-1">
    {rows.map((r) => (
      <li key={r.id} className={cn(r.low && "hidden max-lg:block low:block")}>
        <button
          type="button"
          aria-current={r.id === stood.get("") || undefined}
          aria-disabled={r.off || undefined}
          onClick={() => {
            if (!r.off) r.run();
          }}
          className={cn(
            "flex min-h-14 w-full items-center gap-4 rounded-2xl px-4 py-2.5 low:min-h-12 low:py-1.5 text-left hover:bg-pressed in-data-[by=keys]:focus:bg-pressed",
            FOCUS,
            r.off && "opacity-45",
            className,
          )}
        >
          <Sf name={r.symbol} className="size-6 shrink-0" />
          <span className="min-w-0">
            <b className="block text-lg leading-6 font-semibold">{r.says}</b>
            {r.line && <span className="block text-sm leading-4.5 text-pretty opacity-65">{r.line}</span>}
          </span>
        </button>
      </li>
    ))}
  </ul>
);
export const Behind = () => {
  const page = useView("page");
  return page === "export" ? (
    <>
      <Back says="Export my game" />
      <Export />
    </>
  ) : page === "import" ? (
    <>
      <Back says="Import a game" />
      <Import />
    </>
  ) : page === "data" ? (
    <Data />
  ) : page === "privacy" ? (
    <Privacy />
  ) : page === "load" ? (
    <Loads />
  ) : page.startsWith("credits") ? (
    <Credits key={page} at={page.slice(8)} />
  ) : page === "about" ? (
    <About />
  ) : null;
};
const Pill = ({ says, run, className }: { says: string; run: () => void; className?: string }) => (
  <Button
    variant="ghost"
    onClick={run}
    className={cn("h-10 rounded-full bg-muted px-5 text-[.9375rem] font-semibold", FOCUS, className)}
  >
    {says}
  </Button>
);
/** How many have the game open now. Nothing while nobody knows. */
export const Here = ({ className }: { className?: string }) => {
  const n = useSyncExternalStore(crowd.on, crowd.get);
  return n ? (
    <p className={cn("flex items-center gap-2 px-4 text-sm", className)}>
      <span className="size-2 rounded-full bg-[#30a852]" />
      {n > 1 ? `${n} people playing now` : "Only you right now"}
    </p>
  ) : null;
};
/** Who he is, in every detail. */
export const You = ({ inside }: { inside: Inside }) => (
  <Maker
    inside={inside}
    head={null}
    turns
    first={
      <section aria-label="Ready-made people" className="mb-7">
        <h3 className="text-sm font-semibold text-muted-foreground">Ready-made people</h3>
        <p className="mb-2.5 text-sm text-muted-foreground">Changes your face, hair and clothes</p>
        <Faces className="grid-cols-8 max-sm:grid-cols-4" />
        <Pill says={names.says.page.surprise} run={roll} className="mt-3" />
      </section>
    }
  />
);
/** The first page of the menu. */
export const Game = ({ go, around, link }: { go: () => void; around: () => void; link: () => void }) => {
  const page = useView("page"),
    place = useView("place"),
    all = useRows(go, true),
    rows = [
      ...all.slice(0, -1),
      { id: "guide", says: "Show me around", symbol: "figure.walk", line: "", low: true, run: around },
      { id: "link", says: "Copy a link", symbol: "location.fill", line: "To where you stand", low: true, run: link },
      ...all.slice(-1),
    ],
    [picture, look] = useState("");
  useEffect(() => {
    look(saves.picture());
    return () => {
      if (!see("page")) stood.clear();
    };
  }, []);
  if (page) return <Behind />;
  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <div className="low:[&>ul]:grid-cols-2 low:[&>ul]:gap-x-4">
        <Rows rows={rows} />
        <Here className="mt-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <figure className="relative aspect-[1.9] overflow-hidden rounded-3xl bg-muted max-lg:hidden">
          {picture && <img src={picture} alt="" draggable={false} className="size-full object-cover" />}
          <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-7 pt-16 pb-6 text-2xl font-bold tracking-tight text-white">
            {place}
          </figcaption>
        </figure>
      </div>
    </div>
  );
};
