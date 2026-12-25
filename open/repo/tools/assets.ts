/** Fetches the models, sounds and pictures from the published page into this folder: node tools/assets.ts [address]. The address is "homepage" in package.json if none is given. A file that is already here in full is not asked for again. */
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const root = join(import.meta.dirname, ".."), site = (process.argv[2] ?? (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { homepage?: string }).homepage ?? "").replace(/\/$/, ""), AT_ONCE = 12, TRIES = 3;
if (!/^https?:\/\//.test(site)) throw new Error('usage: node tools/assets.ts <address of the published page>, or write it in package.json as "homepage"');
const get = async (path: string): Promise<Response> => {
  for (let k = 1; ; k += 1) {
    const r = await fetch(`${site}/${path.split("/").map(encodeURIComponent).join("/")}`).catch((e: unknown) => { if (k === TRIES) throw e; return null; });
    if (r?.ok) return r;
    if (k === TRIES || r?.status === 404) throw new Error(`${path}: ${r?.status}`);
    await new Promise((done) => { setTimeout(done, 1000 * k); });
  }
};
const list = Object.entries((await (await get("files.json")).json()) as Record<string, number>).map(([path, size]) => ({ path, size, at: normalize(join(root, path.startsWith("source/") ? path.slice(7) : `public/${path}`)) }));
for (const { path, at } of list) if (!at.startsWith(join(root, "public/")) && !at.startsWith(join(root, "src/"))) throw new Error(`not a place for a file: ${path}`);
const todo = list.filter(({ at, size }) => !existsSync(at) || statSync(at).size !== size), all = todo.length, lost: string[] = [];
console.log(`${list.length} files, ${all} to fetch, ${(todo.reduce((n, f) => n + f.size, 0) / 1048576).toFixed(0)} MiB`);
let done = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let f = todo.pop(); f; f = todo.pop()) {
    try {
      const bytes = new Uint8Array(await (await get(f.path)).arrayBuffer());
      mkdirSync(dirname(f.at), { recursive: true });
      writeFileSync(`${f.at}.part`, bytes);
      renameSync(`${f.at}.part`, f.at);
    } catch (e) { lost.push(String(e)); }
    done += 1;
    if (done % 500 === 0) console.log(`${done} of ${all}`);
  }
}));
if (lost.length) { console.error(`${lost.length} files did not come. Run this again.\n${lost.slice(0, 10).join("\n")}`); process.exitCode = 1; } else console.log("everything is here");
