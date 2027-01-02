---

name: writing-game-lines
description: Use before you write, change or record words that the game says or shows - achievements, remarks, announcers, menus, notices, signs - and before a rule that decides when such words appear.
---

# Lines of the game

A recorded line cannot be edited. What it claims must be true each time it plays.

## True every time

1. List what the line claims: hour, season, weather, number, place, city, what he rides, who is there, what he did before.
2. For each claim, the rule (`when` in the row) allows nothing else. If the rule allows more, change one of the two:
   - the line is recorded: narrow the rule to the line;
   - it is not: take the claim out, or narrow the rule.
3. Try the edges: first and last minute of the hours, each month, each city in `cities`, on foot and riding, alone, the smallest count that wins.
4. `did` says the rule plainly, with the same numbers.
5. A joke may exaggerate what nobody can check ("the treasurer has had to sit down"). What stands on the screen, such as clock, date, weather, money or place, is a fact.

Example: "It's five in the morning" could be won from 4 to 8, and played at 7.

## One cause, one kind

An achievement listens to an event and its kind. Two causes never share a kind: a bullet that counted as a bite gave the zombie one in prison. If the kind is missing, add it to `src/base/core/game-events.ts` first.

## Who hears it

- His age and his kin are unknown, and so is where he slept.
- No line rewards aiming at a child or jokes about what happens at the memorial.
- The 1890s know no phones, cars or parking.

## Notices

Say what to do and what it is for: the button, then the result ("[R1] to update"). Show the buttons of the device he holds.

## Before it is recorded

Recording is the last step, since it costs money and fixes the words.

- English and French both final in `src/interface/app/fr.json`, checked by the same list. French is written, not translated word by word.
- A claim that can be read out of the words gets a test beside `src/play/achievements/feats.test.ts`, as the hour has.
- A recorded line that is wrong and cannot be saved by its rule goes on the list of the next recording, in the issue.
