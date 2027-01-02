import { frenchFrom, words } from "../../base/core/translation.ts";

frenchFrom(async () => (await import("../app/fr.json")).default);
words.on(() => {
  document.documentElement.lang = words.get();
});
