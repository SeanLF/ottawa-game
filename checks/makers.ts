// @ts-nocheck
/** Reads a sampled allocation profile of Chrome (interval 8192) from stdin and prints the functions that make most, by their names in src.
 * Chrome boxes numbers and Safari does not, so boxed numbers are left out: 12 bytes each, and every sample of one stands for 683 of them. */
import { SourceMap } from "node:module";
import { json } from "node:stream/consumers";

const BOXED = 12 * Math.round(1 / (1 - Math.exp(-12 / 8192)));
const { profile, minutes, top = 5 } = await json(process.stdin),
  made = new Map(),
  maps = new Map(),
  frames = new Map(),
  kept = new Map();
const mapOf = (url) => {
  if (!maps.has(url))
    maps.set(
      url,
      fetch(`${url}.map`)
        .then((r) => r.json())
        .then(
          (m) => new SourceMap(m),
          () => null,
        ),
    );
  return maps.get(url);
};
const placeOf = async ({ functionName, url, lineNumber, columnNumber }) => {
  const at = url.startsWith("http") ? (await mapOf(url))?.findEntry(lineNumber, columnNumber) : null;
  return at?.originalSource
    ? `${at.name ?? functionName} ${at.originalSource.replace(/^(\.\.\/)+/, "")}:${at.originalLine + 1}`
    : `${functionName || "?"} ${url.split("/").at(-1)}:${lineNumber + 1}`;
};
const walk = ({ id, callFrame, children }) => {
  frames.set(id, callFrame);
  children.forEach(walk);
};
walk(profile.head);
for (const { size, nodeId } of profile.samples) if (size !== BOXED) kept.set(nodeId, (kept.get(nodeId) ?? 0) + size);
for (const [id, bytes] of kept) {
  const at = await placeOf(frames.get(id));
  made.set(at, (made.get(at) ?? 0) + bytes);
}
console.log(
  `     ${Math.round([...kept.values()].reduce((a, b) => a + b, 0) / minutes / 1e6)} MB a minute by Chrome's count without boxed numbers`,
);
for (const [at, bytes] of [...made].sort((a, b) => b[1] - a[1]).slice(0, top))
  console.log(`     ${String(Math.round(bytes / minutes / 1e6)).padStart(4)} MB a minute  ${at}`);
