import * as THREE from "three";
import attire from "../people/attire.json" with { type: "json" };
import habits from "../people/habits.json" with { type: "json" };
import suits from "../people/suits.json" with { type: "json" };
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import drivers from "../taking/drivers.json" with { type: "json" };
import { attired } from "../people/attire.ts";
import { COLOURS } from "../people/habits.ts";
import { olden, oldWear, received, rowOf, WORN } from "../people/clothes.ts";
import { props } from "../people/props.ts";
import type { Exhibit } from "./items-layout.ts";
import { FRONT_EAST, type Source } from "./items-source.ts";

type Wear = readonly [number, number, number, number];
type Accessory = "cane" | "walker" | "pram";
interface Coat {
  cut: string;
  wear: Wear;
  sheet?: string;
}
interface PersonRow {
  id: string;
  name: string;
  body: string;
  suit?: string;
  as?: string;
  coat?: Coat;
  act?: string;
  ill?: number;
  accessory?: Accessory;
  seed?: number;
}
const hex = (c: string): number => Number.parseInt(c.slice(1), 16),
  wearOf = (row: { coat: string; second: string; leather: string; hat?: boolean; gloves?: boolean }): Wear => [
    hex(row.coat),
    hex(row.second),
    hex(row.leather),
    WORN.boots + (row.hat ? WORN.hat : 0) + (row.gloves ? WORN.gloves : 0),
  ],
  habit = habits as unknown as Record<"old" | "sporty" | "student" | "office" | "plain" | "night", string[]>,
  SUITS: Record<string, string> = {
    "suit-1": "Person in a suit",
    "serge-3": "Mountie",
    "band-1": "Pipe band",
    "guard-4": "Ceremonial guard",
    "field-2": "Field uniform",
    "guard-3": "Ceremonial guard, scarlet",
    "dress-2": "Dress uniform",
    "duty-3": "Police duty",
    "hockey-1": "Hockey player",
    "turnout-1": "Firefighter",
    "tactical-1": "Tactical police",
    "hill-3": "Parliamentary Protective Service",
  },
  UNIFORMS: Record<string, string> = {
    officer: "City police",
    guard: "Parliamentary Protective Service",
    city: "City worker",
    works: "Public works",
    worksCold: "Public works, winter",
    medic: "Paramedic",
    medicCold: "Paramedic, winter",
    firefighter: "Firefighter",
    busdriver: "Transit driver",
  },
  ATTIRE: Record<string, string> = { sari: "Sari", kurta: "Kurta", turban: "Turban" },
  ROLES: readonly [string, string, string][] = [
    ["adult", "Male_Adult_01", "Adult"],
    ["old", habit.old[0], "Elder"],
    ["sporty", habit.sporty[0], "Sporty person"],
    ["student", habit.student[0], "Student"],
    ["office", habit.office[0], "Office worker"],
    ["suit", suits.people[0].body, "Person in a suit"],
    ["plain", habit.plain[0], "Plain passer-by"],
    ["night", habit.night[0], "Nightlife"],
    ["child", "Female_Child_01", "Child"],
  ],
  rows = (): PersonRow[] => {
    const out: PersonRow[] = ROLES.map(([id, body, name]) => ({ id: `person:role-${id}`, name, body }));
    for (const [id, body, name] of [
      ["adult-man", "Male_Adult_12", "Adult man"],
      ["adult-woman", "Female_Adult_09", "Adult woman"],
      ["child-girl", "Female_Child_01", "Girl"],
      ["child-boy", "Male_Child_01", "Boy"],
    ])
      out.push({ id: `person:body-${id}`, name, body });
    for (const [key, name] of Object.entries(SUITS)) {
      const row = (wardrobe.suits as Record<string, { bodies: string[] }>)[key];
      if (row) out.push({ id: `person:uniform-${key}`, name, body: row.bodies[0], suit: key });
    }
    for (const [key, name] of Object.entries(UNIFORMS)) {
      const row = (
        drivers.clothes as Record<
          string,
          {
            bodies: string[];
            suit: string;
            as?: string;
            cut: string;
            coat: string;
            second: string;
            leather: string;
            hat?: boolean;
            gloves?: boolean;
          }
        >
      )[key];
      if (row)
        out.push({
          id: `person:uniform-${key}`,
          name,
          body: row.bodies[0],
          suit: row.suit,
          as: row.as ?? key,
          coat: { cut: row.cut, wear: wearOf(row) },
        });
    }
    attired(0).forEach((d, k) => {
      const name = ATTIRE[attire.people[k].model.replace(/-\d+$/, "")] ?? d.model;
      out.push({ id: `person:attire-${d.model}`, name, body: d.body, suit: d.model, coat: d });
    });
    for (const id of Object.keys(wardrobe.olden.people)) {
      const row = rowOf(id),
        { model, cut } = olden(id, row, 0);
      out.push({
        id: `person:1893-${id}`,
        name: `1893, ${id.replaceAll("_", " ")}`,
        body: id,
        suit: model,
        coat: { cut, wear: received(id, oldWear(id, row, 0, 7)) },
        seed: 7,
      });
    }
    out.push({ id: "person:zombie-grown", name: "Zombie, grown", body: "Male_Adult_12", ill: 1 });
    out.push({ id: "person:zombie-woman", name: "Zombie, woman", body: "Female_Adult_09", ill: 1 });
    out.push({ id: "person:zombie-child", name: "Zombie, child", body: "Female_Child_01", ill: 1 });
    out.push({
      id: "person:older-cane",
      name: "Elder with a cane",
      body: habit.old[0],
      act: "cane",
      accessory: "cane",
    });
    out.push({
      id: "person:older-walker",
      name: "Elder with a walker",
      body: habit.old[0],
      act: "rolls",
      accessory: "walker",
    });
    out.push({
      id: "person:pram",
      name: "Someone with a pram",
      body: "Female_Adult_02",
      act: "pram",
      accessory: "pram",
    });
    return out;
  },
  TABLE = rows(),
  FOUND = new Map(TABLE.map((row) => [row.id, row]));

