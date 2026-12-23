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
- Airport: no homes within 1,200 m of a runway side, or 4,000 m off a runway end that is in use. Flights use the farm side. That land is woods, marsh and fields. A surface railway and a cycle route cross it to the terminal, and both can be seen.

## 2. Mini cities

The city is a graph. The nodes are 15 centres with different jobs. People live near one and visit the others.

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
- Widths: main street 18 to 24 m, side street 7 to 9 m, lane 3 to 5 m.
- No dead ends.

## 5. Blocks and lots

- Lots are 5 to 18 m wide. No two neighbours look the same.
- A lot has a fabric (what it is made of and how it was built) and a ground-floor use. Fabrics are rows in `site/plan/fabrics.json`, read by the generator and the renderer.
- Homes, not shops, fill most ground floors away from main streets.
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

### Landmarks

`{ name, kind, style, year?, floors?, height, roof, rings, x, z }`. `rings` are metres, outer ring first. `kind` is one of parliament, government, church, museum, theatre, university, college, school, hotel, market, station, industrial, house, military. `style` names a look in `render/landmarks.js`.

## Budgets

- 60 frames a second on Sean's Mac at the opening view, 30 on a recent phone.
- 15 million triangles and 800 draw calls in any view.
- 25 MB to load.
