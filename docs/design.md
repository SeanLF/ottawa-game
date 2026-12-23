# Ottawa 3000: the design

A toy: a city to look at, walk in and later play in. No one's problem is solved by it. It has to be fun, and it has to be honest about what is real and what is invented.

Each layer below is decided by the layers above it. Change a layer, then regenerate everything under it.

1. Land and water
2. Mini cities
3. Lines between them
4. Streets
5. Blocks and lots
6. People and shared places
7. Night
8. Grit

## 1. Land and water

- Real water, wetlands, woods and parks shape the edge. The city stops at the Greenbelt and at Gatineau Park.
- Wetlands keep their real kind: bog, fen, marsh, swamp. Nothing is built in them. Paths there are boardwalks.
- Wild corridors run from the countryside to the rivers. They stay unlit.
- One ground level for the whole city, with a river valley cut into it. Zero is the level of the Rideau Canal. The Ottawa River below the Chaudière Falls lies 24 m lower, which is what the eight locks climb. Above the falls it lies 8 m lower. The Rideau River lies 8 m lower and drops over Rideau Falls. So Parliament stands on a cliff and both falls are real. The Québec bank is lower in reality; here it is a long green slope.
- Banks have a kind: cliff (Parliament to Rockcliffe), quay with steps, beach, meadow slope, river forest where the river floods.
- Airport: no homes within 1,200 m of a runway side, or 4,000 m off a runway end that is in use. Flights use the farm side. That land is woods, marsh and fields. A surface railway and a cycle route cross it to the terminal, and both can be seen.

## 2. Mini cities

The city is a graph. The nodes are 15 towns with different jobs, each about 3 to 4 km across. People live in one and visit the others. Between two towns there is always a green seam, 120 to 300 m wide: a stream valley, a wood, allotments, a farm. From the air you can count the towns.

| Centre | Known for | Built like |
|---|---|---|
| Union and Parliament | government, theatre, museums, both banks of the river | stone, low, views kept |
| LeBreton | teenagers, sport, concerts | brick works, rail arches |
| Westboro | river beach, small shops, families | village high street |
| Carleton | students, books, cheap food | concrete campus, shophouses |
| Elmvale | hospitals, older people, gardens | brick courts, no steps |
| St-Laurent | offices, department stores, trains | tall, glass and brick |
| Vanier | French theatre, food, murals | brick walk-ups, tin sheds |
| Wateridge | young families, timber building | wood, five storeys |
| Gatineau | markets, arcades | painted houses, covered streets |
| Mont-Bleu | skiing, climbing, UQO | steep roofs, stone |
| Le Plateau | garden courts, daycares | low courts, allotments |
| Britannia | beach, boats | clapboard, boat sheds |
| Baseline | trades college, makers, repair | workshops, saw-tooth roofs |
| South Keys | world food, night market, airport | shophouses, signs |
| Blair | laboratories, games | concrete, neon |

Tiers: 1 the core. 2 the other fourteen, tall at the station and down to three storeys within 700 m. 3 a village centre where two metro lines cross. 4 a local station with a square, a late shop and a covered street.

Hard shell, soft yolk: six to eight storeys with shops on main and tram streets, two to four storeys on lanes inside. Views of Parliament and the hills stay open.

## 3. Lines

- **Loop:** joins the eight centres four to seven kilometres out, like the Yamanote.
- **Three express lines:** each runs through the core from edge to edge. Trains to other cities use the same tracks, so the city has six rail exits.
- **Local metro:** a grid of straight lines, so any trip needs one change at most.
- **Trams:** on main streets, inside and between neighbouring centres.
- **Bicycles:** docks at every station and about every 300 m, cargo bikes at every second dock.
- **Money:** what households spend on private cars today, times the homes in this city, pays for building and running it. The research note has the sums.

The layout is chosen by measurement: same track length, same riders, three layouts (hub and spokes, grid, loop with express and grid). Lowest mean door-to-door time wins. If two are within 3%, the one with fewer changes wins.

## 4. Streets

- Streets older than the car stay: the old quarters and the concession roads.
- Streets drawn for cars after 1945 go. New ones radiate from each station square and split into smaller and smaller blocks, 35 to 90 m across.
- No dead ends.

A street kind is a row in `site/plan/streets.json`: a list of strips from one house front to the other.

| Kind | Width | For |
|---|---|---|
| lane | 5 to 7 m | doors, plants, play; walking pace |
| street | 11 to 13 m | walking, slow bikes, deliveries |
| shops | 13 to 15 m | walking only, terraces |
| bikes | 18 m | the main bicycle routes, trees on both sides |
| tram | 23 m | tram at walking-street speed, 20 km/h, cross anywhere |
| avenue | 32 m | tram at 50 km/h on grass between hedges, bikes outside the hedges |
| quay | 14 m | along water |
| rail | 30 m | express trains on the surface, behind hedges |

Children come first. A tram that hits a person at 30 km/h kills about four in ten; a car, one in twenty. Rails were part of a third of Toronto's bicycle crashes, and of none where trams had their own way. So:

