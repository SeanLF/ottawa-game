import type { EndName } from "./arch-ends.ts";
import type { Way } from "./arch-pieces.ts";
import { limestoneJamb, passageBeam, passageDoor, passageRing, passageWindow, timberJamb } from "./arch-pieces.ts";
import { capLamp } from "./cap-lamp.ts";
import type { Slot } from "./material-slots.ts";
import type { Mesh } from "./mesh-writer.ts";
import * as extra from "./ornament-pieces.ts";
import * as top from "./roof-pieces.ts";
import * as shared from "./shared-pieces.ts";
import * as shop from "./shop-pieces.ts";
import * as turning from "./snow-door-pieces.ts";
import type { TimberPiece } from "./timber-pieces.ts";
import { TIMBER_PIECES } from "./timber-pieces.ts";
import * as trim from "./trim-pieces.ts";
import * as house from "./window-pieces.ts";

const tenths = (v: number) => Math.round(v * 10);
export const rounded = (v: number) => tenths(v) / 10;
export const fitted = (v: number, step = 0.1): readonly [size: number, scale: number] => {
  const size = Math.max(1, Math.round(v / step)) * step;
  return [size, v / size];
};
const MADE = { cut_stone: "stone", painted_wood: "wood" };
const madeOf = (slot: Slot) => (slot === "cut_stone" || slot === "painted_wood" ? MADE[slot] : slot);
const name = (kind: string, sizes: number[], ...style: (string | number)[]) =>
  [kind, ...(sizes.length ? [sizes.map(tenths).join("x")] : []), ...style].join("_");
export class Kit {
  readonly pieces = new Map<string, Mesh>();

  keep(key: string, make: () => Mesh) {
    if (!this.pieces.has(key)) this.pieces.set(key, make());
    return key;
  }

  window = (kind: house.WindowKind, w: number, h: number, style: number, clear = false) =>
    this.keep(name(`window_${kind}`, [w, h], style, ...(clear ? ["clear"] : [])), () =>
      house.windowPiece(kind, w, h, style, clear),
    );
  pendant = () => this.keep("pendant", extra.pendant);
  curtain = (w: number, h: number, kind: house.CurtainKind, size: number) =>
    this.keep(name(`curtain_${kind}`, [w, h], size), () => house.curtain(w, h, kind, size));
  sill = (w: number, slot: house.Trim) => this.keep(name(`sill_${MADE[slot]}`, [w]), () => house.sill(w, slot));
  door = (w: number, h: number, glazed: boolean) =>
    this.keep(name("door", [w, h], glazed ? "glazed" : "solid"), () => house.door(w, h, glazed));
  gate = (w: number, h: number) => this.keep(name("gate", [w, h]), () => house.gate(w, h));
  stoop = (w: number, steps: number) => this.keep(name("stoop", [w], steps), () => house.stoop(w, steps));
  pane = (w: number, h: number, style: number) =>
    this.keep(name("shop_pane", [w, h], style), () => shop.pane(w, h, style));
  shopDoor = (w: number, h: number) => this.keep(name("shop_door", [w, h]), () => shop.shopDoor(w, h));
  riser = (w: number, h: number, kind: shop.RiserKind) =>
    this.keep(name(`shop_riser_${kind}`, [w, h]), () => shop.riser(w, h, kind));
  pilaster = (h: number) => this.keep(name("shop_pilaster", [h]), () => shop.pilaster(h));
  fascia = (w: number) => this.keep(name("shop_fascia", [w]), () => shop.fascia(w));
  corbel = () => this.keep("shop_corbel", shop.corbel);
  awning = (w: number, part: shop.AwningPart) => this.keep(name(`awning_${part}`, [w]), () => shop.awning(w, part));
  awningFrame = (w: number) => this.keep(name("awning_frame", [w]), () => shop.awningFrame(w));
  signArm = () => this.keep("sign_arm", shop.signArm);
  snowDoorLeaf = () => this.keep("snow_door_leaf", turning.snowDoorLeaf);
  snowDoor = () => this.keep("snow_door", turning.snowDoor);
  woodenSteps = (count: number) => this.keep(`wooden_steps_${count}`, () => turning.woodenSteps(count));
  ramp = (drop: number) => this.keep(`ramp_${Math.round(drop * 100)}`, () => turning.ramp(drop));
  landing = () => this.keep("landing", turning.landing);
  flyDoor = () => this.keep("fly_door", turning.flyDoor);
  linen = () => this.keep("fly_linen", turning.linen);
  snowDoorStacked = () => this.keep("snow_door_stacked", turning.snowDoorStacked);
  flyPorch = () => this.keep("fly_porch", turning.flyPorch);
  flyScreen = (pattern: turning.Pattern) => this.keep(`fly_screen_${pattern}`, () => turning.flyScreen(pattern));
  capLamp = () => this.keep("cap_lamp", capLamp);

