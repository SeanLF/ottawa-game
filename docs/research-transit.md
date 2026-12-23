# Transit sizing

Gathered 2026-12-22. "calc" = my arithmetic on the sourced numbers. PPP = purchasing power parity.

## Household spend, 2023, CAD (latest year in the table)

Source for all: https://www150.statcan.gc.ca/n1/tbl/csv/11100222-eng.zip (table 11-10-0222-01, average per household)

| per household | Canada | Ontario | Quebec |
|---|---|---|---|
| Total transportation | 12,019 | 11,927 | 10,855 |
| **Private** | **10,251** | **10,017** | **9,454** |
| Public | 1,768 | 1,910 | 1,401 |
| Buying vehicles (within private) | 4,101 | 3,928 | 4,358 |
| Operating (within private) | 5,764 | 5,655 | 4,782 |
| of which gas and fuel | 2,558 | 2,180 | 2,382 |
| of which insurance | 1,123 | 1,643 | 863 |
| of which maintenance and repairs | 931 | 1,027 | 703 |
| of which parking | 246 | 265 | 194 |

- The downloaded totals differ from the brief's (Canada 12,090, Ontario 11,936), probably a revision (cause unverified). Source: https://www150.statcan.gc.ca/n1/tbl/csv/11100222-eng.zip
- Recreational vehicles are a separate category, not in "private". Source: same table.

## Households, 2021 census

- Ottawa city: 407,252 private dwellings occupied by usual residents. https://www150.statcan.gc.ca/n1/tbl/csv/98100002-eng.zip
- Gatineau city: 126,476. https://www150.statcan.gc.ca/n1/tbl/csv/98100002-eng.zip
- Ottawa-Gatineau CMA: 604,721. https://www150.statcan.gc.ca/n1/tbl/csv/98100003-eng.zip

## The budget sum (calc)

- Ottawa city: 407,252 x 10,017 = **CAD 4.08 B a year** of private car money. Inputs: both StatCan tables above.
- Plus Gatineau city: 126,476 x 9,454 = 1.20 B; two cities **5.28 B**. Same inputs.
- Fares already paid: 407,252 x 1,910 = 0.78 B more (Ottawa). Same inputs.

Assumptions (mine, not sourced): capital repaid at 4% real over 40 years (factor 0.0505); unit costs from below; rolling stock and land not in build cost.

| per km, CAD | build | build per year | run per year | all-in per year |
|---|---|---|---|---|
| Metro | 200 M | 10.1 M | 9.2 M | 19.3 M |
| Tram | 40 M | 2.0 M | 3.4 M | 5.4 M |

- Ottawa car money alone: **~210 km of metro**, or ~760 km of tram, built and run for ever.
- A mix: 150 km metro + 220 km tram = 4.1 B a year. Build bill 39 B.
- A bigger mix with fares added (4.86 B): 180 km metro + 260 km tram.
- Two cities, car money only: ~270 km of metro.
- Verdict: the owner is right. Madrid's whole metro is 296.6 km (https://en.wikipedia.org/wiki/Madrid_Metro); Ottawa's Stage 1 is 12.5 km.
- Not counted: rolling stock, renewal, road money freed, freight and taxi needs that remain.

## Metro construction cost per km