- Main bicycle routes and trams use different streets, one street apart.
- Where they must share an avenue, a planted hedge at least 2.5 m wide stands between them.
- A tram goes 20 km/h or less wherever people can step in front of it.
- Bicycles cross rails at right angles, at marked places.
- Tram streets run around neighbourhoods, never through them. Schools, playgrounds and rinks are inside. A child reaches them without crossing a rail.

## 5. Blocks and lots

- Lots are 5 to 18 m wide.
- Nothing is copy-pasted. Tokyo feels varied because plots are small, each owner builds their own, and houses are replaced often. So here: one lot, one building, one builder. No two neighbours share material, colour, height and roof. A type is a kit of parts, never a finished model. The same goes for stations, squares, benches and shop fronts.
- A lot has a fabric (what it is made of and how it was built) and a ground-floor use. Fabrics are rows in `site/plan/fabrics.json`, read by the generator and the renderer.
- Homes, not shops, fill most ground floors away from main streets.
- New buildings come from two traditions in partnership: Ottawa Valley and Québec building (limestone base, brick, log, tin, copper, bellcast eaves) and Algonquin Anishinaabe making (bent ribs under a thin skin that can be repaired piece by piece). Sketches are in `docs/concepts/`. Panels where an Algonquin artist would decide stay blank.
- Heritage buildings and campuses keep their real footprints. Nothing is built on them.

## 6. People and shared places

- A commons about 150 m from every door: garden, workshop, laundry with a tea room, oven, long table. In winter a rink.
- Baths, library, hall, cinema or rink at every station.
- Doors, stoops and benches face the street.

## 7. Night

- Path light about 8 lux, warm (2,700 K), shielded, never more than twice as bright next door.
- What makes a street feel safe is people and lit windows: an open late shop every 100 m on main streets, night trams, two ways out of every lane.
- Rivers, corridors and wetlands stay dark. Riverside paths use low amber or red lamps.
- After 22:30 street light drops by 40%. Signs go off at 01:00.

## 8. Grit

- Buildings differ in age and wear. One wall in five is patched.
- Muted real materials. Bright colour belongs to signs, doors, awnings and murals.
- Things people leave out: bicycles, crates, laundry, planters, shovels, hockey nets, posters.
- Works yards, scaffolds and rail arches are part of the city.

## 9. Human scale

- A new front, door or shop every 5 to 6 m along a street. No wall longer than 15 m without one.
- Most streets are 3 to 6 storeys. Towers stand only at centres, set back from the street.
- A square is under 70 m across, so you can recognise a face on the other side. Its edge has seats, shade and a wall behind your back.
- Detail is made for walking speed: thresholds, handles, names, plants, light at hand height.
- Streets are about as wide as their buildings are high, or narrower.

## 10. Sense of place

Ottawa and Gatineau, not anywhere. When a choice is free, take the local one.

- Cliff, river and locks: Parliament on its rock, the canal stepping down beside it, the Chaudière Falls running, with their Algonquin names.
- The Gatineau Hills close the view north. Roofs stay low enough to see them from the squares.
- Red brick with wooden porches, grey limestone, sandstone, copper gone green, tin roofs.
- French and English on every sign. French first in Gatineau.
- Winter is a season to live in: the canal is a street, every neighbourhood has a rink, snow is piled and shovelled, huts have stoves.
- Tulips in May, canoes in July, maples in October.
- The Experimental Farm is still a farm, with cows, in the middle of town.
- Shawarma counters, chip wagons, BeaverTails, sugar shacks in March.
- Geese, beavers, herons, turtles.

# How it is built

## Modules

| Layer | Holds | May import |
|---|---|---|
| `site/js/core` | pure rules and decoding, no drawing, no page | core |
| `site/js/render` | three.js and TSL | core, vendor |
| `site/js/app` | page, input, modes, wiring | all |
| `site/js/vendor` | other people's code, unchanged except imports | vendor, `render/uniforms.js` |

Only `app/main.js` starts anything. A layer that draws is `make…(…)` and returns a group, with an update function when it moves.

## Files the page loads

| File | Holds |
|---|---|
| `data/city.json` | lots, blocks, trees, packed |
| `data/ground.json` | shapes, lines, stations, places |
| `data/hills.json` | terrain and lakes of the park |
| `data/landmarks.json` | heritage and campus buildings |
| `plan/fabrics.json` | fabrics |
| `plan/streets.json` | street kinds and their strips |
| `models/people.bin` | twenty people: meshes at three levels, skeletons, clips |
| `models/people.webp`, `models/people-mask.webp` | their skins, and which part takes which dye |
| `models/clothes.bin` | what they wear over their own clothes: coats, boots, hats, bags, cut once for women and once for men |
| `models/tram.bin` | the tram, a GLB (the host gives visitors no `.glb`): three kinds of section, near, far, glass and shadow; a door leaf; the folds between sections |
| `models/vehicles.json` | where its seats, straps, doors, bays and drivers are |

