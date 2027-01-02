import * as THREE from "three";
import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { missing } from "../../base/core/load-failure.ts";
import { PUBLIC } from "../../base/core/public-paths.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { left } from "../../play/saves/game-left.ts";
import type { Hit } from "../browser-page/ground-cursor.ts";
import { all as slots } from "../command-wheel/slots.ts";
import { english } from "../hud/places.ts";
import { ownerAt, type Walled } from "./building-footprint.ts";
import { type Asked, change, enough, type Wish } from "./city-change-records.ts";
import { frame, written as listed, machine } from "./fault-details.ts";
import { live } from "./live-city-updates.ts";
import { type Fate, type Note, outbox } from "./note-outbox.ts";
import type { Told } from "./note-schema.ts";
import type { Things } from "./placed-objects.ts";
import { sent } from "./sent-notes.ts";
import { addressOf } from "./share-links.ts";
import { type Body, bodyAt, nameOf } from "./tap-target-names.ts";

type Wished = Extract<Asked, { kind: "wish" }>["value"] & object;
type Spot = Pick<Wished, "x" | "y" | "z" | "on" | "building" | "thing"> & { what: string };
interface State {
  open: boolean;
  aims: boolean;
  pin: Spot | null;
  busy: boolean;
  wrong: string;
  draft: string;
  again: boolean;
  sent: Spot | null;
  name: string;
  adds: boolean;
  id: string;
}
type Draft = Pick<State, "draft" | "pin" | "again" | "name">;
interface Ways {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  chip: string;
  camera: THREE.PerspectiveCamera;
  things: Things;
  hit: (x: number, y: number) => Hit | null;
  pointer: () => [number, number] | null;
  around: () => Iterable<Walled & { signs: Sign[] }>;
  street: (x: number, y: number) => string;
  called: (own: number) => string;
  bodies: () => Body[];
  room: (x: number, y: number, z: number) => string | null;
}
const SKY = 40,
  WIDE = 1600,
  GOOD = 0.85,
  SLACK = 1.5,
  FAR = 700,
  CROWD = 300,
  BEHIND = 0.4,
  PACE = 560,
  TURN = 1.9,
  THANKS = 3000,
  LATER = "note for later",
  STILL = 20000,
  PATIENT = 10_000,
  FULL = 429,
  ears = new Set<() => void>(),
  marks = new Map<string, HTMLElement>(),
  hidden = new Set<string>();
const later = (): Partial<Draft> => {
  try {
    return JSON.parse(localStorage.getItem(LATER) ?? "{}") as Partial<Draft>;
  } catch {
    return {};
  }
};
let state: State = {
    open: false,
    aims: false,
    pin: null,
    busy: false,
    wrong: "",
    draft: "",
    again: false,
    sent: null,
    name: "",
    adds: false,
    id: "",
    ...later(),
  },
  due = false,
  touched = -Infinity,
  ways: Ways | null = null,
  waiting: ((jpeg: Blob | null) => void) | null = null,
  turn = 0;
const set = (more: Partial<State>): void => {
  state = { ...state, ...more };
  ears.forEach((f) => {
    f();
  });
};
const keep = (): void => {
  if (left.now) return;
  const { draft, pin, again, name } = state;
  try {
    if (draft.trim() || name) localStorage.setItem(LATER, JSON.stringify({ draft, pin, again, name }));
    else localStorage.removeItem(LATER);
  } catch (e) {
    console.warn("no room for the unfinished note", String(e));
  }
};
const round = (v: number, by = 100): number => Math.round(v * by) / by;

