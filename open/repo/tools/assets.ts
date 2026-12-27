/** Fetches the models, sounds and pictures of the published page into this folder: node tools/assets.ts [address]. The address is "homepage" in package.json if none is given. What to fetch, and where it goes, stands in assets.sha256 of this repository. The server decides neither, and a file with another checksum is thrown away. */
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

export interface Asset {
  path: string;
  at: string;
  hash: string;
}
const LARGEST = 25 * 1024 * 1024,
  AT_ONCE = 12,
  TRIES = 3,
  HOME = new Set(["localhost", "127.0.0.1", "[::1]"]);
const PLAIN = /^(?:[\w-]+(?:\.[\w-]+)*\/)*[\w-]+(?:\.[\w-]+)*\.(?:glb|json|bones|pose|bin|ktx2|webp|jpg|png|m4a|mp3)$/,
  PICTURE = /^src\/(?:chrome\/scenes|wheel\/(?:pictures|scenes))\/[\w-]+\.webp$/,
  LINE = /^([0-9a-f]{64}) {2}(\S+)$/;
/** Where a file of the page goes: a picture of the source into its own folder, everything else into public. Any other place is refused. */
export const placeOf = (path: string): string => {
  const own = path.startsWith("source/") ? path.slice(7) : null;
  if (own === null ? !PLAIN.test(path) : !PICTURE.test(own)) throw new Error(`not a place for a file: ${path}`);
  return own ?? `public/${path}`;
};
/** Reads the list of checksums, as shasum writes it. One bad line spoils the whole list. */
export const listOf = (text: string): Asset[] =>
  text
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [, hash, path] = LINE.exec(line) ?? [];
      if (!hash || !path) throw new Error(`not a checksum: ${line.slice(0, 120)}`);
      return { path, hash, at: placeOf(path) };
    });
export const siteOf = (address: string): string => {
  const { protocol, hostname, origin, pathname } = new URL(address);
  if (protocol !== "https:" && !(protocol === "http:" && HOME.has(hostname))) throw new Error(`only https: ${address}`);
  return `${origin}${pathname.replace(/\/$/, "")}`;
};
const hashOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const taken = async (r: Response): Promise<Uint8Array> => {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of r.body ?? []) {
    size += part.length;
    if (size > LARGEST) throw new Error("larger than any file of the page");
    parts.push(part);
  }
  return Buffer.concat(parts);
};
const get = async (url: string): Promise<Uint8Array> => {
  for (let k = 1; ; k += 1) {
    const r = await fetch(url, { redirect: "error" }).catch((e: unknown) => {
      if (k === TRIES) throw e;
      return null;
    });
    if (r?.ok) return taken(r);
    if (k === TRIES || r?.status === 404) throw new Error(`answer ${r?.status}`);
    await new Promise((done) => {
      setTimeout(done, 1000 * k);
    });
  }
};
/** Makes the folder of a file, and says no if a link stands anywhere on the way there. `root` is a real path. */
const room = (root: string, at: string): string => {
  const to = join(root, at),
    folder = dirname(to);
  let up = folder;
  while (!lstatSync(up, { throwIfNoEntry: false })) up = dirname(up);
  if (!existsSync(up) || realpathSync(up) !== up || lstatSync(to, { throwIfNoEntry: false })?.isSymbolicLink())
    throw new Error(`a link stands in the way: ${at}`);
  mkdirSync(folder, { recursive: true });
  return to;
};
/** Fetches what is missing or different. Returns what did not come, with the reason. */
export const bring = async (
  address: string,
  list: readonly Asset[],
  home: string,
  say: (line: string) => void = () => {},
): Promise<string[]> => {
  const site = siteOf(address),
    root = realpathSync(home),
    lost: string[] = [];
  const todo = list.filter(({ at, hash }) => {
      const here = join(root, at);
      return !lstatSync(here, { throwIfNoEntry: false })?.isFile() || hashOf(readFileSync(here)) !== hash;
    }),
    all = todo.length;
  say(`${list.length} files, ${all} to fetch`);
  let done = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let f = todo.pop(); f; f = todo.pop()) {
        try {
          const to = room(root, f.at),
            bytes = await get(`${site}/${f.path}`),
            part = `${to}.part`;
          if (hashOf(bytes) !== f.hash) throw new Error("not the file that this repository knows");
          rmSync(part, { force: true });
          writeFileSync(part, bytes, { flag: "wx" });
          renameSync(part, to);
        } catch (e) {
          lost.push(`${f.path}: ${e instanceof Error ? e.message : String(e)}`);
        }
        done += 1;
        if (done % 500 === 0) say(`${done} of ${all}`);
      }
    }),
  );
  return lost;
};
if (import.meta.main) {
  const root = join(import.meta.dirname, ".."),
    address =
      process.argv[2] ??
      (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { homepage?: string }).homepage;
  if (!address)
    throw new Error('usage: node tools/assets.ts <address of the page>, or write it in package.json as "homepage"');
  const lost = await bring(address, listOf(readFileSync(join(root, "assets.sha256"), "utf8")), root, console.log);
  if (lost.length) {
    console.error(
      `${lost.length} files did not come:\n${lost.slice(0, 10).join("\n")}\nRun this again. If they are not the files that this repository knows, get the newest code first.`,
    );
    process.exitCode = 1;
  } else console.log("everything is here");
}
