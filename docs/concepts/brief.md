# Brief: modern building from two traditions

## The question

What could ordinary modern buildings in Ottawa and Gatineau look like if they had grown from two traditions at once, in partnership: settler building of the Ottawa Valley and Québec, and Algonquin Anishinaabe building and making? The city is a car-free toy city in the year 3000. It must feel lived in, a bit worn and fun, not like a brochure.

"Heavily inspired" means the structure, materials, joints, roof shapes, light and the way a building treats land and winter. It does not mean ornaments glued on a glass box.

## Where to look

Settler: squared-log houses with dovetail corners. Limestone houses by the canal masons. Québec roofs with flared (bellcast) eaves. Tin roofs laid in diagonal plates (à la canadienne). Red brick with wooden porches. Mansards. Narrow gabled matchstick houses in Hull. Bank barns, sugar shacks, sawmills, covered bridges such as Wakefield. Copper château roofs.

Algonquin Anishinaabe: the bark lodge, a frame of bent saplings under overlapping sheets of birch bark. The birch bark canoe: ribs, thin sheathing, gunwales, seams sewn with root and sealed. Snowshoe and basket weaving. The toboggan curve. Making things from what grows here, repairing them, moving with the seasons. Gathering in a circle. Living beside water.

Look at how Indigenous architects in Canada work with this today, for example Douglas Cardinal, Two Row Architect, Smoke Architecture, Brook McIlroy's Indigenous Design Studio. Check who is from which nation. Do not copy a building.

## Limits

- This place is Algonquin. Do not use other nations' forms or signs: no tipis, no totem poles, no feather headdresses, no dreamcatchers.
- No sacred things, no medicine wheels, no wampum or rock art as decoration, no invented Algonquin words or patterns. Where a real building would carry an Algonquin artist's work, leave a plain blank panel and say so.
- No text in the pictures. Signs are blank shapes.
- No cars. No flying things. No giant green domes.

## Eight buildings

1. Row houses on a lane, 2 to 3 storeys, 5 to 6 m wide each
2. A main street building: shop below, flats above, 4 to 6 storeys
3. Flats around a shared court, 6 to 8 storeys
4. A tower at a metro station, 15 to 25 storeys
5. A neighbourhood commons: workshop, laundry, tea room, oven, long table, 1 to 2 storeys
6. A metro entrance with a market hall
7. A river house at the falls: canoe and boat workshop, with a place to watch eels and sturgeon pass upstream
8. A whole main street at eye level, winter dusk, warm low light, people, several of the buildings above side by side with older brick and stone ones

## What to deliver, in your own folder only

For each building:

- One picture, made with your image generation tool. Landscape, about 1536 by 1024. Buildings 1 to 7: three-quarter view from the street at eye height, soft daylight, ground floor clearly visible, a few people for scale, signs of use and weather. Building 8 as described. Picture 4 may step back to show the whole tower.
- Look at each picture after you make it. If it breaks a limit above, or looks like a generic render, make it again. Three tries at most each.
- Save the original PNG in `build/concepts/<you>/` and a JPEG, 1600 px wide, quality 85, in `docs/concepts/<you>/`, both named `1-row-houses`, `2-main-street`, `3-court`, `4-tower`, `5-commons`, `6-station`, `7-river-house`, `8-street`.

Then `docs/concepts/<you>/concepts.json`: a list of eight objects with

`id, name, storeys, storey_m, frontage_m, structure, walls [{material, hex, where}], roof {form, pitch_deg, eave, material, hex}, windows {shape, bay_m, glass_share, trim_hex}, ground_floor, repeats (the pattern that makes it recognisable, with sizes in metres), from_settler (specific), from_algonquin (specific, and how it changes the building), winter, night, wear, as_geometry (how to build it from boxes, extrusions and a shader: near under 400 triangles, far under 20), left_blank (what an Algonquin designer or artist should decide)`

And `docs/concepts/<you>/notes.md`, at most 400 words: the three strongest ideas, what is weak, sources with links for every claim about a tradition, and what you made up.

Plain short English. No em dashes.
