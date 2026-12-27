/** Everything that can happen to him. A game or a part of the city says so with `happen`; whoever wants to know listens with `onHappen`. A child is never the kind of a hit, a head or a cure. */
export const WHAT = {
  felt: "his controller had a reason to shake; kind: wall, post, tree, car, landing, jump, tip, shot, hit (by a bullet or paint), bite (by a zombie); much: how hard, 0 to 1",
  bumped:
    "he drives into something on wheels; kind: car, bike, cart, bus, parked car, parked cart; much: metres a second",
  broke: "he breaks something that goes on standing; kind: window, glass; much: the kilojoules of the shot or the blow",
  felled:
    "he knocks over something of the city; kind: sign, lamp, signal, fence, thing, mailbox; much: the kilojoules it held",
  honked: "he gives the signal of his ride; kind: the ride; much: how many metres it carries",
  jumped: "he hops or jumps",
  fell: "he falls into or down something; kind: canal, river, stairs, roof; much: metres",
  landed: "he comes down under his parachute; kind: tower, roof, canal ice, hill lawn, ground; much: metres he fell",
  hurt: "he hits something too hard, or it hits him; kind: landing, crash, spill, shot, struck; much: metres a second",
  burst: "a plane that he had blows up; kind: wall, ground, water; much: metres a second",
  blown: "his plane blew up with him in it; no feat, no skill and no joke may listen to this",
  ate: "he eats or drinks something from a menu, or somebody looks after him; kind: the dish or the ware; much: the health it gives, out of a hundred",
  trained: "he pays for a lesson, or for something that makes one; kind: the skill; much: its points",
  singed:
    "he stands in the flames of a wreck; much: what it takes of his health, out of a hundred; no joke listens to this",
  hit: "his shot hits; kind: zombie, officer, person, horse, thing",
  swung: "he hits somebody with what he swings; kind: what he swings, officer, horse",
  ran: "he runs somebody over; kind: person, officer; much: metres a second",
  fired: "he shoots in the city; kind: street, memorial",
  down: "he has no hearts left",
  flashed: "a camera caught him at a red light; much: dollars",
  ticketed: "he stopped for a patrol car and got a ticket; kind: speed, wrong, stop, track, walk; much: dollars",
  fined: "he is arrested and gets a bill; much: dollars",
  head: "his shot hits a head; kind: zombie, officer, person",
  cured: "somebody bitten is well again because of him; kind: adult, dog",
  over: "a round ends; kind: zombies won, zombies lost, paintball won, dogfight won; much: seconds it lasted",
  took: "he takes a ride that is not his; kind: its model",
  wanted: "the Mounties want him more; much: the leaves he has now",
  lost: "the Mounties lose him; much: the most leaves he had",
  caught: "the Mounties catch him; much: the leaves he had",
  pelted: "a child hits him; kind: snowball, water",
  point: "a point ends; kind: tennis won, tennis lost, pickleball won, pickleball lost",
  mounted: "he gets on; kind: the ride",
  drifted: "he finishes a slide; kind: the ride; much: metres slid",
  rode: "he has gone some way; kind: the ride, walk on foot, air above the ground; much: metres",
  place: "he is at a place; kind: a name in places.json",
  room: "he comes into a room of a hall; kind: the room and the house, as the map names them",
  season: "he is out in a season; kind: spring, summer, autumn, winter",
  snow: "it snows on him; much: seconds without a break",
  sky: "he looks at the sky; much: seconds without a break",
  still: "he does not move; much: seconds without a break",
  high: "he is up in the air; kind: tower when an elevator brings him up to a deck; much: metres",
  attended: "he is at something that is on just now; kind: its id in events.json or shows.json",
  dressed: "the day has dressed him up; kind: captain when he flies on 1 July",
  asked: "he sends a note about the city",
  linked: "he copies a link to a spot",
  dropped: "he lets the load of his truck go; kind: logs; much: how many pieces",
  settled: "such a load has come to lie, and it hurt nobody; kind: the same; much: how many pieces",
  jammed: "drivers wait because he stands in the road; much: how many",
  sat: "he sits; much: seconds since the last time it was said",
  searched: "he goes to a place he looked up",
  power:
    "a toddler does what only it can; kind: wall when it comes out behind a house, giggle when it lifts off, sneeze, lift when it has a car over its head; much: what fell",
  trick: "he does a trick on his ride; kind: its id in tricks.json, or missed; much: the points it brought",
  gestured:
    "a move of his is seen or done; kind: officer when a Mountie saw the finger, cartwheel, cartwheel hill on Parliament Hill",
  close:
    "it nearly got him; kind: traffic past him on foot, pass when both drive, shot that misses, health when the Mounties lose him with next to none left; much: metres a second",
  chased: "an animal goes for him and stays at his heels; kind: goose",
  pecked:
    "a goose has reached him; kind: peck, three in a row, off the ride when it brings him down from what he rides; much: what it takes of his health, out of a hundred",
} as const;
export type What = keyof typeof WHAT;
export interface Event {
  what: What;
  kind: string;
  much: number;
}
const ears = new Set<(e: Event) => void>();
export const happen = (what: What, kind = "", much = 1): void =>
  ears.forEach((f) => {
    f({ what, kind, much });
  });
export const onHappen = (f: (e: Event) => void) => {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
};
