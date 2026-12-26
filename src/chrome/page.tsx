import { cn } from "cn";
import type { ReactNode, RefObject } from "react";

export type Inside = RefObject<HTMLDivElement | null>;
/** One page: what there is to choose on the left, and on the right, large, what he is on. */
export const Page = ({ inside, aside, snug, children }: { inside: Inside; aside?: ReactNode; /** With little room below the last row, for a page that should be seen whole. */ snug?: boolean; children: ReactNode }) => (
  <div className={cn("grid min-h-0 flex-1 gap-x-10", aside && "lg:grid-cols-[minmax(0,1fr)_20.5rem]")}>
    <div ref={inside} tabIndex={-1} className={cn("-mx-4 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 scroll-pt-14 outline-none", snug ? "scroll-pb-8 pb-5 [mask-image:linear-gradient(#0000,#000_.75rem,#000_calc(100%-1.25rem),#0000)]" : "scroll-pb-18 pb-14 [mask-image:linear-gradient(#0000,#000_.75rem,#000_calc(100%-3.5rem),#0000)]")}>{children}</div>
    {aside && <aside className="min-h-0 pt-3 pb-6 max-lg:hidden">{aside}</aside>}
  </div>
);
export const Panel = ({ art, title, line, children }: { art: ReactNode; title: string; line: string; children?: ReactNode }) => (
  <div className="flex max-h-full flex-col overflow-y-auto rounded-3xl bg-muted p-6">
    {art}
    <h3 className="mt-4 text-2xl leading-7 font-bold tracking-tight">{title}</h3>
    <p className="mt-1.5 text-[.9375rem] leading-5.5 text-pretty text-muted-foreground">{line}</p>
    {children}
  </div>
);
