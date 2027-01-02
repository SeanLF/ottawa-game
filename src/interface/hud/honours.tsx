import { cn } from "cn";
import { useEffect, useState, useSyncExternalStore } from "react";
import { since } from "../../base/core/chat-messages.ts";
import { words } from "../../base/core/translation.ts";
import { again, recorded } from "../../base/sound/spoken-lines.ts";
import { feats, honours } from "../../play/achievements/index.ts";
import type { Feat } from "../../play/achievements/rules.ts";
import { Sf } from "./glyphs.tsx";
import { type Inside, Page, Panel } from "./page.tsx";
import { Progress } from "./ui/progress.tsx";
import { useView } from "./view.ts";

const HUE: Record<Feat["rare"], string> = { common: "bg-[#8e8e93]", rare: "bg-[#0a84ff]", "very rare": "bg-[#ff9f0a]" };
const groups = [...Map.groupBy(feats, (f) => f.group)],
  cap = (s: string) => s[0].toUpperCase() + s.slice(1),
  much = (n: number) => n.toLocaleString(`${words.get()}-CA`);
const useWon = () => useSyncExternalStore(honours.on, honours.get).won;
const Medal = ({ f, got, className, symbol }: { f: Feat; got: boolean; className: string; symbol: string }) => (
  <span
    className={cn(
      "grid shrink-0 place-items-center rounded-full",
      got ? cn(HUE[f.rare], "text-white shadow-lift") : "bg-foreground/8 text-foreground/45",
      className,
    )}
  >
    <Sf name={f.symbol} className={symbol} />
  </span>
);
const About = ({ f, at }: { f: Feat; at?: number }) => {
  const way = at === undefined ? honours.far(f) : null;
  return (
    <Panel
      title={f.title}
      line={at === undefined ? "Not earned yet." : f.line}
      art={<Medal f={f} got={at !== undefined} className="mx-auto my-5 size-32" symbol="size-16" />}
    >
      {way && (
        <div className="mt-5">
          <p className="mb-1.5 flex justify-between text-sm">
            <span className="font-medium">Progress</span>
            <span className="text-muted-foreground tabular-nums">
              {much(way.have)} of {much(way.of)}
              {way.metres && " m"}
            </span>
          </p>
          <Progress value={Math.round((way.have / way.of) * 100)} aria-label="Progress" />
        </div>
      )}
      <dl className="mt-5 grid gap-2 text-sm [&_dd]:text-right [&_dt]:text-muted-foreground [&>div]:flex [&>div]:justify-between [&>div]:gap-6">
        <div>
          <dt>For</dt>
          <dd className="text-balance">{f.did}</dd>
        </div>
        <div>
          <dt>Rarity</dt>
          <dd>{cap(f.rare)}</dd>
        </div>
        {at !== undefined && (
          <>
            <div>
              <dt>Reward</dt>
              <dd className="text-balance">{f.reward}</dd>
            </div>
            <div>
              <dt>Earned</dt>
              <dd>{since(at, Date.now())}</dd>
            </div>
          </>
        )}
      </dl>
      {at !== undefined && recorded(f.id) && (
        <p className="mt-5 text-sm text-muted-foreground">Select to replay the announcement.</p>
      )}
    </Panel>
  );
};
export const Honours = ({ inside }: { inside: Inside }) => {
  const won = useWon(),
    about = useView("about"),
    [at, look] = useState<Feat>(
      () =>
        feats.find((f) => f.id === about) ??
        feats.filter((f) => f.id in won).sort((a, b) => won[b.id] - won[a.id])[0] ??
        feats[0],
    );
  useEffect(() => {
    const one = about && feats.find((f) => f.id === about),
      frame = one
        ? requestAnimationFrame(() => {
            look(one);
            inside.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
          })
        : 0;
    return () => cancelAnimationFrame(frame);
  }, [about, inside]);
  return (
    <Page inside={inside} aside={<About f={at} at={won[at.id]} />}>
      {groups.map(([says, all]) => (
        <section key={says} aria-label={says} className="mb-7">
          <h3 className="mb-2.5 flex justify-between text-sm font-semibold text-muted-foreground">
            {says}
            <span className="font-normal tabular-nums">
              {all.filter((f) => f.id in won).length} of {all.length}
            </span>
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">
            {all.map((f) => {
              const got = f.id in won;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-label={`${f.title}, ${got ? "yours" : "not yours yet"}`}
                  aria-current={f === at || undefined}
                  onClick={() => {
                    look(f);
                    if (got) again(f.id);
                  }}
                  onPointerMove={(e) => {
                    if (e.movementX || e.movementY) look(f);
                  }}
                  onFocus={() => look(f)}
                  className={cn(
                    "flex flex-col items-center gap-2.5 rounded-2xl px-2.5 pt-4 pb-3 text-center outline-none transition-[scale] duration-120 ease-sheet motion-reduce:transition-none",
                    got ? "bg-muted" : "ring-1 ring-border ring-inset",
                    f === at && "bg-pressed",
                    "in-data-[by=keys]:focus:z-1 in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing",
                  )}
                >
                  <Medal f={f} got={got} className="size-13" symbol="size-6.5" />
                  <span
                    className={cn(
                      "grid min-h-9 place-items-center text-sm leading-4.5 font-semibold text-balance",
                      !got && "text-muted-foreground",
                    )}
                  >
                    {f.title}
                  </span>
                  {got && <span className="text-[.8125rem] leading-4 text-muted-foreground lg:hidden">{f.line}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </Page>
  );
};
