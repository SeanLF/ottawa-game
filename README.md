# Ottawa

The browser game at https://ottawa.seanfloyd.dev. This repository is private; `open/repo` holds the README and licence for a public copy.

| Branch          | What it is                                               |
| --------------- | -------------------------------------------------------- |
| `main`          | The game: page, server, functions and release            |
| `city`          | The builder that turns maps and laser data into the city |
| `tools`         | Scripts for data, pictures and measuring                 |
| `first-site`    | The first version, before this game                      |
| `parked/*`      | Unfinished work that is not in `main`                    |
| `parked/city/*` | The same for the city builder                            |

`main`, `city`, `tools` and `first-site` share no history.

## Not in Git

The finished city data, models, sounds and laser scans are too large, and stay in the folder `grow` on Sean's computer. Without them the game does not run.

## Release

`open/release.sh` checks types, runs all tests and a smoke test in WebKit, and only then puts the build online.
