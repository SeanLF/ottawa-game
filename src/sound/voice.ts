interface Readings {
  clips: Readonly<Record<string, number>>;
  lasts: Readonly<Record<string, number>>;
}
interface Voices extends Readings {
  fr?: Readings;
}
/** A recording and its own duration travel together; French falls back to English. */
export const voiceOf = (table: Voices, id: string, tongue: string): { clip: string; lasts: number } | null => {
  const french = tongue === "fr" && table.fr && Object.hasOwn(table.fr.clips, id),
    readings = french ? table.fr! : table;
  return Object.hasOwn(readings.clips, id)
    ? { clip: `said-${french ? "fr-" : ""}${id}`, lasts: readings.lasts[id] ?? 0 }
    : null;
};