Source for the rows: Transit Costs Project data, CC BY-NC 4.0, https://ultraviolet.library.nyu.edu/records/9wnjp-kez15
Units: USD 2023, **PPP-adjusted and inflation-adjusted**. Excludes rolling stock. CAD = x 1.14 (Canada PPP 2023, https://api.worldbank.org/v2/country/CAN/indicator/PA.NUS.PPP?date=2023&format=json).

| city, project | USD M/km | CAD M/km (calc) |
|---|---|---|
| Madrid 1995-2003 programmes, 131 km, mostly tunnel (one source note says rolling stock included) | 67 to 91 | 76 to 103 |
| Madrid extensions 2008-2015 | 110 to 124 | 125 to 142 |
| Seoul, median of 15 urban lines | 134 | 153 |
| Istanbul, median of 20 urban lines | 131 | 149 |
| Paris, Grand Paris Express, 200 km, 80% tunnel | 311 | 355 |
| Copenhagen City Circle, 15.5 km, all tunnel | 290 | 330 |
| Tokyo Oedo ring, 27.8 km, 1992-2000 | 416 | 474 |
| Tokyo Fukutoshin, 8.9 km | 335 | 382 |
| Toronto Sheppard 1994-2002 / Vaughan 2009-17 | 275 / 394 | 314 / 449 |
| Toronto Ontario Line, planned, 57% tunnel | 1,474 | 1,680 |

- The dataset covers only part of each city's lines. Same source.
- The 200 M used above assumes Seoul or Istanbul discipline with a margin. At Toronto prices the network shrinks to a fraction.

## Ottawa Confederation Line stage 1

- CAD 2.1 B (nominal), 12.5 km, 13 stations, 2.5 km tunnel. https://www.canada.ca/en/news/archive/2013/10/confederation-line-tunnel-construction-begins.html
- 168 M per km nominal (calc, same source).
- USD 177 M/km, 2023 PPP = CAD 202 M. https://ultraviolet.library.nyu.edu/records/9wnjp-kez15

## Tram construction cost per km (nominal EUR, not PPP-adjusted)

- Besançon, 14.5 km, EUR 254 M, 17.5 M/km, opened 2014. https://www.railwaypro.com/wp/france-besancon-inaugurates-low-cost-tram-line/
- French average then: EUR 25 to 30 M/km. Same source.
- Montpellier line 5, ~16 km, EUR 440 M, 27.5 M/km, opened 2025, includes some trams and street works. https://www.urban-transport-magazine.com/en/montpellier-inaugurates-tramline-5/
- In CAD at 2023 PPP: roughly 30 to 46 M/km (calc; PPP https://api.worldbank.org/v2/country/FRA/indicator/PA.NUS.PPP?date=2023&format=json).

## Running cost per km per year

- Copenhagen metro (driverless, 24 h), 2024: total costs before depreciation DKK 2,083 M. https://metroselskabet.euwest01.umbraco.io//media/wdpdft43/annual-report-2024-final.pdf
- Network 43 km, 44 stations. https://metroselskabet.dk/en/contact-and-press/press/press-releases/metroselskabet-continues-to-grow-and-delivers-profits-above-expectations/
- 2,083 / 43 = DKK 48 M per km = **CAD 9.2 M** at 2024 PPP (calc; https://api.worldbank.org/v2/country/DNK;CAN/indicator/PA.NUS.PPP?date=2024&format=json).
- Dublin Luas trams, 2023: operator revenue EUR 92.38 M, used as a proxy for running cost. https://www.rte.ie/news/business/2025/0716/1523851-luas-operators-losses-narrow-by-61-to-3-53m-in-2023
- Network 42.5 km. https://en.wikipedia.org/wiki/Luas
- 92.38 / 42.5 = EUR 2.2 M per km = **CAD 3.4 M** (calc). Weak proxy: omits owner's costs and renewal.

## Benchmarks: stations and area

Station counts are mine from OpenStreetMap (query https://overpass-api.de/api/interpreter, 2026-12-22): `railway=station|halt|tram_stop` inside the city boundary, same names within 400 m merged. Treat as +/- 10%.

| city | km² | rail stations | with tram stops | per km² | mean spacing (calc) |
|---|---|---|---|---|---|
| Tokyo 23 wards | 627.5 | 502 | 502 | 0.80 | 1.1 km |
| Paris proper | 105.4 | 276 | 312 | 2.96 | 580 m |
| Madrid city | 605.8 | 238 | 238 | 0.39 | 1.6 km |
| Vienna | 414.8 | 155 | 541 | 1.30 | 880 m |
| Zürich | 87.9 | 28 | 210 (183 tram) | 2.39 | 650 m |

Areas: https://en.wikipedia.org/wiki/Special_wards_of_Tokyo · https://en.wikipedia.org/wiki/Paris_M%C3%A9tro · https://en.wikipedia.org/wiki/Madrid_Metro (city area from https://en.wikipedia.org/wiki/Madrid) · https://en.wikipedia.org/wiki/Vienna · https://en.wikipedia.org/wiki/Zurich

Line length:
- Tokyo subways (two operators, some beyond the wards): 304 km, 286 stations. https://en.wikipedia.org/wiki/Tokyo_subway
- All-rail km inside the 23 wards: not found.
- Paris metro: 245.6 km, 244 of its stations inside the city. https://en.wikipedia.org/wiki/Paris_M%C3%A9tro
- RER: 33 stations inside Paris. https://en.wikipedia.org/wiki/R%C3%A9seau_Express_R%C3%A9gional
- Paris trams T3a + T3b: 29.9 km, 58 stops. https://en.wikipedia.org/wiki/Tramways_in_%C3%8Ele-de-France
- Madrid metro (region-wide): 296.6 km, 240 stations. https://en.wikipedia.org/wiki/Madrid_Metro
- Vienna U-Bahn: 83.9 km, 109 stations. https://en.wikipedia.org/wiki/Vienna_U-Bahn
- Vienna trams: 175.4 km of route. https://de.wikipedia.org/wiki/Stra%C3%9Fenbahn_Wien
- Zürich trams (including suburban): 118.7 km of route. https://en.wikipedia.org/wiki/Trams_in_Zurich

## Residents within 500 m of rail, metro or tram stations

Functional urban area (whole metro region), not city proper. Source: https://arxiv.org/pdf/2009.03700

- Vienna 45%, Zürich 43%, Berlin 38%, Paris 37%, Madrid 34%, Toronto 13%, **Ottawa 2%**.
- Within 1 km: Vienna 68, Zürich 68, Paris 63, Ottawa 7 (%).
- Tokyo: not found.
- Paris city proper: not found.

## Trains per hour

- RER A central trunk, peak direction: 30. https://en.wikipedia.org/wiki/RER_A
- Chuo Rapid, weekday morning: up to 27. https://ja.wikipedia.org/wiki/%E4%B8%AD%E5%A4%AE%E7%B7%9A%E5%BF%AB%E9%80%9F
- Marunouchi: every 2 min 10 s since 2022 = ~28 (was 1 min 50 s). https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD%E4%B8%B8%E3%83%8E%E5%86%85%E7%B7%9A
- Copenhagen shared section, rush: every 2 min = 30. https://en.wikipedia.org/wiki/Copenhagen_Metro
- Madrid, busiest lines: every 2 to 3 min. https://en.wikipedia.org/wiki/Madrid_Metro

## Night service

- Copenhagen metro: 24 h, every night. https://en.wikipedia.org/wiki/Copenhagen_Metro
- Berlin U-Bahn: Friday and Saturday nights, every 15 min. https://de.wikipedia.org/wiki/U-Bahn_Berlin
- Vienna U-Bahn: Friday, Saturday and holiday eves, every 15 min. https://en.wikipedia.org/wiki/Vienna_U-Bahn
- London: selected lines, Friday and Saturday nights. https://en.wikipedia.org/wiki/Night_Tube
- Madrid: closes 01:30. https://en.wikipedia.org/wiki/Madrid_Metro
- All-night trams: not found.

## Average speeds, stops included

- Tokyo Marunouchi line: 29.2 km/h (2021). https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD%E4%B8%B8%E3%83%8E%E5%86%85%E7%B7%9A
- Tokyo metro, network average: not found.
- Chuo Rapid, morning peak into Shinjuku: ~38 km/h; commuter special rapid ~48. Blog, weak: https://note.com/tetsurou624/n/n9deb85249c6e
- RER A: not verified. A search excerpt gave 49.6 km/h from an Île-de-France Mobilités deck that refused the fetch.
- Paris metro, peak: 25.1 km/h; line 14, 38.9. https://en.wikipedia.org/wiki/Paris_M%C3%A9tro
- Paris T3 tram, own track: 16 to 18 km/h (target 20). https://www.cerema.fr/fr/centre-ressources/newsletters/transflash/transflash-ndeg-401-octobre-novembre-2015/paris-evaluation-ligne-tramway-t3

## Tokyo's centres

Distance: straight line from Tokyo Station (calc from coordinates, https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=Tokyo_Station|Shinjuku_Station&format=json).
Official sub-centres are Shinjuku, Shibuya, Ikebukuro, Ueno-Asakusa, Kinshicho-Kameido, Osaki and the Rinkai waterfront. https://ja.wikipedia.org/wiki/%E5%89%AF%E9%83%BD%E5%BF%83

| place | km | role | source |
|---|---|---|---|
| Marunouchi (at Tokyo Station) | 0 | core offices and finance | https://en.wikipedia.org/wiki/Marunouchi |
| Shimbashi (not an official sub-centre) | 1.8 | early railway terminus | https://www.ejrcf.or.jp/jrtr/jrtr30/pdf/s42_aok.pdf |
| Akihabara (not official) | 2.0 | electronics and fan culture | https://en.wikipedia.org/wiki/Akihabara |
| Ueno | 3.7 | northern terminus, museums, park | https://en.wikipedia.org/wiki/Ueno |
| Shinjuku | 6.1 | city government, offices, busiest station | https://en.wikipedia.org/wiki/Shinjuku |
| Shinagawa | 6.3 | southern gateway, offices | https://en.wikipedia.org/wiki/Shinagawa |
| Shibuya | 6.4 | shopping, youth, redevelopment towers | https://en.wikipedia.org/wiki/Shibuya |
| Ikebukuro | 7.4 | north-west shopping and entertainment | https://en.wikipedia.org/wiki/Ikebukuro |
| Osaki | 7.6 | later redevelopment sub-centre | https://ja.wikipedia.org/wiki/%E5%89%AF%E9%83%BD%E5%BF%83 |

The loop is 34.5 km. https://en.wikipedia.org/wiki/Yamanote_Line

Why there: early lines from distant cities stopped at the edge of the built-up area (Shimbashi, Ueno and others). A line from Akabane to Shinagawa linked them in 1885 and became the west side of the Yamanote. Housing moved outside the loop from the mid-1920s, and private electric railways carried those residents in to terminals **on** the loop, where they had to change. The change points grew shops, then offices. https://www.ejrcf.or.jp/jrtr/jrtr30/pdf/s42_aok.pdf

For the plan: centres grow at the interchange between suburban lines and a ring, 4 to 8 km out, not only at the middle.
