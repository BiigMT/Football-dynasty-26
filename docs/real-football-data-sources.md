# Real football data integration

## Playable 2026/27 leagues

The career database includes 8 real-world league competitions:

- English Premier League: 20 clubs, 380 fixtures.
- EFL Championship: 24 clubs, 552 fixtures.
- Spain La Liga.
- Germany Bundesliga.
- Italy Serie A.
- France Ligue 1.
- Netherlands Eredivisie.
- Portugal Primeira Liga.

The six additional European first divisions use the 2026/27 OpenFootball football.json datasets: `es.1.json`, `de.1.json`, `it.1.json`, `fr.1.json`, `nl.1.json`, and `pt.1.json` in the `2026-27` directory. OpenFootball describes football.json as public-domain match fixture/result data: https://github.com/openfootball/football.json

Club identities, fixture dates, opponents and matchday numbers are source-derived. All source scores are discarded so each career begins with unplayed fixtures. Player squads, ratings, budgets, wages, tactical presets, colours, city/stadium placeholders and capacities for the six new leagues are game-generated estimates, not verified real-world data.

## Existing England data

### English Premier League 2026/27

- 20 clubs and 380 scheduled fixtures across 38 matchdays.
- Source: OpenFootball `england/2026-27/1-premierleague.txt`.
- Club names, stadium identities and colours are in `src/data/realEpl.ts`; financials and some capacities are game estimates.

### EFL Championship 2026/27

- 24 clubs and 552 scheduled fixtures across 46 matchdays.
- Source: OpenFootball `england/2026-27/2-championship.txt`.
- Club names and fixture pairings are in `src/data/realChampionship.ts`; stadium details, capacities, reputation, budgets, presets and colours are estimates.

## Data integrity and exclusions

- Stable Football Dynasty IDs are used for clubs and fixtures.
- Real fixture scores are removed; all imported matches begin unplayed.
- Imported schedules are used for careers starting 2026-08-08; other start dates use generated schedules.
- Legacy fictional club templates remain in source for compatibility but are no longer active leagues in new careers.
- Player names, attributes, contracts, wages and market values remain generated; no verified real-player database is integrated.
- The uploaded Leagues Megapack 2027 contains binary `.fmf` files and is not imported without a compatible documented parser/export.
- Footbe crest images are not bundled because redistribution rights are unclear.