const readable = (id: string): string => {
  const model = live.get().thing[id]?.model.split("/").pop()?.replaceAll(/[-_]/g, " ") ?? id;
  return model.charAt(0).toUpperCase() + model.slice(1);
};
let foot: Hit | null = null;
const upright = (at: THREE.Vector3, far: number): Hit => {
  const { x, z } = (ways as Ways).camera.position,
    dx = x - at.x,
    dz = z - at.z,
    l = Math.hypot(dx, dz) || 1;
  return { x: at.x, y: -at.z, z: at.y, kind: "wall", normal: [dx / l, 0, dz / l], far };
};
const pick = (px: number, py: number): Spot | null => {
  if (!ways) return null;
  const { camera, hit, things, around, street, called, bodies, room } = ways,
    ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
  const h = hit(px, py),
    over = me.indoors === null ? things.under(ray) : null;
  foot = h;
  if (over && (!h || over.far < h.far)) foot = upright(over.at, over.far);
  if (over && (!h || over.far < h.far))
    return {
      x: round(over.at.x),
      y: round(-over.at.z),
      z: round(over.at.y),
      on: "ground",
      thing: over.id,
      what: readable(over.id),
    };
  const body = me.indoors === null ? bodyAt(ray.ray, bodies(), h?.far ?? CROWD) : null;
  if (body) foot = upright(body.at, body.at.distanceTo(camera.position));
  if (body) return { x: round(body.at.x), y: round(-body.at.z), z: round(body.at.y), on: "ground", what: body.says };
  if (h) {
    const spot = {
        x: round(h.x),
        y: round(h.y),
        z: round(h.z),
        on: h.kind,
        building: h.kind === "ground" || me.indoors !== null ? null : ownerAt(around(), h.x, h.y),
      },
      { x: ahead, z: back } = ray.ray.direction;
    return {
      ...spot,
      what:
        room(h.x + ahead * BEHIND, h.y - back * BEHIND, h.z) ??
        nameOf(spot, { signs: [...around()].map((t) => t.signs), called, street }),
    };
  }
  const at = ray.ray.at(SKY, new THREE.Vector3());
  foot = upright(at, SKY);
  return { x: round(at.x), y: round(-at.z), z: round(at.y), on: "nothing", what: "" };
};
const onScreen = ({ x, y, z }: Pick<Spot, "x" | "y" | "z">): { x: number; y: number; far: number } | null => {
  if (!ways) return null;
  const at = new THREE.Vector3(x, z, -y),
    far = at.distanceTo(ways.camera.position),
    { x: u, y: v, z: deep } = at.project(ways.camera);
  return deep > 1 || Math.abs(u) > 1.1 || Math.abs(v) > 1.1
    ? null
    : { x: ((u + 1) / 2) * innerWidth, y: ((1 - v) / 2) * innerHeight, far };
};
export const details = (): string => (ways ? listed(machine(ways.canvas, ways.chip)) : "");
const mail = async (at: Spot, text: string): Promise<Fate> => {
  const { month, hour, style } = world.get(),
    street = ways?.street(at.x, at.y) ?? "",
    eye = { ...me, indoors: me.indoors ?? null };
  const note: Told = {
    id: state.id || crypto.randomUUID(),
    text,
    name: state.name,
    place: [...new Set([english(at.what), english(street)])].filter(Boolean).join(", ").slice(0, 240),
    city: slots.get(me.dream ? "solarpunk" : style)?.says ?? style,
    month,
    hour: round(hour),
    x: at.x,
    y: at.y,
    link: `${location.origin}/?${addressOf(eye, { dream: me.dream > 0.5, month, hour })}`.slice(0, 600),
    details: state.adds ? details() : "",
  };
  set({ id: note.id });
  const r = await fetch("/tell", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(note),
    signal: AbortSignal.timeout(PATIENT),
  }).catch(missing("the answer from the server"));
  if (r?.status === FULL) return "refused";
  if (r?.status !== 201) return "away";
  sent.add({ id: note.id, at: Date.now(), text, place: note.place, way: `/${new URL(note.link).search}` });
  return "sent";
};
const picture = (): Promise<Blob | null> =>
  new Promise((done) => {
    waiting = done;
  });
const copy = (
  canvas: HTMLCanvasElement | OffscreenCanvas,
  at: { x: number; y: number } | null,
  done: (jpeg: Blob | null) => void,
): void => {
  const out = document.createElement("canvas"),
    k = Math.min(1, WIDE / canvas.width),
    g = out.getContext("2d");
  out.width = canvas.width * k;
  out.height = canvas.height * k;
  if (!g) {
    done(null);
    return;
  }
  g.drawImage(canvas, 0, 0, out.width, out.height);
  if (at)
    for (const [colour, wide] of [
      ["#fff", 7],
      ["#ff9500", 3.5],
    ] as const) {
      g.beginPath();
      g.arc(at.x * (out.width / innerWidth), at.y * (out.height / innerHeight), 26, 0, 7);
      g.lineWidth = wide;
      g.strokeStyle = colour;
      g.stroke();
    }
  out.toBlob(done, "image/jpeg", GOOD);
};
const KEPT = "unsent notes",
  INSIDE = 120;
