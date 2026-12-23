# Gemini concept notes

## Three strongest ideas

1. **Canoe ribs as structure, not trim.** Curved laminated cedar ribs carry porch eaves (1), upper tower loads (4), market prows (6), and the fish-viewing roof (7). Overlapping wood, brick, and diagonal tin panels stay removable for repair.
2. **Toboggan curve meets bellcast roof.** Quebec flared eaves and the Algonquin toboggan prow merge into upturned snow-shedding canopies that keep steps, bike racks, and metro portals dry.
3. **Weaving as working lattice.** Snowshoe lacing and basket-weave geometry pair with Wakefield Town-lattice trusses to make railings (1, 7), sliding privacy screens (3), and deep market beams (6).

## What is weak

- **Missing pictures:** `2-main-street`, `5-commons`, and `8-street` failed after 6 calls when image generation hit a weekly HTTP 429 quota (`reset after 167h58m32s`). No code substitutes were drawn.
- **Format:** The tool outputs 1248x832 JPEG, not PNG. Files in `build/concepts/gemini/` are PNG conversions; `docs/concepts/gemini/` holds 1600x1066 JPEG quality 85.
- **Drift:** `3-court` reads 5 storeys (target 6 to 8); `4-tower` reads ~14 (target 15 to 25); `6-station` draws an escalator going up inside the portal instead of down.
- **Style:** `1`, `3`, and `6` are photo-realistic; `4` and `7` are ink-and-wash. `3` and `7` show vertical tin seams, not diagonal plates.

## Sources

- Bark lodge (`mikiwam`) and birchbark canoe (`wìgwàs chìman`): [Algonquin Nation](https://www.algonquinnation.ca/)
- Akikodjiwan / Chaudiere Falls, eel, and sturgeon: [Chaudiere Falls](https://en.wikipedia.org/wiki/Chaudi%C3%A8re_Falls), [Tanakiwin](https://www.tanakiwin.com/), [Ottawa Riverkeeper](https://www.ottawariverkeeper.ca/)
- Indigenous architects and nations: Douglas Cardinal, Blackfoot (Siksika) and Metis, not Anishinaabe ([Wikipedia](https://en.wikipedia.org/wiki/Douglas_Cardinal)); Brian Porter, Oneida at Six Nations ([Two Row](https://tworow.com/), [Two Row Wampum](https://en.wikipedia.org/wiki/Two_Row_Wampum)); Eladia Smoke, Anishinaabekwe, Lac Seul ([Smoke Architecture](https://smokearchitecture.com/), [Wikipedia](https://en.wikipedia.org/wiki/Eladia_Smoke)); Ryan Gorrie, Bingwi Neyaashi Anishinaabek, leads Brook McIlroy's Indigenous Design Studio.
- Wakefield bridge (Town lattice, 1915 replica): [Wikipedia](https://en.wikipedia.org/wiki/Wakefield_Bridge)
- Masonry, tin roofs, mill heritage: [Heritage Ottawa](https://www.heritageottawa.org/), [Action patrimoine](https://actionpatrimoine.ca/), [Willson Carbide Mill](https://historicplaces.ca/en/rep-reg/place-lieu.aspx?id=4634), [Historical Society of Ottawa](https://www.historicalsocietyottawa.ca/)

## What I made up

- Year-3000 hybrids (timber rib towers, urban sugar-shack steam monitors, upturned canopy prows).
- Dimensions, bays, hex colours, and triangle budgets in `concepts.json`.
- Stepped stone eel/sturgeon bypass pools (`7-river-house`) and blank recessed artist panels.
