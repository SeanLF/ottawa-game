/** Everything that can happen to him. A game or a part of the city says so with `happen`; whoever wants to know listens with `onHappen`. A child is never the kind of a hit, a head or a cure. */
export const WHAT = {
  felt: "his controller had a reason to shake; kind: wall, post, tree, car, landing, jump, tip, shot, bite; much: how hard, 0 to 1",
  bumped: "he drives into something on wheels; kind: car, bike, cart, bus, parked car, parked cart; much: metres a second",
  felled: "he knocks over something of the city; kind: sign, lamp, signal, fence, thing; much: the kilojoules it held",
  honked: "he gives the signal of his ride; kind: the ride; much: how many metres it carries",
  jumped: "he hops or jumps",
  fell: "he falls into or down something; kind: canal, river, stairs, roof; much: metres",
  hurt: "he hits something too hard, or it hits him; kind: landing, crash, shot, struck; much: metres a second",
  hit: "his shot hits; kind: zombie, officer, person, horse, thing",
  swung: "he hits somebody with what he swings; kind: what he swings, officer, horse",
  ran: "he runs somebody over; kind: person, officer; much: metres a second",
  fired: "he shoots in the city; kind: street, memorial",
  down: "he has no hearts left",
  flashed: "a camera caught him at a red light; much: dollars",
  fined: "he is arrested and gets a bill; much: dollars",
  head: "his shot hits a head; kind: zombie, officer, person",
  cured: "somebody bitten is well again because of him; kind: adult, dog",
  over: "a round ends; kind: zombies won, zombies lost, paintball won; much: seconds it lasted",
  took: "he takes a ride that is not his; kind: its model",
  wanted: "the Mounties want him more; much: the leaves he has now",
  lost: "the Mounties lose him; much: the most leaves he had",
  caught: "the Mounties catch him; much: the leaves he had",
  pelted: "a child hits him; kind: snowball, water",
  point: "a point ends; kind: tennis won, tennis lost, pickleball won, pickleball lost",
  mounted: "he gets on; kind: the ride",
  rode: "he has gone some way; kind: the ride, walk on foot, air above the ground; much: metres",
  place: "he is at a place; kind: a name in places.json",
  season: "he is out in a season; kind: spring, summer, autumn, winter",
  snow: "it snows on him; much: seconds without a break",
  sky: "he looks at the sky; much: seconds without a break",
  still: "he does not move; much: seconds without a break",
  high: "he is up in the air; much: metres",
  asked: "he sends a note about the city",
  linked: "he copies a link to a spot",
  jammed: "drivers wait because he stands in the road; much: how many",
  sat: "he sits; much: seconds since the last time it was said",
  searched: "he goes to a place he looked up",
} as const;
export type What = keyof typeof WHAT;
export interface Event { what: What; kind: string; much: number }
const ears = new Set<(e: Event) => void>();
export const happen = (what: What, kind = "", much = 1): void => ears.forEach((f) => { f({ what, kind, much }); });
export const onHappen = (f: (e: Event) => void) => { ears.add(f); return () => { ears.delete(f); }; };
