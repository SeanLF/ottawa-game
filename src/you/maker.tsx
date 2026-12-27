import { cn } from "cn";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { input } from "../core/controls";
import { Sf } from "../chrome/glyphs";
import type { Inside } from "../chrome/page";
import { useView } from "../chrome/view";
import { stops } from "../chrome/rove.ts";
import { Hint } from "../chrome/thumbs";
import { Button } from "../chrome/ui/button";
import { chillOf, coated, rowOf } from "../people/clothes";
import { past } from "../core/past";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { AGES, ages, type Age, facesAt } from "./ages.ts";
import { isYoung } from "./young.ts";
import { honours } from "../feats";
import { PARTS, partOf } from "./sections.ts";
import { COSTUMES, earns, nameOf, OUTFITS, outfits } from "./costumes.ts";
import { beardOf, type Table } from "./inks.ts";
import { measured } from "./look.ts";
import names from "./names.json";
import rows from "./parts.json";
import { Portrait } from "./himself.tsx";
import type { Sight } from "./portrait.ts";
import {
  type Body,
  bodied,
  choices,
  coverOf,
  grown,
  isWhole,
  outfitOf,
  outfitted,
  type Recipe,
  settled,
  surprise,
  tailor,
} from "./recipe.ts";

const { says } = names,
  files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
const SIGHTS: Record<(typeof PARTS)[number], Sight> = {
  body: "all",
  face: "head",
  skin: "bust",
  hair: "bust",
  clothes: "all",
};
const EYES = { brown: "#5a3a24", green: "#6f7d4e", blue: "#6d90b0" },
  FOCUS = "outline-none in-data-[by=keys]:focus:ringing",
  said = (of: object, id: string): string => (of as Record<string, string>)[id] ?? id;
/** How wide a tile is where a piece of its cloth is shown, in rem, and where on the tile that piece is. */
const WIDE = 9,
  PATCH = { tops: [0.4, 0.45], trousers: [0.4, 0.4] } as const;
type Kind = keyof typeof choices;
/** A child is somebody from head to foot, so there is no other skin and hair for it. */
const SHORT: readonly (typeof PARTS)[number][] = PARTS.filter((id) => id !== "skin" && id !== "hair");
const change = (some: Partial<Recipe>): void => {
  world.set({ who: settled({ ...world.get().who, ...some }) });
};
export const roll = (): void => {
  world.set({ who: surprise(Math.random, world.get().who.age) });
};
const AGED = Object.fromEntries(AGES.map((id) => [id, ages[id].says])) as Record<Age, string>;
const Part = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section aria-label={title} className="mb-6">
    {title && <h3 className="mb-2.5 text-sm font-semibold text-muted-foreground">{title}</h3>}
    {children}
  </section>
);
const Check = () => (
  <span className="absolute top-1.5 left-1.5 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white">
    <Sf name="checkmark" className="size-3.5" />
  </span>
);
const SMALL: Record<Body, string> = { woman: "girl", man: "boy" };
/** Pictures of what there is, cut from one strip. */
const Tiles = ({
  kind,
  body,
  only,
  now,
  name,
  pick,
}: {
  kind: Kind;
  body: Body /** Those that he can have at his age. */;
  only?: readonly string[];
  now: string;
  name: (id: string, k: number) => string;
  pick: (id: string) => void;
}) => {
  const small = only !== undefined && !choices[kind][body].includes(only[0]),
    all = small ? only : choices[kind][body],
    strip = files[`./pictures/${kind}-${small ? SMALL[body] : body}.webp`];
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2.5">
      {all.map(
        (id, k) =>
          (!only || only.includes(id)) && (
            <li key={id}>
              <button
                type="button"
                aria-label={name(id, k)}
                aria-current={id === now || undefined}
                onClick={() => pick(id)}
                className={cn(
                  "relative block w-full overflow-hidden rounded-2xl bg-muted transition-[scale] duration-120 ease-sheet hover:bg-pressed active:scale-97 motion-reduce:transition-none",
                  FOCUS,
                  id === now && "bg-pressed",
                )}
              >
                <span
                  className={cn(
                    "block w-full",
                    kind === "faces" || kind === "hairs" ? "aspect-square" : "aspect-192/223",
                  )}
                  style={{ background: `url(${strip}) ${(k / (all.length - 1)) * 100}% 0 / ${all.length * 100}% 100%` }}
                />
                {id === now && <Check />}
              </button>
            </li>
          ),
      )}
    </ul>
  );
};
const bright = (hex: string): boolean =>
  [0.3, 0.59, 0.11].reduce((n, by, k) => n + by * Number.parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16), 0) > 150;
