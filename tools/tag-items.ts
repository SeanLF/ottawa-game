import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { choice, image, noul, TypeSafeClient, withAssets } from "@typesafe-ai/sdk";
import { type Item, type Tag, tagOf, words } from "../src/base/contracts/tags.ts";

const [from, photos] = process.argv.slice(2),
  to = "src/base/contracts/tags.json";
if (!from) throw new Error("usage: tag-items.ts <items.json> [folder of photos]");
const items: Item[] = JSON.parse(readFileSync(from, "utf8")),
  had: Record<string, Tag> = JSON.parse(readFileSync(to, "utf8")),
  client = new TypeSafeClient({
    timeout: 30_000,
    logLevel: "off",
    defaultHeaders: { "TypeSafe-Danger-Zone-Images": "true" },
  }),
  photoOf = (id: string): string | null => {
    const file = `${photos}/${id.replaceAll(":", "__")}.jpg`;
    return photos && existsSync(file) ? file : null;
  },
  told = (list: Record<string, { says: string }>) =>
    Object.fromEntries(Object.entries(list).map(([key, { says }]) => [key, says])),
  questions = {
    is: choice(words.is.asks, told(words.is.words)),
    place: choice(words.place.asks, told(words.place.words)),
    made: choice(words.made.asks, told(words.made.words)),
    ...Object.fromEntries(Object.entries(words.does).map(([key, asks]) => [key, noul(asks)])),
  },
  AT_ONCE = 8,
  todo = items.filter(({ id }) => !had[id] || (had[id].sure < words.sure && photoOf(id)));
let tokens = 0;
const work = async (): Promise<void> => {
  for (let item = todo.shift(); item; item = todo.shift()) {
    const { id, ...state } = item,
      photo = photoOf(id),
      { answers, usage } = await client.systemOne({
        state: photo
          ? withAssets`${JSON.stringify(state)} The object is the one in the middle of this picture from a game, behind the dark name plate: ${image(readFileSync(photo))}`
          : { ...state },
        questions,
      });
    tokens += usage.input_tokens ?? 0;
    had[id] = tagOf(answers as unknown as Parameters<typeof tagOf>[0]);
  }
};
const done = await Promise.allSettled(Array.from({ length: AT_ONCE }, work));
writeFileSync(
  to,
  `${JSON.stringify(Object.fromEntries(Object.entries(had).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
);
for (const one of done) if (one.status === "rejected") throw one.reason;
const unsure = Object.entries(had).filter(([, { sure }]) => sure < words.sure);
console.log(`${Object.keys(had).length} tagged, ${tokens} tokens, ${unsure.length} unsure`);
for (const [id, tag] of unsure) console.log(`${id}\t${tag.is}\t${tag.sure}`);
