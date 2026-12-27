/** Everything that can happen to him. A game or a part of the city says so with `happen`; whoever wants to know listens with `onHappen`. A child is never the kind of a hit, a head or a cure. */
export const WHAT = {
  felt: {
    says: "his controller had a reason to shake; much: how hard, 0 to 1",
    kinds: ["wall", "post", "tree", "car", "landing", "jump", "tip", "shot", "hit", "bite", "wind"],
  },
  bumped: {
    says: "he drives into something on wheels; much: metres a second",
    kinds: ["car", "bike", "cart", "bus", "parked car", "parked cart", "parked bike", "articulated bus"],
  },
  broke: {
    says: "he breaks something that goes on standing; much: the kilojoules of the shot or the blow",
    kinds: ["window", "glass"],
  },
  felled: {
    says: "he knocks over something of the city; much: the kilojoules it held",
    kinds: ["sign", "lamp", "signal", "fence", "thing", "mailbox"],
  },
  honked: {
    says: "he gives the signal of his ride; much: how many metres it carries",
    kinds: null,
  },
  jumped: { says: "he hops or jumps", kinds: [] },
  fell: { says: "he falls into or down something; much: metres", kinds: [] },
  landed: {
    says: "he comes down under his parachute; much: metres he fell",
    kinds: ["tower", "roof", "canal ice", "hill lawn", "ground"],
  },
  hurt: {
    says: "he hits something too hard, or it hits him; much: metres a second",
    kinds: ["landing", "crash", "spill", "shot", "struck"],
  },
  burst: {
    says: "a plane that he had blows up; much: metres a second",
    kinds: ["wall", "ground", "water"],
  },
  blown: { says: "his plane blew up with him in it; no feat, no skill and no joke may listen to this", kinds: [] },
  ate: {
    says: "he eats or drinks something from a menu, or somebody looks after him; much: the health it gives, out of a hundred",
    kinds: null,
  },
  trained: { says: "he pays for a lesson, or for something that makes one; much: its points", kinds: null },
  singed: {
    says: "he stands in the flames of a wreck; much: what it takes of his health, out of a hundred; no joke listens to this",
    kinds: [],
  },
  hit: { says: "his shot hits", kinds: ["officer", "person", "horse", "thing"] },
  swung: { says: "he hits somebody with what he swings", kinds: null },
  ran: { says: "he runs somebody over; much: metres a second", kinds: ["person", "officer"] },
  fired: { says: "he shoots in the city", kinds: ["street", "memorial"] },
  down: { says: "he has no hearts left", kinds: [] },
  flashed: { says: "a camera caught him at a red light; much: dollars", kinds: [] },
  ticketed: {
    says: "he stopped for a patrol car and got a ticket; much: dollars",
    kinds: ["speed", "wrong", "stop", "track", "walk"],
  },
  fined: { says: "he is arrested and gets a bill; much: dollars", kinds: [] },
  head: { says: "his shot hits a head", kinds: [] },
  cured: { says: "somebody bitten is well again because of him", kinds: ["adult", "dog"] },
  over: {
    says: "a round ends; much: seconds it lasted",
    kinds: ["zombies won", "zombies lost", "paintball won", "dogfight won", "goose won"],
  },
  took: { says: "he takes a ride that is not his", kinds: null },
  wanted: { says: "the Mounties want him more; much: the leaves he has now", kinds: [] },
  lost: { says: "the Mounties lose him; much: the most leaves he had", kinds: [] },
  caught: { says: "the Mounties catch him; much: the leaves he had", kinds: [] },
  pelted: { says: "a child hits him", kinds: [] },
  point: { says: "a point ends", kinds: ["tennis won", "tennis lost", "pickleball won", "pickleball lost"] },
  mounted: { says: "he gets on", kinds: null },
  drifted: { says: "he finishes a slide; much: metres slid", kinds: null },
  rode: { says: "he has gone some way; much: metres", kinds: null },
  place: { says: "he is at a place", kinds: null },
  room: { says: "he comes into a room of a hall", kinds: null },
  season: { says: "he is out in a season", kinds: ["spring", "summer", "autumn", "winter"] },
  snow: { says: "it snows on him; much: seconds without a break", kinds: [] },
  sky: { says: "he looks at the sky; much: seconds without a break", kinds: [] },
  still: { says: "he does not move; much: seconds without a break", kinds: [] },
  high: { says: "he is up in the air; much: metres", kinds: ["tower"] },
  attended: { says: "he is at something that is on just now", kinds: null },
  dressed: { says: "the day has dressed him up", kinds: ["captain"] },
  asked: { says: "he sends a note about the city", kinds: [] },
  linked: { says: "he copies a link to a spot", kinds: [] },
  dropped: { says: "he lets the load of his truck go; much: how many pieces", kinds: ["logs"] },
  settled: { says: "such a load has come to lie, and it hurt nobody; much: how many pieces", kinds: ["logs"] },
  jammed: { says: "drivers wait because he stands in the road; much: how many", kinds: [] },
  sat: { says: "he sits; much: seconds since the last time it was said", kinds: [] },
  searched: { says: "he goes to a place he looked up", kinds: [] },
  power: { says: "a toddler does what only it can; much: what fell", kinds: ["wall", "sneeze", "lift"] },
  trick: { says: "he does a trick on his ride; much: the points it brought", kinds: null },
  gestured: { says: "a move of his is seen or done", kinds: ["officer", "cartwheel", "cartwheel hill"] },
  close: { says: "it nearly got him; much: metres a second", kinds: ["traffic", "pass", "shot", "health"] },
  chased: { says: "an animal goes for him and stays at his heels", kinds: ["goose"] },
  pecked: {
    says: "a goose has reached him; much: what it takes of his health, out of a hundred",
    kinds: ["peck", "three in a row", "off the ride"],
  },
} as const;
export type What = keyof typeof WHAT;
type KindOf<W extends What> = (typeof WHAT)[W]["kinds"] extends readonly (infer K extends string)[] ? K : string;
export interface Event {
  what: What;
  kind: string;
  much: number;
}
const ears = new Set<(e: Event) => void>();
export const happen = <W extends What>(what: W, kind?: KindOf<W>, much = 1): void =>
  ears.forEach((f) => {
    f({ what, kind: kind ?? "", much });
  });
export const onHappen = (f: (e: Event) => void) => {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
};