const cloneGeometry = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const copy = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    if (attr instanceof THREE.InterleavedBufferAttribute) {
      const old = attr.data as THREE.InterleavedBuffer & {
          isInstancedInterleavedBuffer?: boolean;
          meshPerAttribute?: number;
        },
        buffer = old.isInstancedInterleavedBuffer
          ? new THREE.InstancedInterleavedBuffer(new Float32Array(old.array), old.stride, old.meshPerAttribute ?? 1)
          : new THREE.InterleavedBuffer(new Float32Array(old.array), old.stride);
      copy.setAttribute(
        name,
        new THREE.InterleavedBufferAttribute(buffer, attr.itemSize, attr.offset, attr.normalized),
      );
    } else copy.setAttribute(name, attr.clone());
  }
  if (g.index) copy.setIndex(g.index.clone());
  return copy;
};

const detach = (scene: THREE.Scene): void => {
  scene.traverse((node) => {
    if (node instanceof THREE.InstancedMesh) node.geometry = cloneGeometry(node.geometry);
  });
};

const drawProp = async (scene: THREE.Scene, kind: Accessory, x: number, y: number): Promise<void> => {
  const draw = await props(scene),
    forward: Record<Accessory, number> = { cane: 0.28, walker: 0.42, pram: 0.62 },
    matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x + forward[kind], 0, -y),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
      new THREE.Vector3(1, 1, 1),
    );
  draw.begin();
  draw.put(kind === "walker" ? "walker" : kind, matrix, 0, new THREE.Color(COLOURS[kind][0]));
};

const makePerson = async (row: PersonRow): Promise<THREE.Object3D> => {
  const [{ company }, { me }] = await Promise.all([import("../people/bodies.ts"), import("../core/core.ts")]),
    scene = new THREE.Scene(),
    crew = await company(scene);
  let kind = -1;
  if (row.suit) {
    const hired = await crew.hire(row.body, row.suit, row.coat, row.as);
    kind = crew.all.findIndex((one) => one.id === hired);
  } else {
    kind = crew.list.findIndex((one) => one.id === row.body);
    if (kind < 0) throw new Error(`no person for ${row.id}`);
    crew.ask(kind);
    for (let n = 0; n < 400 && !crew.there(kind); n += 1) await new Promise((resolve) => setTimeout(resolve, 25));
  }
  if (kind < 0 || !crew.there(kind)) throw new Error(`no person for ${row.id}`);
  const acts = crew.all[kind].acts,
    act = acts[row.act ?? ""] ?? acts.walk ?? [0, 1, 1, 0],
    x = me.x,
    y = me.y;
  crew.begin();
  crew.put(kind, x, y, 0, 0, 1, act, row.seed ?? 1, 0, row.ill ?? 0);
  if (row.accessory) await drawProp(scene, row.accessory, x, y);
  detach(scene);
  const outer = new THREE.Group();
  outer.add(scene);
  scene.position.set(-x, 0, y);
  return outer;
};

export const personSource: Source = {
  name: "person",
  front: FRONT_EAST,
  list: async () =>
    TABLE.map(
      (row): Exhibit => ({
        id: row.id,
        name: row.name,
        kind: row.id.slice("person:".length),
        group: "People",
        source: "person",
        height: 1.8,
        radius: 0.6,
      }),
    ),
  make: async (id) => {
    const row = FOUND.get(id);
    if (!row) throw new Error(`no person ${id}`);
    return makePerson(row);
  },
};
