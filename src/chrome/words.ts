// @ts-nocheck
// Writes the words the keyboard on the screen suggests. node src/chrome/words.ts <folder with subtlex-word-frequencies and cuss> <out>
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const [from, out] = process.argv.slice(2),
  KEEPS = 9000;
const all = JSON.parse(readFileSync(`${from}/package/index.json`, "utf8")),
  { cuss } = await import(pathToFileURL(`${from}/cuss/package/index.js`).href);
/** Canadian spelling: the list comes from American subtitles. */
const spelled = (w) =>
  w
    .replace(/^(neighb|col|hon|fav|flav|harb|hum|lab|rum|behavi|od|vap|arm|sav|endeav)or/, "$1our")
    .replace(/^(cent|theat|met|lit|kilomet|fib)er(s?)$/, "$1re$2")
    .replace(/^gray/, "grey")
    .replace(/^(travel|cancel|label|model|signal)(ed|ing|er|ers)$/, "$1l$2")
    .replace(/^humourous/, "humorous");
const DROPPED = new Set([
  "don",
  "didn",
  "doesn",
  "isn",
  "wasn",
  "couldn",
  "wouldn",
  "shouldn",
  "aren",
  "ain",
  "haven",
  "hasn",
  "hadn",
  "weren",
  "ll",
  "ve",
  "re",
  "em",
  "mustn",
  "kill",
  "killed",
  "dead",
  "murder",
]);
const SHORT = [
  "don't",
  "didn't",
  "doesn't",
  "isn't",
  "wasn't",
  "can't",
  "couldn't",
  "wouldn't",
  "won't",
  "shouldn't",
  "aren't",
  "haven't",
  "hasn't",
  "it's",
  "that's",
  "there's",
  "I'm",
  "I've",
  "I'd",
  "they're",
  "you're",
  "we're",
  "let's",
  "what's",
];
const CITY = [
  "sidewalk",
  "crosswalk",
  "streetcar",
  "tram",
  "bollard",
  "roundabout",
  "underpass",
  "overpass",
  "intersection",
  "wheelchair",
  "streetlight",
  "cyclist",
  "cyclists",
  "pedestrian",
  "pedestrians",
  "bicycle",
  "parking",
  "elevator",
  "escalator",
  "staircase",
  "railing",
  "awning",
  "benches",
  "planter",
  "floating",
  "sinking",
  "flickering",
  "invisible",
  "texture",
  "shadow",
  "shadows",
  "controller",
  "keyboard",
  "minimap",
  "zombie",
  "zombies",
  "hoverboard",
  "dogsled",
  "snowmobile",
  "canoe",
  "kayak",
  "Mountie",
  "Mounties",
  "Parliament",
  "Ottawa",
  "Rideau",
  "Gatineau",
  "Canada",
  "Canadian",
];
const seen = new Set(),
  words = [],
  add = (w) => {
    const k = w.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      words.push(w);
    }
  };
for (const { word } of all) {
  if (words.length >= KEEPS) break;
  if (words.length === 60) SHORT.forEach(add);
  if (words.length === 1500) CITY.forEach(add);
  if (!/^[a-z]{3,}$/.test(word) || DROPPED.has(word) || (cuss[word] ?? 0) > 0) continue;
  add(spelled(word));
}
writeFileSync(out, `${words.join("\n")}\n`);
console.log(words.length, words.slice(0, 40).join(" "));
