import { existsSync, readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { parseArgs } from "node:util";
import { z } from "zod";
import { SOLAR } from "../../base/city-styles/city.ts";
import { type Change, type City, evolve, type Kind, kinds, type Wish } from "./city-change-records.ts";
import type { About } from "./model-catalogue.ts";
import { addressOf } from "./share-links.ts";
import { addresses, idle, usual } from "./tuning-tables.ts";

interface Field {
  type?: string;
  enum?: unknown[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  anyOf?: Field[];
}
const asked = process.argv.slice(2),
  below = asked.find((a) => /^-\d+$/.test(a)),
  HOLD = "below-zero";
const {
  positionals: [what = "help", named = "", ...rest],
  values: { door, by, follow, help },
} = parseArgs({
  args: asked.map((a) => (a === below ? HOLD : a)),
  allowPositionals: true,
  options: {
    door: { type: "string", default: process.env.DOOR ?? "http://127.0.0.1:8319" },
    by: { type: "string", default: "agent" },
    follow: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});
const id = below && named === HOLD ? below : named;
const fieldsOf = (kind: Kind) =>
  z.toJSONSchema(kinds[kind], { io: "input" }) as { properties: Record<string, Field>; required?: string[] };
const get = async <T>(path: string): Promise<T> => (await fetch(`${door}${path}`)).json() as Promise<T>;
const isKind = (name: string): name is Kind => Object.hasOwn(kinds, name);
const words = (f: Field): string =>
  f.anyOf
    ? f.anyOf
        .filter((o) => o.type !== "null")
        .map(words)
        .join(" or ")
    : f.enum
      ? f.enum.join("|")
      : `${f.type}${f.minimum !== undefined && f.maximum !== undefined && f.maximum < 1e9 ? ` ${f.minimum} to ${f.maximum}` : ""}`;
const wordy = (f: Field | undefined): boolean => f?.type === "string" || (f?.anyOf ?? []).some(wordy);
const read = (raw: string, f: Field | undefined): unknown => {
  if (wordy(f) && raw !== "null") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

const ID: Record<Kind, string> = {
  thing: "a name you choose, like bench-1",
  wish: "the id in the list of wishes",
  tune: "the address of a number, like traffic.cars.most",
  building: "the number of the building",
  fault: "the id in the list of faults",
};
const manual = async () => {
  const { shelf } = await get<About>("/city/about").catch(() => ({ shelf: null }));
  const rows = (Object.keys(kinds) as Kind[]).map((kind) => {
    const { properties, required = [] } = fieldsOf(kind);
    return `${kind} <id>: ${ID[kind]}\n${Object.entries(properties)
      .map(([name, f]) => `    ${name}=${words(f)}${required.includes(name) ? "" : ` (${JSON.stringify(f.default)})`}`)
      .join("\n")}`;
  });
  return `Changes the open city. Each change is checked, logged, and shown at once.

  city-edit-cli.ts <kind> <id> field=value ...   add it, or change only these fields
  city-edit-cli.ts <kind> <id> gone              take it away
  city-edit-cli.ts list [kind]                   what is there now, as JSON
  city-edit-cli.ts wishes [--follow]             open wishes, one line each; --follow waits for more
  city-edit-cli.ts faults [--follow]             errors in an open page, one line each; "fault <id> gone" when it is mended
  city-edit-cli.ts wish <id> state=doing         then state=done answer="Moved the bench"
  --door <address> (${door})   --by <your name> (${by})

${rows.join("\n\n")}

  x is metres east and y is metres north of the middle. turn is the way the front faces, in radians counter-clockwise from east.

Numbers that change while the page is open:
${Object.entries(usual)
  .map(
    ([name, table]) =>
      `    ${name}: ${
        name === "light" || name === "flow"
          ? `${addresses(table)
              .filter((_, k, all) => k === 0 || k === all.length - 1)
              .join(" ... ")}`
          : addresses(table)
              .filter((a) => !idle(`${name}.${a}`))
              .join(" ")
      }`,
  )
  .join("\n")}

Not at once, or not at all:
    traffic kinds, paints, teams and turn count for the next car, bicycle or plough, not for one already on the road
    traffic.ploughs.gangs goes up to 2: the page makes room for two when it opens
    words (names of months, seasons), rows added to a table, and every number in the code need the file and a reload
    a number changed in the json files themselves reaches the door when it starts again, which node --watch does by itself

Models:
${shelf ? `    ${Object.keys(shelf).join(" ")}` : `    the door at ${door} does not answer; start it to see them`}`;
};
const line = (name: string, w: Wish, shots: string) => {
  const view = addressOf(w.eye, { dream: w.world === SOLAR, month: w.month, hour: w.hour });
  return [
    name,
    w.state,
    JSON.stringify(w.text),
    `${w.what ? `${JSON.stringify(w.what)}, ` : ""}${w.on} at x=${w.x} y=${w.y} z=${w.z}`,
    w.building === null ? "" : `building ${w.building}`,
    w.thing === null ? "" : `thing ${w.thing}`,
    w.street && JSON.stringify(w.street),
    w.shot === null ? "" : `${shots}/${w.shot}.jpg`,
    view,
  ]
    .filter(Boolean)
    .join(" | ");
};
const inCode = (at: string): string =>
  at.replaceAll(/assets\/([\w.-]+\.js):(\d+):(\d+)/g, (all, file: string, row: string, column: string) => {
    const map = `${process.env.DIST ?? "dist"}/assets/${file}.map`,
      spot = existsSync(map)
        ? (new SourceMap(JSON.parse(readFileSync(map, "utf8"))).findOrigin(Number(row), Number(column)) as {
            fileName?: string;
            lineNumber?: number;
          })
        : null;
    return spot?.fileName ? `${spot.fileName.replace(/^(\.\.\/)+/, "")}:${spot.lineNumber}` : all;
  });
const LISTS: Record<string, (city: City, shots: string) => [id: string, line: () => string][]> = {
  wishes: ({ wish }, shots) =>
    Object.entries(wish)
      .filter(([, w]) => w.state === "new" || w.state === "doing")
      .map(([name, w]) => [name, () => line(name, w, shots)]),
  faults: ({ fault }) =>
    Object.entries(fault).map(([name, { says, at }]) => [
      name,
      () => [name, says, inCode(at)].map((s) => JSON.stringify(s)).join(" | "),
    ]),
};
const watch = async (list: (typeof LISTS)[string]): Promise<void> => {
  const seen = new Set<string>(),
    { shots } = await get<About>("/city/about");
  const tell = (city: City) => {
    for (const [name, says] of list(city, shots))
      if (!seen.has(name)) {
        seen.add(name);
        console.log(says());
      }
  };
  if (!follow) {
    tell(await get<City>("/city"));
    return;
  }
  while (true) {
    try {
      const { body } = await fetch(`${door}/city/news`);
      let city: City | null = null,
        held = "";
      for await (const part of (body as ReadableStream<BufferSource>).pipeThrough(new TextDecoderStream())) {
        const events = `${held}${part}`.split("\n\n");
        held = events.pop() ?? "";
        for (const event of events) {
          const [, name, data] = /event: (\w+)\ndata: (.+)/.exec(event) ?? [];
          if (name === "city") city = JSON.parse(data);
          else if (name === "change" && city) city = evolve(city, JSON.parse(data) as Change);
          if (name && city) tell(city);
        }
      }
    } catch {}
    await new Promise((again) => {
      setTimeout(again, 2000);
    });
  }
};
const send = async (kind: Kind): Promise<void> => {
  const { properties } = fieldsOf(kind),
    had = (await get<City>("/city"))[kind][id],
    pairs = rest.map((pair): [string, unknown] => {
      const [, name = pair, raw = ""] = /^(\w+)=(.*)$/s.exec(pair) ?? [];
      return [name, read(raw, properties[name])];
    });
  if (!rest.length) {
    console.error(
      `say what changes: ${Object.keys(properties)
        .map((f) => `${f}=`)
        .join(" ")} or gone`,
    );
    process.exitCode = 1;
    return;
  }
  const answer = await fetch(`${door}/city`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind,
        id,
        by,
        value: rest[0] === "gone" ? null : { ...had, ...Object.fromEntries(pairs) },
      }),
    }),
    told = await answer.json();
  if (answer.ok) {
    console.log(JSON.stringify(told));
    return;
  }
  console.error(`refused: ${(told as { why: string[] }).why.join("; ")}`);
  process.exitCode = 1;
};
const run = async (): Promise<void> => {
  if (help || what === "help") console.log(await manual());
  else if (Object.hasOwn(LISTS, what)) await watch(LISTS[what]);
  else if (what === "list") {
    const city = await get<City>("/city");
    console.log(JSON.stringify(isKind(id) ? city[id] : city, null, 1));
  } else if (isKind(what)) await send(what);
  else {
    console.error(`there is no ${what}; try --help`);
    process.exitCode = 1;
  }
};
await run().catch((e) => {
  console.error(`the door at ${door} does not answer: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
