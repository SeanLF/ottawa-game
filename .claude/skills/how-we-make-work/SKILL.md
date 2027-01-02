---

name: how-we-make-work
description: Use with delegating-runs before you write a run brief, pick the next item, open or close a GitHub issue on SeanLF/ottawa-game, or release the Ottawa game. What to work on first, where things are, and how Sean judges.
---

# Ottawa

Load `delegating-runs` first; this adds only what is true here.

## What comes first

Work that makes the code easier to change comes first, because its gain returns with every later job. Ask of every item:

- **Cheaper:** does the next city, item or vehicle become a row instead of code?
- **Safer:** does a check now refuse a mistake we made?
- **Faster:** do the game or our own loop (build, test, ship) get quicker?
- **Wider:** which three places gain?

The card answers in one line, with the number before and after. No answer means a one-off: a line on the board. Alternate foundations with something Sean can see.

Fix the lowest layer that can carry it: rules and data, then surfaces and light, parts, objects, places. The same fault in a second place means a rule is missing below.

## Where things are

- **Board:** one open issue per area, #229 to #241. #253 look and speed, #252 cities, #240 code, #242 ideas (one line each). The body is the state, comments are the diary. Write decisions and measurements there before the next step. It is public.
- **Repository:** the game in `src/` (five layers: base, place, life, play, interface), the city builder in `builder/`. City data, lanes and source models are in `~/Developer/ottawa-workshop`.
- **Shipping:** `tools/ship/`, run from the main checkout; its settings are in the workshop's `ship.env`.
- **Commands:** `mise tasks`.

## Before building

Look for it in the issues, in `src/`, in the three.js `webgpu_*` examples and addons, then in free libraries and models. Name the hit on the card. The old way goes in the same change.

## Lenses

Every card names the one lens it improves; the whole code is held to them.

- **Kind:** data is a json row, a rule is a pure function, a decision returns what to do, state has one owner, effects sit at the rim.
- **Contract:** an area gives small typed ports; others import the port, never the maker. Json is read through its schema.
- **Property:** say what holds for every input, order or walk, and test that, not one example.
- **Guardrail:** a mistake we made becomes a check that refuses it. A count that is bad today may only fall.
- **Monitoring:** an error that is caught is also told. A number we steer by comes from the running game.
- **Module:** one area, one layer, one owner; the list of known violations only shrinks.
- **Lifetime:** whatever is made has an owner that lets it go; say when, and what stays behind.
- **Time:** work on other threads or from the network comes late, twice, in another order or never; each of these has an answer.
- **Failure:** say what the player sees when a part fails or the page is closed, and how he gets back to where he was.
- **Trust:** what comes from outside is checked at the door; what goes out to the public is checked before it leaves.
- **Evidence:** first show that the measurement itself is right: it changes nothing, sees a planted fault and repeats.
- **Setup as code:** what ships, serves or checks the game is in git and can be rebuilt from there.

## Judging

- One card is one visible change or one check, about ten minutes. Claude leads: counts, writes cards, checks, ships. Code quality goes to DeepSeek, two runs at a time, each with a check that decides (the same program, the same points, a count that falls).
- Count how common a fault is before a card is written for it.
- An object moved to a shared part is compared on the items page (`?items`), before and after.
- Sean judges looks and play on the private link, in Safari.
- Write the rule that decides before measuring.
- A test goes in the cheapest row that can see the mistake: types and schemas, a pure rule, two real modules, the real graphics card (`*.gpu.ts`), then Sean.

## Learned here

- People notice shapes, light, streets and walls; kinds of trees hardly. Judge light by contrast and colour strength, never by an overexposed photograph.
- Files move and names change with ts-morph, not with a script of our own; Biome's safe fixes do the rest.
- Memory saved on the computer did not show on the phone: say where a number was measured.
- `BatchedMesh` on WebGPU sends one draw per piece; instancing or merging saves draws.
- Most stalls while moving are three.js building shaders. Share materials, build them while loading.

One run at a time in `src/main.ts`, `src/place/ground/city-blocks/`, `src/place/buildings/building-models/`, `src/place/nature/plants/` and `builder/`.
