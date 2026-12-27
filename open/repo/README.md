# Ottawa

Ottawa, to walk through in the browser. It is built from open data: the streets, the houses and the city's street trees stand where they stand in Ottawa. What the data leaves open, such as the inside of most buildings, is made up.

You can walk, cycle, skate, drive, fly and take the bus. The month and the hour change the light, the snow and the people. There are four cities on the same ground: today, a green one, a neon one, and the town of the 1890s.

It is made for fun. There is cartoon violence, blood and alcohol in it, so it is meant for people of 16 and up.

## Thank you

This city was built with AI. It leans heavily on other people's maps, models, sounds, songs and code, and would have been far harder to make without them. They are named in [CREDITS.md](CREDITS.md) and [public/credits.txt](public/credits.txt).

The achievements owe their spirit to Dungeon Crawler Carl by Matt Dinniman: go and read it. Dinniman has nothing to do with this game.

## Help out

If you find something wrong, please fix it if you can, and send it in as a pull request. If you cannot, open an issue and say where it is.

If something reads as unfair or biased towards anybody, please say so, and say what would be better. Nobody is meant to be made small here. It is for fun, and to share Canadian things.

## Run it

You need Node 26 and a browser with WebGL 2.

```sh
npm install
npm run assets -- https://ottawa.seanfloyd.dev
npm run dev
```

`npm run assets` fetches the models, sounds and pictures from the published page. They are about 1.4 GB in 8,500 files and do not belong to this repository. If it stops, run it again: it only asks for what is missing. You can also write the address into `package.json` as `homepage`.

`assets.sha256` lists every file with its checksum. A file that does not match is not kept. If many do not match, the page is newer than your copy of the code: pull first.

The page is then at the address that Vite prints. The keys W, A, S and D walk, the arrows look around, Shift runs, and I opens the menu, where all other keys are listed. A game controller works too.

| Command           | What it does                       |
| ----------------- | ---------------------------------- |
| `npm run check`   | checks the types                   |
| `npm test`        | runs the tests                     |
| `npm run build`   | writes the page into `dist-public` |
| `npm run preview` | serves that folder                 |

## Where things are

| Folder                                                | What is in it                                   |
| ----------------------------------------------------- | ----------------------------------------------- |
| `src/main.ts`                                         | puts everything together, once for each frame   |
| `src/city`                                            | loads the blocks around you and draws them      |
| `src/people`, `src/traffic/traffic.ts`, `src/transit` | who walks, drives and rides                     |
| `src/player`                                          | how you move                                    |
| `src/chrome`                                          | buttons, menus and the map, in React            |
| `src/controls`                                        | keys and controller buttons, all in `sets.json` |
| `src/games`                                           | the modes                                       |
| `src/old`, `src/neon`                                 | what only the 1890s and the neon city have      |
| `src/**/*.json`                                       | the numbers and texts. Change these first       |

English is the source of all text. French is in `src/shell/fr.json`, and a line that is missing there shows in English.

One metre in the world is one unit. `x` points east and `y` points north.

## Add a mode

A mode is a game inside the city, such as the zombies.

1. Add a row to `src/games/games.json`. The key is the name of the mode, `says` is what people read, and `numbers` holds everything you may want to tune.
2. Make `src/games/<name>/index.ts` and export `start(stage, row)`. It returns `step(dt, out)`, which runs in every frame, and `stop()`, which takes everything away again. `src/games/paintball/index.ts` is an example.
3. Add its buttons to `src/controls/sets.json` under the same name.
4. Add it to the wheel in `src/wheel/wheel.json`.
5. Run `npm test`. The tests say what is still missing.

## Add a city

A city is another look on the same ground.

1. Add its name to `STYLES` in `src/core/state.ts`.
2. Run `npm run check`. It names every table that needs a row for the new city: music, voices, receipts, rooms and more.
3. Add it to the wheel in `src/wheel/wheel.json`.
4. Give it its own look. `src/neon` is an example: its folder is loaded only when somebody goes there.
5. Run `npm test`.

## What is not here

- The models and the ground were made with other tools and from other files. Those scripts are not published yet, so this code can change what the city does, but not build another place on earth.
- The buses follow the timetable of the day. `functions` takes the notes of visitors, and `live` counts who is here and asks for the planes and the weather. Both run on Cloudflare; `npm run dev` does without them, so you see made-up planes and a clear sky.

## Licence

The code is under the MIT licence, see [LICENSE](LICENSE). The data tables have their own licences, see [CREDITS.md](CREDITS.md). Models, sounds and music are credited in [public/credits.txt](public/credits.txt). Some songs and sounds there may not be used for money.
