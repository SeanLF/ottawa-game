import { SourceMap, type SourceMapping } from "node:module";
import { json } from "node:stream/consumers";

interface CallFrame {
  functionName: string;
  url: string;
  lineNumber: number;
  columnNumber: number;
}
interface ProfileNode {
  id: number;
  callFrame: CallFrame;
  children: ProfileNode[];
}
interface Profile {
  head: ProfileNode;
  samples: { size: number; nodeId: number }[];
}
interface Input {
  profile: Profile;
  minutes: number;
  top?: number;
}
const BOXED = 12 * Math.round(1 / (1 - Math.exp(-12 / 8192)));
const { profile, minutes, top = 5 } = (await json(process.stdin)) as Input,
  made = new Map<string, number>(),
  maps = new Map<string, Promise<SourceMap | null>>(),
  frames = new Map<number, CallFrame>(),
  kept = new Map<number, number>();
const mapOf = (url: string) => {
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
const placeOf = async ({ functionName, url, lineNumber, columnNumber }: CallFrame) => {
  const at = (url.startsWith("http") ? (await mapOf(url))?.findEntry(lineNumber, columnNumber) : null) as
    | (SourceMapping & { name?: string })
    | null
    | undefined;
  return at?.originalSource
    ? `${at.name ?? functionName} ${at.originalSource.replace(/^(\.\.\/)+/, "")}:${at.originalLine + 1}`
    : `${functionName || "?"} ${url.split("/").at(-1)}:${lineNumber + 1}`;
};
const walk = ({ id, callFrame, children }: ProfileNode) => {
  frames.set(id, callFrame);
  children.forEach(walk);
};
walk(profile.head);
for (const { size, nodeId } of profile.samples) if (size !== BOXED) kept.set(nodeId, (kept.get(nodeId) ?? 0) + size);
for (const [id, bytes] of kept) {
  const frame = frames.get(id);
  if (!frame) throw new Error("no frame");
  const at = await placeOf(frame);
  made.set(at, (made.get(at) ?? 0) + bytes);
}
console.log(
  `     ${Math.round([...kept.values()].reduce((a, b) => a + b, 0) / minutes / 1e6)} MB a minute by Chrome's count without boxed numbers`,
);
for (const [at, bytes] of [...made].sort((a, b) => b[1] - a[1]).slice(0, top))
  console.log(`     ${String(Math.round(bytes / minutes / 1e6)).padStart(4)} MB a minute  ${at}`);
