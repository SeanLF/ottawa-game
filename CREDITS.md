# Credits

The code of this repository is under the GNU Affero General Public License, version 3 or later, see [LICENSE](LICENSE). What it holds from others is listed here and keeps its own terms. The models, sounds, music and pictures in `public` are credited in [public/credits.txt](public/credits.txt); some of the songs and sounds may not be used for money.

## Data tables

The tables that say where something stands in Ottawa come from OpenStreetMap. They are under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/): name the source, and share changed tables under the same licence. © OpenStreetMap contributors, https://www.openstreetmap.org/copyright

These are above all:

| Table                                                                                                                                                                                               | Also from                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `src/place/buildings/embassies/embassies.json`                                                                                                                                                      |                                                                                    |
| `src/place/sport/courts/places.json`                                                                                                                                                                | City of Ottawa open data: tennis and pickleball courts                             |
| `src/place/sport/pitches/places.json`                                                                                                                                                               | City of Ottawa open data: sports fields, ball diamonds, basketball courts          |
| `src/place/sport/rinks/places.json`, `src/place/sport/rinks/pool-layouts.json`                                                                                                                      | City of Ottawa open data: outdoor rinks                                            |
| `src/place/nature/water/skateway-1.json`, `src/place/ground/stone-paving/paving-patterns.json`, `src/place/ground/house-steps/steps.json`                                                           |                                                                                    |
| `src/place/street/props`, `src/life/events`, `src/place/street/street-art`                                                                                                                          | places chosen by hand on the map                                                   |
| `src/place/buildings/cyberpunk/bake-towers.json`, `src/place/buildings/cyberpunk/bake-busy-streets.json`, `src/life/aircraft/bridges.json`                                                          |                                                                                    |
| `src/place/buildings/old-town/bake-old-map.json`, `src/place/buildings/old-town/canal-banks.json`, `src/place/buildings/old-town/crop-fields.json`                                                  |                                                                                    |
| `src/place/buildings/old-town/lumber-piles.json`, `src/place/buildings/old-town/bake-river-logs.json`, `src/place/buildings/old-town/town-limits.json`, `src/place/buildings/old-town/harbour.json` | Ottawa, Wagner & Debes, in Baedeker's Canada, 1894 (public domain)                 |
| `src/place/buildings/houses/rows.json`                                                                                                                                                              | read off photos on Wikimedia Commons; each row names its photo, author and licence |
| `src/place/buildings/interiors/halls`                                                                                                                                                               | drawn after photos; each file names them                                           |

Heights in these tables come from the High Resolution Digital Elevation Model, Natural Resources Canada, under the [Open Government Licence, Canada](https://open.canada.ca/en/open-government-licence-canada).

| Table                                                                                                                | Source                                                                                                                                            | Licence             |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `src/place/buildings/old-town/bake-historic-rail.json`, `src/place/buildings/old-town/bake-surviving-buildings.json` | OpenHistoricalMap contributors, Wikidata                                                                                                          | CC0                 |
| `src/place/buildings/building-models/years.json`                                                                     | Wikidata                                                                                                                                          | CC0                 |
| `src/base/sound/radio.json`, `src/base/sound/bank.json`                                                              | names of works by others, see `public/credits.txt`                                                                                                | each its own        |
| `src/place/nature/sky/stars.json`                                                                                    | Hipparcos stars through [d3-celestial](https://github.com/ofrohn/d3-celestial), Copyright (c) 2015, Olaf Frohn, see `LICENSES/d3-celestial.txt`   | BSD-3-Clause        |
| `src/interface/hud/words.txt`                                                                                        | SUBTLEXus word counts, Brysbaert and New, Ghent University, through [subtlex-word-frequencies](https://github.com/words/subtlex-word-frequencies) | ISC for the package |

The other tables hold our own numbers and texts and are under the licence of this repository.

## Textures

`public/paving` holds Poly Haven textures under CC0, https://polyhaven.com: concrete_floor_worn_001, tiger_rock, concrete_wall_004, brown_planks_05, weathered_planks, metal_plate, painted_metal_shutter, corrugated_iron_02, cotton_jersey, knitted_fleece, denim_fabric_03, brown_leather and ribbed_corduroy; `src/place/rendering/scans/tar-*` is asphalt_pit_lane from the same place. Changed: colour pictures neutral grey and divided by their mean, normal maps as delivered, size 512 or 1024 px, webp.

## Symbols of Apple

The pictures in `src/interface/hud/symbols` are SF Symbols, Copyright (c) Apple Inc., https://developer.apple.com/sf-symbols/. They are not under the licence of this repository, and Apple's own terms say where they may be used. If you build something else from this code, replace them.

## Code and drawings of others

The text of [LICENSES/MIT.txt](LICENSES/MIT.txt) goes with these, with their own copyright lines:

- Icons in `src/interface/hud/icons.json` name their source set and glyph. Selected, combined where needed, and scaled to a common optical size:
  - Framework7 Icons 5.0.5 (MIT), https://framework7.io/icons/. Copyright (c) 2016 Vladimir Kharlampidi
  - Fluent System Icons (MIT), https://github.com/microsoft/fluentui-system-icons. Copyright (c) 2020 Microsoft Corporation
  - Tabler Icons (MIT), https://github.com/tabler/tabler-icons. Copyright (c) 2020-2026 Paweł Kuna
  - Simple Icons 11.0.0 (CC0), https://simpleicons.org: the logos of PlayStation, Xbox and Nintendo Switch, which belong to their owners
- Flags in `src/place/buildings/embassies/flags`: country-flags (public domain), https://github.com/hampusborgos/country-flags
- Parts in `src/interface/hud/ui`: shadcn/ui, https://github.com/shadcn-ui/ui. Copyright (c) 2023 shadcn
- Near traffic cars in `vendor/slop-newyork`: [mrdoob/slop-newyork](https://github.com/mrdoob/slop-newyork), MIT, see [its licence](vendor/slop-newyork/LICENSE).
