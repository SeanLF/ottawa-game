This repository is public: commits, issues and comments are read by everybody. Keep home network details, private links and names of people out of them.

A new feature is a folder with a system (`src/core/system.ts`) plus one line in `src/main.ts`; older features are still wired by hand there. One area, one owner at a time.

Numbers and kinds are rows in json files. Rules are pure functions with a test beside them.

Data that `builder` reads or makes is live: a new version gets a new file name.

Read `src/README.md` before you add a file or a helper: it says where code lives and which shared helpers exist.

Use three.js the way its docs say: no private fields (`_name`), no replaced methods, no new patch. Name things in its words (geometry, material, mesh, instance); a function starts with a verb.

`mise tasks` lists every command.
