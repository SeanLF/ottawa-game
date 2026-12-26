# Embassy flags

Helps a walker recognise diplomatic buildings. No extra security is inferred from nationality. This is a simplified city depiction, not a surveyed entrance or security plan.

## Data and decisions

`node src/embassies/fetch.ts` makes one Overpass request, User-Agent `map-sketch/1.0`, bbox `45.37,-75.76,45.47,-75.62`. `--replay` uses the committed response from 2026-12-25. The backend `/frame` and `bent` implement the same projection as `frame.toLocal`. Building numbers are matched against backend tile walls using the existing `ownerAt` algorithm; null means no match. Replay needs the city's backend on 8318; BACK overrides it.

Decision rule: only a chancery tagged on a building outline, with a sending country and no suite/floor, receives a candidate flag. Nodes and grounds alone do not prove that the whole building is the embassy. The JSON preserves every exclusion and its source. 153 OSM records yielded 34 candidate building records, representing 33 countries (Iraq has two building outlines). Four own numbers could not be matched. These are mapped records, not an independently verified current mission directory.

Excluded: 64 node/grounds records without whole-building evidence; 27 suite/floor offices; 25 residences, branches, liaison offices or delegations; one contradictory country tag (Korean embassy marked CA); two closed missions (Iran and Syria). Includes duplicate or stale records in the exclusion list, rather than silently discarding them.

- OSM: https://www.openstreetmap.org/copyright
- Query endpoint: https://overpass-api.de/api/interpreter
- Iran closure: https://ottawa.citynews.ca/2012/09/12/iranian-embassy-in-ottawa-closing-wednesday/
- Syria vacancy: https://heritageottawa.org/en/node/2775

Photos checked: Greece at 80 MacLaren shows poles between facade and pavement; US Sussex entrance shows cylindrical bollards. Exact doorway coordinates remain unknown. The owner approved safe street-facing placement for the other records. Placement samples building edges toward the nearest road and rejects solid ground, water, rail tracks, nearby posts (including trees), slopes, and a three-metre road-edge buffer. If no candidate passes it draws nothing. Positions are recomputed as tiles load. The buffer is conservative; cycle-lane clearance has not been independently surveyed.

- https://commons.wikimedia.org/wiki/File:Embassy_of_Greece,_Ottawa.jpg
- https://commons.wikimedia.org/wiki/File:U.S._Embassy_in_Ottawa,_Canada.jpg
- https://hansonthebike.com/2017/05/19/us-embassy-bike-lane-open/
- https://ncc-website-2.s3.amazonaws.com/documents/Confederation-Boulevard-Guidelines-Management-and-Stewardship-of-our-Capital-Legacy-March-2011-NCC-1.pdf

US-only security is a simplified bollard row on Sussex with ground checks, rendered separately and registered with `keepOut` for both cars and walkers. The owner chose bollards after evidence that the old concrete barriers were replaced. No other embassy's security layout is verified.

## Art and rendering

`node src/embassies/atlas.mjs` builds `public/embassy-flags.webp` (1024 x 480) with the existing sharp library. Committed flag-icons v7.5.0 SVGs and MIT licence permit offline image rebuilding; the script fetches missing sources and fetches a missing licence. Source: https://github.com/lipis/flag-icons/tree/v7.5.0 . Original artwork remains in `flags/`; the browser uses only the atlas.

One pole InstancedMesh and one cloth InstancedMesh, no shadow passes, double-sided single-pass cloth: two flag draw calls. Bollards add a separate instanced call. Vertex shader waves are anchored to the hoist. Visibility is limited to 400 m and styles today/cyberpunk. Configuration and rendering data are validated with zod. Pure placement and style rules live beside player-facing node tests.

## Validation

`npx tsc --noEmit` and `node --test src/embassies/*.test.ts` pass. The first muted headless preview timed out waiting for Search after Vite dependency optimisation reloaded the page; asset fetch failures were logged. It closed within a minute and Vite was stopped. No screenshot or shader pass was obtained from that attempt.

Not verified: every entrance, present diplomatic status of every OSM building, measured draw-call counts, actual car/player contact in the browser, appearance in each style or at the 400 m boundary.

A second preview, explicitly authorised by the owner, reached Search. Two nearby flag instances were present; the captured console had no Shader Error, with one unidentified resource 404. Saved `/Users/sean/Developer/ottawa-3000/.work/splat/bank/flags.png`. The requested camera faces away from the two flags; the picture does not visibly verify a flag. Browser closed and Vite stopped. No additional browser openings were made.
