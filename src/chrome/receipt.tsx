import { cn } from "cn";
import type { Receipt as Rows } from "../games/board.ts";
import { past } from "../past.ts";

const EDGE = "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% 100% / 0.75rem 100%";
/** What he did, on paper, in both official languages: handed over with the arrest, or sent by mail when he got away. */
export const Receipt = ({ rows, mailed = false, className }: { rows: Rows["rows"]; mailed?: boolean; className?: string }) => {
  const old = past(), lines = rows.filter((r) => !r.aside);
  return (
    <div className={cn("w-88 max-w-full bg-[#fbfaf6] px-5 pt-5 pb-7 text-left text-[0.8125rem] leading-tight text-[#26241f] transition-[clip-path,translate] duration-900 ease-out [clip-path:inset(0_0_0_0)] starting:-translate-y-3 starting:[clip-path:inset(0_0_100%_0)] motion-reduce:transition-none", old ? "font-serif text-[0.9375rem]" : "font-mono", className)} style={{ mask: EDGE }}>
      <div className="grid gap-0.5 text-center"><b className="text-[0.9375rem] whitespace-nowrap">City of Ottawa · Ville d’Ottawa</b><span>{mailed ? "Sent by mail · Envoyé par la poste" : "Receipt · Reçu"}</span></div>
      <dl className="mt-3 grid gap-2 border-t border-dashed border-[#26241f66] pt-3">
        {lines.map(({ says, dit, value }, k) => (
          <div key={says} className={cn("flex justify-between gap-4", k === lines.length - 1 && "mt-0.5 border-t border-dashed border-[#26241f66] pt-3 text-[1.0625rem] font-bold")}>
            <dt>{says}{dit && dit !== says && <span lang="fr" className="block text-[#6b675e]">{dit}</span>}</dt><dd className="shrink-0 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 border-t border-dashed border-[#26241f66] pt-3 text-center">{mailed ? "Not paid · Impayé" : "Sorry · Désolé"}</p>
    </div>
  );
};
