# Real football data integration

## Real-world competitions integrated

### English Premier League 2026/27

- 20 clubs and 380 scheduled fixtures across 38 matchdays.
- The source schedule is `openfootball/england/2026-27/1-premierleague.txt`.
- All source scores are discarded; career fixtures start unplayed.
- Club names, stadium identities and colours are recorded in `src/data/realEpl.ts`.

### EFL Championship 2026/27

- 24 clubs and 552 scheduled fixtures across the 46-match league programme.
- The source schedule is `openfootball/england/2026-27/2-championship.txt`.
- All source scores are discarded; career fixtures start unplayed.
- Club names and fixture pairings are stored in `src/data/realChampionship.ts`.
- Championship stadium details/capacities, reputation, budgets, tactical presets and colours are reference/game-balancing estimates and need a later club-by-club verification pass.

## First playable real-world competition

The first real-world league added to the career database is the English Premier League 2026/27. The EFL Championship is now the second real-world playable competition.

- Source schedule: OpenFootball `england/2026-27/1-premierleague.txt`.
- The import contains 20 clubs and 380 scheduled fixtures across 38 matchdays.
- Fixture scores from the source file are deliberately discarded. A new career starts with all 380 matches unplayed.
- The current 2026/27 club list is cross-checked against the Premier League's official 2026/27 club list: https://www.premierleague.com/en/news/4365156
- Club, stadium, colour, reputation, budget and wage fields are stored in `src/data/realEpl.ts`. Reputation, transfer budgets, wage budgets, tactical presets and some stadium capacities are game-balancing values, not claims of official financial data.
- The 2026/27 schedule is used when a career starts on the opening transfer-window date. Other starting dates/seasons continue to use the game's generated schedule.

## Uploaded archive: Leagues Megapack 2027

- 236 files, all with the `.fmf` extension.
- The files have a binary Football Manager format header; they are not plain text, CSV, JSON or XML.
- They are not imported into the game yet. Do not rename them to another extension or treat the filename as proof of a full competition structure.
- A compatible, documented parser or an exported text dataset is required before teams, rules, promotion/relegation and competition formats can be imported safely.

## Uploaded archive: Footbe Logos 2024

- 2,824 club logo PNGs, 191 competition logo PNGs, 81 nation logo PNGs and 16 confederation logo PNGs (plus one root image).
- Club images use numeric filenames under `clubs/`.
- The Premier League subset was visually cross-checked against the 20 club names in the 2026/27 game database. Verified numeric IDs: Arsenal 602; Bournemouth 600; Aston Villa 603; Brentford 617; Brighton 618; Chelsea 630; Coventry 639; Crystal Palace 642; Everton 650; Fulham 654; Hull City 665; Ipswich Town 667; Leeds United 671; Liverpool 676; Manchester City 679; Manchester United 680; Newcastle United 688; Nottingham Forest 692; Sunderland 722; Tottenham Hotspur 728.
- The numeric image files are not yet bundled into the public game repository because the archive contains no clear licence/readme granting redistribution rights. The mapping is verified for this subset, but the images should only be copied into the public build after usage/redistribution rights are confirmed.
- Keep the pack's source attribution and confirm redistribution rights before copying the images into a public production bundle.

## Other real-name and reference sources

- FM Scout `.lnc` files are name override lists, not complete club, competition or player databases. They do not provide full player squads or player attributes.
- OpenFootball's clubs repository is marked CC0 1.0. Its club directory includes historical clubs, so it must be cross-checked against season-specific competition membership before creating a current playable league.
- The game continues to generate player attributes, contracts, wages and market values unless those fields are supplied by a separately validated player source. Generated values must not be labelled as verified real-world facts.

## Safety rules for future imports

1. Keep source data separate from career save state.
2. Generate stable Football Dynasty IDs; never use an external database ID as an internal game ID.
3. Validate club membership, fixture counts, duplicate pairings and team references before enabling a competition.
4. Preserve the fictional expansion pool and existing save compatibility.
5. Never run third-party installer scripts against the game or the user's device.