  lintel = (kind: trim.LintelKind, w: number, slot: Slot) =>
    this.keep(name(`lintel_${kind}_${madeOf(slot)}`, [w]), () => trim.lintel(kind, w, slot));
  casing = (w: number, h: number) => this.keep(name("casing", [w, h]), () => trim.casing(w, h));
  dentils = (slot: house.Trim) => this.keep(`dentils_${MADE[slot]}`, () => trim.dentils(slot));
  bracket = (slot: house.Trim, long: boolean) =>
    this.keep(`bracket_${long ? "long" : "short"}_${MADE[slot]}`, () => trim.bracket(slot, long));
  quoins = (hand: trim.Hand) => this.keep(`quoins_${hand}`, () => trim.quoins(hand));
  railing = (w: number, kind: trim.RailKind) => this.keep(name(`railing_${kind}`, [w]), () => trim.railing(w, kind));
  post = (h: number) => this.keep(name("post", [h]), () => trim.post(h));
  surround = (w: number, h: number, kind: trim.SurroundKind) =>
    this.keep(name(`surround_${kind}`, [w, h]), () => trim.surround(w, h, kind));
  downpipe = (h: number) => this.keep(name("downpipe", [h]), () => trim.downpipe(h));
  chimneyHead = (w: number, d: number) => this.keep(name("chimney_head", [w, d]), () => trim.chimneyHead(w, d));
  chimneyPots = (count: number) => this.keep(`chimney_pots_${count}`, () => trim.chimneyPots(count));
  dormer = (h: number) => this.keep(name("dormer", [h]), () => trim.dormer(h));
  dormerRoof = (slot: Slot) => this.keep(`dormer_roof_${slot}`, () => trim.dormerRoof(slot));

  passage = () => this.keep("shared_passage", shared.passage);
  longTable = () => this.keep("shared_long_table", shared.longTable);
  clockPost = () => this.keep("shared_clock_post", shared.clockPost);
  backBench = () => this.keep("shared_back_bench", shared.backBench);
  climbingStones = () => this.keep("shared_climbing_stones", shared.climbingStones);
  shutters = (w: number, h: number, state: "open" | "closed" | "single") =>
    this.keep(name(`shutters_${state}`, [w, h]), () => extra.shutters(w, h, state));
  dressing = (w: number, h: number, kind: keyof typeof extra.DRESSED) =>
    this.keep(name(`dressing_${kind}`, [w, h]), () => extra.dressing(w, h, kind));
  anchor = (kind: "x" | "s" | "bar") => this.keep(`anchor_${kind}`, () => extra.anchor(kind));
  oriel = (h: number) => this.keep(name("oriel", [h]), () => extra.oriel(h));
  orielFoot = () => this.keep("oriel_foot", extra.orielFoot);
  orielCap = (slot: Slot) => this.keep(`oriel_cap_${slot}`, () => extra.orielCap(slot));
  turretFoot = () => this.keep("turret_foot", extra.turretFoot);
  turretDrum = (slot: Slot, h: number) => this.keep(name(`turret_drum_${slot}`, [h]), () => extra.turretDrum(slot, h));
  turretBand = () => this.keep("turret_band", extra.turretBand);
  turretRoof = (slot: Slot) => this.keep(`turret_roof_${slot}`, () => extra.turretRoof(slot));
  turretWindow = () => this.keep("turret_window", extra.turretWindow);
  clock = () => this.keep("street_clock", extra.clock);
  balcony = (w: number) => this.keep(name("balcony", [w]), () => extra.balcony(w));
  portal = (w: number, h: number) => this.keep(name("portal", [w, h]), () => extra.portal(w, h));
  flowerBox = (w: number) => this.keep(name("flower_box", [w]), () => extra.flowerBox(w));
  hoist = () => this.keep("hoist", extra.hoist);
  relievingArch = (slot: Slot) => this.keep(`relieving_arch_${slot}`, () => extra.relievingArch(slot));
  passageDoor = () => this.keep("passage_door", passageDoor);
  passageWindow = () => this.keep("passage_window", passageWindow);
  limestoneJamb = (way: Way) => this.keep(`passage_jamb_limestone_${way < 0 ? "l" : "r"}`, () => limestoneJamb(way));
  timberJamb = (way: Way) => this.keep(`passage_jamb_timber_${way < 0 ? "l" : "r"}`, () => timberJamb(way));
  passageRing = (end: EndName) => this.keep(`passage_ring_${end}`, () => passageRing(end));
  passageBeam = (wide: number) => this.keep(`passage_beam_${Math.round(wide * 10)}`, () => passageBeam(wide));
  timber = (piece: TimberPiece) => this.keep(`timber_${piece}`, TIMBER_PIECES[piece]);
  winterGarden = () => this.keep("winter_garden", extra.winterGarden);
  timbers = (kind: "cross" | "diamond" | "brace", share: number, sill: number, head: number) =>
    this.keep(name(`timbers_${kind}`, [share * 10, sill, head]), () => extra.timbers(kind, share, sill, head));

  hatch = () => this.keep("roof_hatch", top.hatch);
  roofWindow = () => this.keep("roof_window", top.roofWindow);
  louvre = () => this.keep("roof_louvre", top.louvre);
  ventPipe = (h: number) => this.keep(name("vent_pipe", [h]), () => top.ventPipe(h));
  ventCap = () => this.keep("vent_cap", top.ventCap);
  turbine = () => this.keep("vent_turbine", top.turbine);
  fan = () => this.keep("roof_fan", top.fan);
  skylight = () => this.keep("skylight", top.skylight);
  unit = () => this.keep("roof_unit", top.unit);
  gasPipe = () => this.keep("gas_pipe", top.gasPipe);
  aerial = () => this.keep("aerial", top.aerial);
  mast = () => this.keep("roof_mast", top.mast);
  yagi = () => this.keep("roof_yagi", top.yagi);
  dish = () => this.keep("roof_dish", top.dish);
  clothesPosts = () => this.keep("clothes_posts", top.clothesPosts);
  duct = () => this.keep("roof_duct", top.duct);
  terrace = () => this.keep("roof_terrace", top.terrace);
  stack = (slot: Slot) => this.keep(`chimney_${slot}`, () => top.stack(slot));
  hut = (slot: Slot) => this.keep(`roof_hut_${slot}`, () => top.hut(slot));
  tank = () => this.keep("water_tank", top.tank);
}
