# Brief: street fixtures

## The question

What do the small things in the street look like in this Ottawa? The benches, racks, lamps, stalls and stoves that a person touches. Same two traditions as `brief.md`: settler building of the Ottawa Valley and Québec, and Algonquin Anishinaabe making (bent ribs, thin skins, lashed and pinned joints, things you can repair). Read `brief.md` for the limits; they all apply here. The five buildings in `codex/` are the family these must belong to.

## One family, no copies

Every object comes in five varieties. They share materials and joints, not shape. A neighbourhood picks its own. Things look used: worn edges, a repair in newer wood, snow, a sticker, a forgotten mitten.

Materials: oiled spruce and cedar, weathered to grey; limestone; black iron; galvanized steel with visible bolts; copper gone brown or green; canvas. Colour comes from paint on small parts.

## Eight sheets, five varieties each

1. `benches`: plank on limestone; bent-rib bench with a back; long table with benches; ring around a tree; a warm bench by a station (heated slab) or a leaning rail for a tram stop
2. `bikes`: iron hoop; timber beam with slots; a dock for five shared bicycles; a small roof on bent ribs over racks; a bay for cargo bicycles with a pump and tools
3. `lamps`: wall bracket; timber post with a hanging shade; old iron post; a lamp on a wire across a lane; low amber path light for river banks. All shielded: light goes down, never up or sideways. 2,700 K. Three to four metres high, the path light under one metre
4. `edges`: bollard; planter; tree guard; bin for three kinds of waste; box of grit with a scoop and a snow shovel
5. `water-and-play`: drinking fountain with a low bowl; hand pump and rill for children; log climbing frame; swing; hockey net and stick rack
6. `stalls`: market stall; newspaper and coffee kiosk; chip wagon as a cargo tricycle; flower barrow; skate-hire hut with a stove
7. `stops`: tram shelter; metro entrance rail and lift; signpost with blank plates; poster column; help point with clock
8. `shared`: neighbourhood oven; laundry line with posts; small free library; chess table; notice board with a blank panel beside it

## What to deliver

For each sheet, one picture made with your image generation tool, landscape, about 1536 by 1024: the five varieties side by side on plain light paving, at the same scale, with one standing person for height, soft daylight, no text. Same painterly style as `codex/8-street.jpg`. Look at each picture after you make it; three tries at most.

Save the original in `build/concepts/fixtures/<sheet>.png` and a JPEG, 1600 px wide, quality 85, in `docs/concepts/fixtures/<sheet>.jpg`.

Then `docs/concepts/fixtures/fixtures.json`: forty objects with `id, sheet, name, size_m [width, depth, height], parts [{shape, size_m, at_m, material, hex, note}], light {height_m, colour_k, shielded} if any, winter, wear, varies (which three or more things change between copies: length, wood colour, paint, repair, tilt), where (which street strip or place it stands on, how many per 100 m)`. Parts are simple solids (box, cylinder, bent rib with radius, plate, sheet) with real sizes, so that someone can model it from the numbers without the picture: at most 25 parts and about 600 triangles each.

And `docs/concepts/fixtures/notes.md`, at most 200 words: what holds the family together, what is weak, what you made up.

Plain short English. No em dashes.
