import raw from "./tag-words.json" with { type: "json" };

interface Word {
  says: string;
  osm?: string;
  group?: string;
}
interface Question {
  asks: string;
  words: Record<string, Word>;
}
export const words = raw as {
  is: Question;
  place: Question;
  made: Question;
  does: Record<string, string>;
  sure: number;
};
export interface Item {
  id: string;
  name: string;
  shape: string;
  from: string;
  metres: string;
}
export interface Tag {
  is: string;
  place: string;
  made: string;
  does: string[];
  sure: number;
  by?: string;
}
interface Picked {
  choice?: string | null;
  confidence?: number | null;
}
type Answers = { is: Picked; place: Picked; made: Picked } & Record<string, Picked & { noul?: number | null }>;
export const tagOf = (answers: Answers): Tag => {
  const one = (key: "is" | "place" | "made"): string => {
    const said = answers[key].choice;
    if (!said || !words[key].words[said]) throw new Error(`no word for ${key}: ${said}`);
    return said;
  };
  return {
    is: one("is"),
    place: one("place"),
    made: one("made"),
    does: Object.keys(words.does).filter((key) => (answers[key]?.noul ?? 0) > 0.5),
    sure: Math.round((answers.is.confidence ?? 0) * 100) / 100,
  };
};
export const groupOf = (tag: Tag): string => words.is.words[tag.is]?.group ?? "Small things";
export const tagged = <T extends { id: string; kind: string; source: string; group?: string }>(
  item: T,
  tags: Record<string, Tag>,
): T => {
  const tag = tags[item.source === "furniture" ? `furniture:${item.kind}` : item.id];
  return tag ? { ...item, group: groupOf(tag) } : item;
};