const Dot = ({
  says: name,
  on,
  look,
  dark,
  pick,
}: {
  says: string;
  on: boolean;
  look: CSSProperties;
  dark: boolean;
  pick: () => void;
}) => (
  <button
    type="button"
    aria-label={name}
    title={name}
    aria-current={on || undefined}
    onClick={pick}
    style={look}
    className={cn(
      "grid size-10 place-items-center rounded-full ring-1 ring-foreground/15 transition-[scale] duration-120 ease-sheet ring-inset active:scale-94 motion-reduce:transition-none",
      FOCUS,
      dark ? "text-black" : "text-white",
    )}
  >
    {on && <Sf name="checkmark" className="size-4.5" />}
  </button>
);
/** Colours to choose from; before them, a little apart, the one that the thing has by itself. */
const Dots = <T extends string>({
  own,
  all,
  now,
  name,
  pick,
}: {
  own?: ReactNode;
  all: Record<T, string>;
  now: string;
  name: (id: T, k: number) => string;
  pick: (id: T) => void;
}) => (
  <ul className="flex flex-wrap items-center gap-3">
    {own}
    {(Object.entries(all) as [T, string][]).map(([id, hex], k) => (
      <li key={id}>
        <Dot
          says={name(id, k)}
          on={id === now}
          look={{ backgroundColor: hex }}
          dark={bright(hex)}
          pick={() => pick(id)}
        />
      </li>
    ))}
  </ul>
);
const Own = ({
  says: name,
  on,
  hex,
  look,
  pick,
}: {
  says: string;
  on: boolean;
  hex?: string | false /** A piece of its picture, where that is more than one colour. */;
  look?: CSSProperties;
  pick: () => void;
}) => (
  <li className="mr-1.5 border-r border-border pr-4.5">
    <Dot
      says={name}
      on={on}
      look={look ?? { backgroundColor: hex || rows.skins[3] }}
      dark={!look && bright(hex || rows.skins[3])}
      pick={pick}
    />
  </li>
);
/** The cloth in the middle of a tile, without its tile. */
const patch = (kind: "tops" | "trousers", body: Body, id: string): CSSProperties => {
  const all = choices[kind][body],
    tall = (WIDE * 223) / 192;
  return {
    background: `url(${files[`./pictures/${kind}-${body}.webp`]}) -${all.indexOf(id) * WIDE + WIDE * PATCH[kind][0] - 1.25}rem -${tall * PATCH[kind][1] - 1.25}rem / ${all.length * WIDE}rem ${tall}rem`,
  };
};
const Pills = <T extends string>({
  all,
  now,
  pick,
}: {
  all: Record<T, string>;
  now: string;
  pick: (id: T) => void;
}) => (
  <ul className="flex flex-wrap gap-2.5">
    {(Object.entries(all) as [T, string][]).map(([id, name]) => (
      <li key={id}>
        <Button
          variant="ghost"
          aria-current={id === now || undefined}
          onClick={() => pick(id)}
          className={cn(
            "h-11 rounded-full bg-muted px-5 text-[.9375rem] font-semibold",
            FOCUS,
            id === now && "bg-foreground! text-background!",
          )}
        >
          {name}
        </Button>
      </li>
    ))}
  </ul>
);
const Bodies = ({ now, age, pick }: { now: Body; age: Age; pick: (body: Body) => void }) => (
  <ul className="flex gap-3">
    {(Object.entries(isYoung(age) ? says.children : says.bodies) as [Body, string][]).map(([body, name]) => (
      <li key={body}>
        <button
          type="button"
          aria-current={body === now || undefined}
          onClick={() => pick(body)}
          className={cn(
            "relative block w-40 overflow-hidden rounded-2xl bg-muted pb-3 text-[.9375rem] font-semibold transition-[scale] duration-120 ease-sheet hover:bg-pressed active:scale-97 motion-reduce:transition-none",
            FOCUS,
            body === now && "bg-pressed",
          )}
        >
          <img
            src={files[`./pictures/${isYoung(age) ? facesAt(age, body)[0] : choices.faces[body][0]}.webp`]}
            alt=""
            width={320}
            height={400}
            draggable={false}
            className="mb-3 aspect-4/5 w-full object-cover"
          />
          {name}
          {body === now && <Check />}
        </button>
      </li>
    ))}
  </ul>
);
const DRESSED = ["none", ...COSTUMES] as const;
/** One that he has to earn shows where, until he has been there. */
const Dressed = ({
  name,
  on,
  picture,
  pick,
  where = null,
}: {
  name: string;
  on: boolean;
  picture: string;
  pick: () => void;
  where?: string | null;
}) => (
  <li>
    <button
      type="button"
      aria-current={on || undefined}
      aria-disabled={where !== null || undefined}
      onClick={() => {
        if (where === null) pick();
      }}
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-2xl bg-muted pb-2 text-[.8125rem] leading-4 font-semibold transition-[scale] duration-120 ease-sheet hover:bg-pressed active:scale-97 motion-reduce:transition-none",
        FOCUS,
        on && "bg-pressed",
      )}
    >
      <span
        aria-hidden
        className={cn("block aspect-192/223 w-full", where !== null && "opacity-35 grayscale")}
        style={{ background: picture }}
      />
      {where !== null && <Sf name="lock.fill" className="absolute top-2 left-2 size-4 text-muted-foreground" />}
      <span className="flex flex-1 flex-col items-center justify-center px-1.5 pt-1.5 text-center text-balance">
        {name}
        {where !== null && <span className="text-xs leading-4 font-normal text-muted-foreground">{where}</span>}
      </span>
      {on && <Check />}
    </button>
  </li>
);
/** Everything at once from head to foot; the first tile is his own clothes. */
const Costumes = ({ r }: { r: Recipe }) => {
  const outfit = outfitOf(r),
    small = isYoung(r.age),
    { won, met } = useSyncExternalStore(honours.on, honours.get),
    shut = (id: Parameters<typeof earns>[0] | "none"): string | null => {
      const by = id === "none" ? null : earns(id);
      return by && !("feat" in by ? by.feat in won : met.includes(id)) ? by.where : null;
    };
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2.5">
      {DRESSED.map((id, k) => (
        <Dressed
          key={id}
          name={id === "none" ? says.page.own : nameOf(id, r.body)}
          on={id === r.costume && !outfit}
          where={shut(id)}
          picture={`url(${files[`./pictures/costumes-${small ? SMALL[r.body] : r.body}.webp`]}) ${(k / (DRESSED.length - 1)) * 100}% 0 / ${DRESSED.length * 100}% 100%`}
          pick={() => change({ costume: id })}
        />
      ))}
      {!small &&
        OUTFITS.map((id, k) => (
          <Dressed
            key={id}
            name={outfits[id].says}
            on={id === outfit}
            where={shut(id)}
            picture={`url(${files[`./pictures/outfits-${r.body}.webp`]}) ${OUTFITS.length > 1 ? (k / (OUTFITS.length - 1)) * 100 : 0}% 0 / ${OUTFITS.length * 100}% 100%`}
            pick={() => {
              world.set({ who: outfitted(r, id) });
            }}
          />
        ))}
    </ul>
  );
};
/** What covers his own clothes outside at this moment. */
const over = (r: Recipe): string | null =>
  r.costume !== "none"
    ? says.page.covers
    : past()
      ? says.page.old
      : coated(rowOf(tailor(r)), chillOf(world.get().month, skies().snow))
        ? says.page.winter
        : null;
