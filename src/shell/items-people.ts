import * as THREE from "three";
import attire from "../people/attire.json" with { type: "json" };
import habits from "../people/habits.json" with { type: "json" };
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import drivers from "../taking/drivers.json" with { type: "json" };
import { attired } from "../people/attire.ts";
import { COLOURS } from "../people/habits.ts";
import { olden, oldWear, received, rowOf, WORN } from "../people/clothes.ts";
import { costumeOf, nameOf } from "../you/costumes.ts";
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
    "field-2": "Field uniform",
    "guard-3": "Ceremonial guard",
    "dress-2": "Dress uniform",
    "tee-1": "Canada Day shirt",
    "captain-1": "Captain Canada",
    "hockey-1": "Hockey player",
    "turnout-1": "Firefighter",
    "tactical-1": "Tactical police",
  },
  UNIFORMS: Record<string, string> = {
    officer: "City police",
    guard: "Parliamentary Protective Service",
    city: "City worker",
    works: "Public works",
    worksCold: "Public works, winter",
    medic: "Paramedic",
    medicCold: "Paramedic, winter",
    busdriver: "Transit driver",
  },
  ATTIRE: Record<string, string> = {
    sari: "Woman in a sari",
    kurta: "Man in a kurta",
    turban: "Man with a turban",
  },
  ROLES: readonly [string, string, string][] = [
    ["old", habit.old[0], "Elder"],
    ["sporty", habit.sporty[0], "Sporty person"],
    ["student", habit.student[0], "Student"],
    ["office", habit.office[0], "Office worker"],
    ["plain", habit.plain[0], "Plain passer-by"],
    ["night", habit.night[0], "Nightlife"],
  ],
  judges = (["judge", "judge-red", "judge-sash"] as const).flatMap((id) =>
    (["man", "woman"] as const).flatMap((body): PersonRow[] => {
      const { model, person, cut, wear } = costumeOf(id, body),
        name = nameOf(id, body);
      return model && person && cut
        ? [
            {
              id: `person:${id}-${body}`,
              name: body === "man" ? name : `${name} (woman)`,
              body: person,
              suit: model,
              as: id,
              coat: { cut, wear },
              act: "stand",
            },
          ]
        : [];
    }),
  ),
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
      if (!row) continue;
      out.push({ id: `person:uniform-${key}`, name, body: row.bodies[0], suit: key });
      if (key === "tee-1" || key === "captain-1")
        out.push({ id: `person:uniform-${key}-woman`, name: `${name}, woman`, body: row.bodies[1], suit: key });
    }
    out.push(...judges);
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
        name: `${id.startsWith("Female") ? "Woman" : "Man"} of 1893, ${Number(id.slice(-2))}`,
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
      act: "cane-stand",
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

const detach = (scene: THREE.Scene): void => {
  scene.traverse((node) => {
    if (node instanceof THREE.InstancedMesh) node.geometry = node.geometry.clone();
  });
};

const drawProp = async (scene: THREE.Scene, kind: Accessory, x: number, y: number): Promise<void> => {
  const { props } = await import("../people/props.ts"),
    draw = await props(scene),
    forward: Record<Accessory, number> = { cane: 0, walker: 0.42, pram: 0.62 },
    matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x + forward[kind], 0, -y),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
      new THREE.Vector3(1, 1, 1),
    );
  if (kind === "cane") {
    const { gripAt, tipAt } = await import("../people/elder.ts"),
      grip = new THREE.Vector3(...gripAt(-1)),
      way = new THREE.Vector3(...tipAt(-1)).sub(grip).normalize();
    matrix
      .setPosition(x, 0, -y)
      .multiply(
        new THREE.Matrix4().compose(
          grip,
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), way),
          new THREE.Vector3(1, 1, 1),
        ),
      );
  }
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
  if (row.suit === "captain-1") {
    const { caped } = await import("../fly/caped.ts"),
      whole = new THREE.Group();
    whole.position.set(x, 0, -y);
    whole.rotation.y = Math.PI / 2;
    scene.add(whole);
    caped(scene, { whole, joint: (which, to) => crew.bone(kind, which, act, to) ?? to.identity() }).step(0, {
      x: 0,
      y: 0,
    });
  }
  if (row.accessory) await drawProp(scene, row.accessory, x, y);
  detach(scene);
  const outer = new THREE.Group();
  outer.add(scene);
  scene.position.set(-x, 0, y);
  outer.userData.foot = 0;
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