const written = (jpeg: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(jpeg);
  });
export const unsent = outbox({
  send: async ({ id, value, jpeg }) => {
    const shot = jpeg && (await live.picture(id, await (await fetch(jpeg)).blob()).catch(() => false)) ? id : null;
    return live.send({ kind: "wish", id, value: { ...value, shot } });
  },
  read: () => {
    try {
      return JSON.parse(localStorage.getItem(KEPT) ?? "[]") as Note[];
    } catch {
      return [];
    }
  },
  write: (notes) => {
    for (const all of [notes, notes.map((n) => ({ ...n, jpeg: null }))])
      try {
        localStorage.setItem(KEPT, JSON.stringify(all));
        return;
      } catch (e) {
        console.warn("no room for the pictures of unsent notes", String(e));
      }
  },
});
const alive = (w: Pick<Wish, "state" | "eye">): boolean =>
  w.state !== "seen" &&
  (w.eye.indoors === null) === (me.indoors === null) &&
  (me.indoors === null || Math.hypot(w.eye.x - me.x, w.eye.y - me.y) < INSIDE);
const lay = (name: string, spot: Pick<Spot, "x" | "y" | "z">): void => {
  const e = marks.get(name),
    at = onScreen(spot),
    show = at !== null && at.far < FAR && !hidden.has(name);
  if (!e) return;
  e.style.visibility = show || name === SENT ? "visible" : "hidden";
  if (show) e.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`;
  else if (name === SENT) e.style.translate = "50vw 75vh";
};
const look = (): void => {
  if (due && !state.open && !state.busy) {
    due = false;
    if (state.again) void tell.send();
  }
  const all: [string, Pick<Spot, "x" | "y" | "z">][] = [
      ...Object.entries(live.get().wish).filter(([, w]) => alive(w)),
      ...unsent.get().notes.map((n): [string, Note["value"]] => [n.id, n.value]),
    ],
    [name, spot] = all[turn++ % (all.length || 1)] ?? [];
  if (!name || !spot || !ways) return;
  const at = onScreen(spot),
    h = at && ways.hit(at.x, at.y);
  if (at && h && h.far < at.far - SLACK - at.far * 0.03) hidden.add(name);
  else hidden.delete(name);
};

const thanks = (pin: Spot): void => {
  set({ sent: pin });
  setTimeout(() => {
    if (state.sent === pin) set({ sent: null });
  }, THANKS);
  tell.close();
};
export const PIN = "pin",
  SENT = "sent";
export const tell = {
  get: (): State => state,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  mark:
    (name: string) =>
    (e: HTMLElement | null): void => {
      if (e) marks.set(name, e);
      else marks.delete(name);
    },
  alive,
  writing: (): boolean => state.open && performance.now() - touched < STILL,
  open: (): void => {
    touched = performance.now();
    const [x, y] = (input.device() === "mouse" ? ways?.pointer() : null) ?? [innerWidth / 2, innerHeight / 2];
    set({ open: true, pin: (state.draft && state.pin) || pick(x, y), wrong: "" });
    input.layer("tell", true);
    tell.aim(input.device() === "pad" && !state.draft.trim());
  },
  aim: (aims: boolean): void => {
    set({ aims });
    input.layer("pin", aims && state.open);
  },
  close: (): void => {
    set({ open: false, busy: false, wrong: "", ...(!state.draft.trim() && { draft: "", pin: null }) });
    keep();
    input.layer("pin", false);
    input.layer("tell", false);
  },
  write: (change: (text: string) => string): void => {
    touched = performance.now();
    set({ draft: change(state.draft), again: false, wrong: "" });
    keep();
  },
  tap: (x: number, y: number): boolean => {
    if (state.open) set({ pin: pick(x, y) ?? state.pin });
    return state.open;
  },
  nudge: ([x, y]: readonly [number, number], dt: number): void => {
    if (!x && !y) return;
    const at = (state.pin && onScreen(state.pin)) ?? { x: innerWidth / 2, y: innerHeight / 2 },
      much = PACE * Math.hypot(x, y) * dt,
      inside = (v: number, most: number): number => Math.max(8, Math.min(most - 8, v));
    const pin = pick(inside(at.x + x * much, innerWidth), inside(at.y - y * much, innerHeight));
    if (pin) set({ pin });
  },
  turn: ([x, y]: readonly [number, number], dt: number): void => {
    me.look -= x * Math.abs(x) * TURN * dt;
    me.tilt = Math.max(-1.2, Math.min(1.2, me.tilt + y * Math.abs(y) * TURN * 0.6 * dt));
  },
  send: async (): Promise<void> => {
    const { pin, busy, draft: text } = state;
    if (!pin || busy) return;
    if (!enough(text)) {
      set({ wrong: "Write at least three letters." });
      return;
    }
    set({ busy: true, wrong: "" });
    if (PUBLIC) {
      const fate = await mail(pin, text.trim());
      set({
        busy: false,
        ...(fate === "sent"
          ? { draft: "", id: "", adds: false }
          : {
              wrong:
                fate === "refused"
                  ? "There were too many notes today. Your text stays here, so please try again tomorrow."
                  : "It did not arrive. Your text stays here, so please try again.",
            }),
      });
      if (fate === "sent") {
        happen("asked");
        thanks(pin);
      }
      return;
    }
    const id = `w-${Date.now().toString(36)}`,
      { month, hour, style } = world.get(),
      { x, y, look: facing, tilt, lift, indoors } = me;
    const value: Wished = {
      ...pin,
      text,
      street: ways?.street(pin.x, pin.y) ?? "",
      eye: { x: round(x), y: round(y), look: round(facing, 1000), tilt: round(tilt, 1000), lift: round(lift), indoors },
      world: me.dream ? "solarpunk" : "today",
      style: me.dream ? "solarpunk" : style,
      month,
      hour: round(hour),
    };
    const fits = change.safeParse({ kind: "wish", id, value });
    if (!fits.success) {
      set({ busy: false, wrong: `This cannot be stored: ${fits.error.issues[0].message}` });
      return;
    }
    const jpeg = await picture(),
      fate = await unsent.post({
        id,
        value,
        jpeg: jpeg && (await written(jpeg).catch(missing("the picture"))),
      });
    set({ busy: false, again: fate === "refused", ...(fate !== "refused" && { draft: "" }) });
    keep();
    if (fate !== "refused") happen("asked");
    if (fate !== "sent") return;
    thanks(pin);
  },
  seen: (id: string): void => {
    const w = live.get().wish[id];
    if (w?.state === "done") void live.send({ kind: "wish", id, value: { ...w, state: "seen" } });
  },
  start: (all: Ways): void => {
    ways = all;
    live.on((now, _, whole) => {
      due ||= whole;
      if (whole || unsent.get().fate === "sent") void unsent.flush((id) => Object.hasOwn(now.wish, id));
    });
    input.on("untell", tell.close);
    addEventListener("pagehide", keep);
  },
  look,
  foot: (): Hit | null => {
    const { open, pin } = state;
    if (!open || !pin) return null;
    if (!foot || Math.hypot(foot.x - pin.x, foot.y - pin.y) > 0.1)
      foot = { ...pin, kind: "ground", normal: [0, 1, 0], far: 10 };
    return foot;
  },
  named: (name: string): void => {
    set({ name });
    keep();
  },
  adds: (adds: boolean): void => set({ adds }),
  drawn: (): void => {
    if (PUBLIC && !state.open) frame();
    if (state.open && state.pin) {
      if (me.indoors === null) marks.get(PIN)?.style.setProperty("visibility", "hidden");
      else lay(PIN, state.pin);
    }
    if (state.sent) lay(SENT, state.sent);
    for (const [id, w] of Object.entries(live.get().wish))
      if (alive(w)) lay(id, w);
      else marks.get(id)?.style.setProperty("visibility", "hidden");
    for (const { id, value } of unsent.get().notes)
      if (alive({ state: "new", eye: { ...value.eye, indoors: value.eye.indoors ?? null } })) lay(id, value);
    if (waiting && ways) {
      const done = waiting;
      waiting = null;
      copy(ways.canvas, state.pin && onScreen(state.pin), done);
    }
  },
};