### Lots, 14 bytes each, sorted by 1 km cell

| Field | Type | Meaning |
|---|---|---|
| x, z | u16 | centre, half metres from `o` |
| l, d | u8 | frontage and depth, quarter metres |
| a | u16 | bearing of the frontage, 65,536 to a turn |
| floors | u8 | storeys |
| fabric | u8 | row in the fabric table |
| ground | u8 | low 4 bits use, high 4 bits which sides are street fronts |
| seed | u8 | the lot's own random number |
| block | u16 | its block, 65,535 for none |

The street is on the local −z side, the court on +z.

Ground use: 0 home, 1 shop, 2 food and drink, 3 open late, 4 workshop, 5 shared (laundry, clinic, tool library), 6 lobby, 7 school or daycare, 8 station entrance, 9 blank.

Front flags: 16 left side (−x), 32 right side (+x), 64 back. The front itself is always a street front.

### Streets, 14 bytes each, sorted by the 1 km cell of their middle, 400 m at most

| Field | Type | Meaning |
|---|---|---|
| x0, z0, x1, z1 | u16 | centre line, half metres from `o` |
| kind | u8 | row in `plan/streets.json` |
| width | u8 | front to front, quarter metres |
| cut0, cut1 | u8 | how much to shorten each end for the crossing, quarter metres |
| name | u16 | index in `names` |

### People

`mise run models` writes `site/models/people.bin`: a u32 length, that many bytes of JSON, then the arrays the JSON points to as `[byte, length]`.

| Part | Form |
|---|---|
| vertex, 16 bytes | place 3 × u16 inside the shared box, normal 2 × u8 (octahedral), uv 2 × u16, bones 3 × 5 bits, weights 2 × 8 bits |
| levels | about 3,650, 700 and 200 triangles: under 30 m, to 120 m, and the one that only throws the shadow |
| clip | rows of 22 bone rotations (i16 quaternions, person space), the hips for each person, `stride` in metres for a walk |
| skin | cloth and hair are stored as grey around `dye`; the mask says top (r), bottom (g), hair (b) |

`core/people.js` turns this into two tables the vertex shader reads, so one draw call shows any mix of people. `core/actor.js` holds one person: where they are, which clip, how far through it. It never decides where anybody goes. `render/people.js` only draws actors; `render/folk.js` walks the crowd.

`clothes.bin` has the same form; its vertices hold u and v in metres (12 bits each), the kind of cloth and the shade (4 bits each) instead of a uv. `core/wardrobe.js` picks four outfits for every person, one a season: a garment for each slot (`wears`), the inks, and small differences such as stripes or fur (`cut`). `render/people.js` draws all clothes in one more call a level, on the same instance data, and takes the body in where cloth covers it. `render/cloth.js` paints the cloth: seams, buttons, knit, folds. Everybody changes by themselves after `world.setSeason(name)`. A new garment is one function in `tools/models/clothes.py`, its name in `SLOTS`, and its odds.

Feet do not slide because a walk advances by metres walked over `stride`, never by time.

A fall has no clip. `folk.body(actor)` gives the 17 points `Ragdoll.start` wants, in world metres; `folk.limp(actor, dt, ragdoll.x)` shows them. Eight people can be down at once.

### Trams

`tools/models/tram.py` builds `site/models/tram.bin` and `vehicles.json`. No textures: a vertex holds its colour (as the square root, so dark tones survive 8 bits) and `_bake`: what it is made of, how much sky and how much lamp light reaches it.

Space inside a section: metres, x to the left, y up from the rail top, z ahead. Seats are `[x, seat top, z, degrees]`, straps and bays `[x, floor, z, degrees]`. Section order along the line is cab, mid, bogie, mid, cab.

| File | Decides |
|---|---|
| `core/bends.js` | street corners become curves a tram can take; every user of `G.trams` sees the same curve |
| `core/tramway.js` | where a tram is on its line, how it changes track at the end, how the five sections bend; `placeIn` turns a place inside into a place in the city |
| `core/riders.js` | who sits, stands or drives, from the tram's seed; which places are free |
| `render/trams.js`, `render/passengers.js` | drawing only |
| `app/play/trams.js` | timetable, doors, getting on, sitting down, getting off |

A body with a `cabin` gets the inside camera: it rides with the section without lag and never leaves the section's `room`.

### Water and banks

`water`: `{ level, rings }`, metres above zero, so mostly negative. `banks`: `{ kind, points, faces }` with points as x, y, z. Land outside the banks is at zero.

### Landmarks

`{ name, kind, style, year?, floors?, height, roof, rings, x, z }`. `rings` are metres, outer ring first. `kind` is one of parliament, government, church, museum, theatre, university, college, school, hotel, market, station, industrial, house, military. `style` names a look in `render/landmarks.js`.

## Budgets

- 60 frames a second on Sean's Mac at the opening view, 30 on a recent phone.
- 35 million triangles and 800 draw calls in any view.
- 25 MB to load.