const Clothes = ({ r }: { r: Recipe }) => {
  const { top, bottom, colour } = says.page,
    covered = over(r),
    low = isWhole(r.top) ? null : r.trousers;
  return (
    <>
      <Part title={says.page.costumes}>
        <Costumes r={r} />
      </Part>
      {covered && <p className="mb-5 text-sm text-muted-foreground">{covered}</p>}
      {!isYoung(r.age) && (
        <>
          <Part title={top}>
            <Tiles
              kind="tops"
              body={r.body}
              now={r.top}
              name={(id) => said(says.tops, id)}
              pick={(id) => change({ top: id, topColour: "own" })}
            />
          </Part>
          <Part title={colour}>
            <Dots
              own={
                <Own
                  says={says.colours.own}
                  on={r.topColour === "own"}
                  look={patch("tops", r.body, r.top)}
                  pick={() => change({ topColour: "own" })}
                />
              }
              all={rows.colours}
              now={r.topColour}
              name={(id) => says.colours[id]}
              pick={(topColour) => change({ topColour })}
            />
          </Part>
          {low && (
            <>
              <Part title={bottom}>
                <Tiles
                  kind="trousers"
                  body={r.body}
                  now={low}
                  name={(id) => said(says.trousers, id)}
                  pick={(id) => change({ trousers: id, trousersColour: "own" })}
                />
              </Part>
              <Part title={colour}>
                <Dots
                  own={
                    <Own
                      says={says.colours.own}
                      on={r.trousersColour === "own"}
                      look={patch("trousers", r.body, low)}
                      pick={() => change({ trousersColour: "own" })}
                    />
                  }
                  all={rows.colours}
                  now={r.trousersColour}
                  name={(id) => says.colours[id]}
                  pick={(trousersColour) => change({ trousersColour })}
                />
              </Part>
            </>
          )}
        </>
      )}
    </>
  );
};
/** Everything he can choose about himself, and himself beside it, large. */
export const Maker = ({
  inside,
  head,
  first,
  turns = false,
}: {
  inside: Inside;
  head: ReactNode /** L2 and R2 lead from part to part. */;
  turns?: boolean /** What stands before the body: somebody ready-made. */;
  first?: ReactNode;
}) => {
  const r = useSyncExternalStore(world.on, () => world.get().who),
    [chose, go] = useState<(typeof PARTS)[number]>("body"),
    [table, know] = useState<Table | null>(null),
    { page } = says,
    small = isYoung(r.age),
    cover = coverOf(r.hair),
    parts = small ? SHORT : PARTS,
    part = parts.includes(chose) ? chose : "body",
    had = useRef<Partial<Record<Body, Recipe>>>({}),
    once = useRef<Partial<Record<`${Body} ${Age}`, Recipe>>>({});
  useEffect(() => {
    void measured().then(know, () => undefined);
  }, []);
  const asked = partOf(useView("row")),
    list = useRef<HTMLUListElement>(null),
    turned = useRef(false);
  useEffect(() => {
    if (!asked) return;
    turned.current = true;
    go(asked);
  }, [asked]);
  useEffect(() => {
    if (!turns) return;
    const by = (n: number) => () => {
      turned.current = true;
      go(parts[(parts.indexOf(part) + n + parts.length) % parts.length]);
    };
    input.on("nextpart", by(1));
    input.on("lastpart", by(-1));
    return () => {
      input.on("nextpart", () => undefined);
      input.on("lastpart", () => undefined);
    };
  }, [turns, parts, part]);
  /** He stands on what he has on in the new part, so that the next push already chooses there. */
  useEffect(() => {
    const all = inside.current;
    if (!turned.current || !all) return;
    turned.current = false;
    all.scrollTop = 0;
    const own = stops(all).filter((e) => !list.current?.contains(e));
    (own.find((e) => e.ariaCurrent) ?? own[0])?.focus({ preventScroll: true });
    if (document.activeElement instanceof HTMLElement) document.activeElement.scrollIntoView({ block: "nearest" });
  }, [part, inside]);
  return (
    <div className="grid min-h-0 flex-1 gap-x-10 gap-y-4 max-lg:grid-rows-[42dvh_minmax(0,1fr)] low:grid-rows-[minmax(0,1fr)]! low:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]! lg:grid-cols-[minmax(0,1fr)_minmax(22rem,40%)]">
      <Portrait sight={SIGHTS[part]} className="lg:order-2 lg:my-3" />
      <div
        ref={inside}
        tabIndex={-1}
        className="scrolls -mx-4 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-14 scroll-pt-14 scroll-pb-18 outline-none"
      >
        {head}
        <div className="mb-6 -ml-3 flex items-center gap-2">
          {turns && <Hint action="lastpart" />}
          <ul ref={list} className="flex flex-wrap gap-1">
            {parts.map((id) => (
              <li key={id}>
                <Button
                  variant="ghost"
                  aria-current={id === part || undefined}
                  onClick={() => go(id)}
                  className={cn(
                    "h-10 rounded-full px-4 text-[.9375rem] max-sm:px-3 font-semibold",
                    FOCUS,
                    id === part && "bg-pressed",
                  )}
                >
                  {says.parts[id]}
                </Button>
              </li>
            ))}
          </ul>
          {turns && <Hint action="nextpart" />}
        </div>
        {part === "body" && first}
        {part === "body" && (
          <Part>
            <Bodies
              now={r.body}
              age={r.age}
              pick={(body) => {
                if (body === r.body) return;
                had.current[r.body] = r;
                world.set({ who: bodied(r, body, had.current[body]) });
              }}
            />
          </Part>
        )}
        {part === "body" && (
          <Part title={page.age}>
            <Pills
              all={AGED}
              now={r.age}
              pick={(age) => {
                if (age === r.age) return;
                once.current[`${r.body} ${r.age}`] = r;
                world.set({ who: grown(r, age, once.current[`${r.body} ${age}`]) });
              }}
            />
            {ages[r.age].old && (
              <div className="mt-4">
                <Pills all={{ on: page.cane }} now={r.cane ? "on" : ""} pick={() => change({ cane: !r.cane })} />
              </div>
            )}
          </Part>
        )}
        {part === "face" && (
          <>
            <Part title={says.parts.face}>
              <Tiles
                kind="faces"
                body={r.body}
                only={facesAt(r.age, r.body)}
                now={r.face}
                name={(_, k) => `Face ${k + 1}`}
                pick={(face) => change({ face, eyes: "own", beard: "own" })}
              />
            </Part>
            {!small && (
              <>
                <Part title={page.eyes}>
                  <Dots all={EYES} now={r.eyes} name={(id) => said(says.eyes, id)} pick={(eyes) => change({ eyes })} />
                </Part>
                {r.body === "man" && !rows.beards.includes(r.face) && (
                  <Part title={page.beard}>
                    <Pills all={says.beards} now={beardOf(r) ?? "own"} pick={(beard) => change({ beard })} />
                  </Part>
                )}
                <Part>
                  <Pills
                    all={{ on: page.glasses }}
                    now={r.glasses ? "on" : ""}
                    pick={() => change({ glasses: !r.glasses })}
                  />
                </Part>
              </>
            )}
          </>
        )}
        {part === "skin" && (
          <Part>
            <Dots
              own={
                <Own
                  says={says.hairColours.own}
                  on={r.skin === "own"}
                  hex={table?.[r.face].skin}
                  pick={() => change({ skin: "own" })}
                />
              }
              all={rows.skins}
              now={r.skin}
              name={(_, k) => `Skin tone ${k + 1}`}
              pick={(skin) => change({ skin })}
            />
          </Part>
        )}
        {part === "hair" && (
          <>
            <Part title={says.parts.hair}>
              <Tiles
                kind="hairs"
                body={r.body}
                now={r.hair}
                name={(id) => said(says.hairs, id)}
                pick={(hair) => change({ hair, wrapColour: "own" })}
              />
            </Part>
            {cover && (
              <Part title={(says.cloths as Partial<Record<string, string>>)[r.hair] ?? page.colour}>
                <Dots
                  own={
                    <Own
                      says={says.colours.own}
                      on={r.wrapColour === "own"}
                      hex={table?.[r.hair].cloth}
                      pick={() => change({ wrapColour: "own" })}
                    />
                  }
                  all={rows.colours}
                  now={r.wrapColour}
                  name={(id) => says.colours[id]}
                  pick={(wrapColour) => change({ wrapColour })}
                />
              </Part>
            )}
            {cover !== "all" && (
              <Part title={cover ? page.hairColour : page.colour}>
                <Dots
                  own={
                    <Own
                      says={says.hairColours.own}
                      on={r.hairColour === "own"}
                      hex={table?.[r.hair].hair}
                      pick={() => change({ hairColour: "own" })}
                    />
                  }
                  all={rows.hairColours}
                  now={r.hairColour}
                  name={(id) => says.hairColours[id]}
                  pick={(hairColour) => change({ hairColour })}
                />
              </Part>
            )}
          </>
        )}
        {part === "clothes" && <Clothes r={r} />}
      </div>
    </div>
  );
};
