import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuickDemoCareer, FM27_PACK_CATALOG, FM27_IMPORTED_COMPETITIONS, FM27_PACK_COMPETITIONS, TRANSFERMARKT_IMPORTED_PLAYER_COUNT, TRANSFERMARKT_IMPORTED_CLUB_COUNT } from '../data/database';
import {
  advanceToNextFixture,
  applyMatchResult,
  completeTransfer,
  evaluateTransferOffer,
  getNextUserFixture,
  promoteYouthPlayer,
  runTrainingSession,
} from './careerSim';
import { quickSimulateFixture } from './matchSim';
import { resolveKnockoutWinner } from './careerSim';
import type { Fixture, MatchResult } from '../types/game';
import { FC26_REAL_PLAYERS } from '../data/fc26RealPlayers';
import { TRANSFERMARKT_REAL_PLAYERS } from '../data/transfermarktRealPlayers';
import { VERIFIED_PACK_CLUB_ROWS, VERIFIED_PACK_COMPETITIONS } from '../data/verifiedPackClubs';

test('real FC26 player database populates matched clubs with source identities and ratings', () => {
  const career = createQuickDemoCareer(0);
  assert.ok(FC26_REAL_PLAYERS.length >= 4346);
  assert.ok(new Set(FC26_REAL_PLAYERS.map((player) => player.gameClubName.trim())).size >= 151);
  const sourceNames = new Set(FC26_REAL_PLAYERS.map((player) => player.name));
  const importedPlayers = Object.values(career.players).filter((player) => sourceNames.has(player.name));
  assert.ok(importedPlayers.length > 3000, `expected 3,000+ real player identities, found ${importedPlayers.length}`);
  assert.ok(importedPlayers.every((player) => player.overall >= 40 && player.overall <= 99));
  for (const clubName of new Set(FC26_REAL_PLAYERS.map((player) => player.gameClubName.trim()))) {
    const matchingClubs = Object.values(career.clubs).filter((club) => club.name.trim() === clubName);
    assert.ok(matchingClubs.length > 0, `missing game club for real roster: ${clubName}`);
    for (const club of matchingClubs) {
      const realSquad = Object.values(career.players).filter((player) => player.clubId === club.id && sourceNames.has(player.name));
      assert.ok(realSquad.length >= 20, `${clubName} should have at least 20 real players, found ${realSquad.length}`);
    }
  }
  assert.ok(TRANSFERMARKT_REAL_PLAYERS.length >= 487);
  const transfermarktNames = new Set(TRANSFERMARKT_REAL_PLAYERS.map((player) => player.name));
  const transfermarktClubNames = new Set(TRANSFERMARKT_REAL_PLAYERS.map((player) => player.gameClubName.trim()));
  assert.ok(transfermarktClubNames.size >= 14);
  for (const clubName of transfermarktClubNames) {
    const matchingClubs = Object.values(career.clubs).filter((club) => club.name.trim() === clubName);
    assert.ok(matchingClubs.length > 0, `missing Transfermarkt game club: ${clubName}`);
    for (const club of matchingClubs) {
      const realSquad = Object.values(career.players).filter((player) => player.clubId === club.id && transfermarktNames.has(player.name));
      assert.ok(realSquad.length >= 11, `${clubName} should have at least 11 Transfermarkt players, found ${realSquad.length}`);
    }
  }
});

test('Transfermarkt fallback adds real identities to clubs not covered by FC26', () => {
  const career = createQuickDemoCareer(0);
  assert.ok(TRANSFERMARKT_IMPORTED_PLAYER_COUNT >= 487);
  assert.ok(TRANSFERMARKT_IMPORTED_CLUB_COUNT >= 14);
  assert.ok(TRANSFERMARKT_REAL_PLAYERS.length >= 452);
  const sourceNames = new Set(TRANSFERMARKT_REAL_PLAYERS.map((player) => player.name));
  const importedPlayers = Object.values(career.players).filter((player) => sourceNames.has(player.name));
  assert.ok(importedPlayers.length >= 150, `expected 150+ Transfermarkt identities, found ${importedPlayers.length}`);
  for (const clubName of new Set(TRANSFERMARKT_REAL_PLAYERS.map((player) => player.gameClubName.trim()))) {
    const club = Object.values(career.clubs).find((item) => item.name.trim() === clubName);
    assert.ok(club, `missing Transfermarkt club: ${clubName}`);
    const realSquad = Object.values(career.players).filter((player) => player.clubId === club.id && sourceNames.has(player.name));
    assert.ok(realSquad.length >= 11, `${clubName} should have 11+ real players, found ${realSquad.length}`);
  }
});

test('database generates 8 real leagues, national teams, and compact real-player squads', () => {
  const career = createQuickDemoCareer(0);
  const leagues = career.competitions.filter((c) => c.id.startsWith('lg_') && !c.id.startsWith('lg_zambia') && c.type === 'league');
  assert.equal(leagues.length, 8);
  assert.equal(FM27_PACK_CATALOG.length, 236);
  assert.equal(FM27_IMPORTED_COMPETITIONS.length, 309);
  assert.equal(FM27_PACK_COMPETITIONS.length, 236);
  assert.equal(VERIFIED_PACK_CLUB_ROWS.length, 2220);
  assert.equal(VERIFIED_PACK_COMPETITIONS.length, 188);
  assert.ok(FM27_PACK_COMPETITIONS.filter((c) => c.teamIds.length >= 2).length >= 86);
  const saudiLeaguePack = FM27_PACK_CATALOG.find((pack) => pack.name === 'Saudi League & Data Updates 2027');
  assert.equal(saudiLeaguePack?.clubCount, 18);
  const egyptLeaguePack = FM27_PACK_CATALOG.find((pack) => pack.name === 'Egyptian League Football Manager 2027');
  assert.equal(egyptLeaguePack?.clubCount, 20);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Ghanaian Premier Division 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Iranian Professional League 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Morocco Groupement National de Football 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Nigeria 2027')?.clubCount, 20);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Ethiopia League 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Malawi Division 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Tanzania 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Uganda 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Zimbabwe Premier Division 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Algeria League & Data Updates 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Angolan Championship 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Botswana League 2027')?.clubCount, 15);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Kenya First Division 2027')?.clubCount, 20);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Senegal 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Cameroonian First Div 2027')?.clubCount, 14);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'DR Congo First Division 2027')?.clubCount, 25);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Tunisian League 2027')?.clubCount, 16);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Rwanda First Division 2027')?.clubCount, 18);
  assert.equal(FM27_PACK_CATALOG.find((pack) => pack.name === 'Gambia First Division 2027')?.clubCount, 16);
  assert.ok(Object.values(career.clubs).filter((club) => club.id.startsWith('verified_')).length >= 330);
  const verifiedPackCounts = [
    ['fm27_pack_egyptian_league_football_manager_2027', 20, 380],
    ['fm27_pack_saudi_league_data_updates_2027', 18, 306],
    ['fm27_pack_qatar_league_data_updates_2027', 12, 132],
    ['fm27_pack_uae_league_data_updates_2027', 14, 182],
    ['fm27_pack_vietnam_v_league_division_one_2027', 14, 182],
    ['fm27_pack_thai_league_2027', 16, 240],
    ['fm27_pack_ghanaian_premier_division_2027', 18, 306],
    ['fm27_pack_iranian_professional_league_2027', 18, 306],
    ['fm27_pack_morocco_groupement_national_de_football_2027', 16, 240],
    ['fm27_pack_nigeria_2027', 20, 380],
    ['fm27_pack_albania_superleague_2027', 10, 90],
    ['fm27_pack_armenia_high_league_2027', 12, 132],
    ['fm27_pack_bosnian_premier_league_2027', 10, 180],
    ['fm27_pack_cyprus_first_division_2027', 14, 182],
    ['fm27_pack_georgian_national_league_2027', 10, 90],
    ['fm27_pack_kosovo_league_2027', 10, 90],
    ['fm27_pack_latvia_higher_league_2027', 10, 90],
    ['fm27_pack_lithuania_1_league_2027', 9, 72],
    ['fm27_pack_luxembourg_first_division_2027', 16, 240],
    ['fm27_pack_north_macedonian_football_leagues_2027', 10, 180],
    ['fm27_pack_ethiopia_league_2027', 18, 306],
    ['fm27_pack_malawi_division_2027', 16, 240],
    ['fm27_pack_tanzania_2027', 16, 240],
    ['fm27_pack_uganda_2027', 18, 306],
    ['fm27_pack_zimbabwe_premier_division_2027', 18, 306],
    ['fm27_pack_algeria_league_data_updates_2027', 16, 240],
    ['fm27_pack_angolan_championship_2027', 16, 240],
    ['fm27_pack_botswana_league_2027', 15, 210],
    ['fm27_pack_kenya_first_division_2027', 20, 380],
    ['fm27_pack_senegal_2027', 16, 240],
    ['fm27_pack_cameroonian_first_div_2027', 14, 182],
    ['fm27_pack_dr_congo_first_division_2027', 25, 600],
    ['fm27_pack_tunisian_league_2027', 16, 240],
    ['fm27_pack_rwanda_first_division_2027', 18, 306],
    ['fm27_pack_gambia_first_division_2027', 16, 240],
    ['fm27_pack_azerbaijan_premier_league_2027', 12, 132],
    ['fm27_pack_cambodia_league_2027', 11, 110],
    ['fm27_pack_ecuadorian_serie_2027', 16, 240],
    ['fm27_pack_gabon_league_2027', 14, 182],
    ['fm27_pack_iraq_league_data_updates_2027', 20, 380],
    ['fm27_pack_ivorian_premier_division_2027', 14, 182],
    ['fm27_pack_japanese_league_2027', 20, 380],
    ['fm27_pack_jordanian_professional_league_2027', 10, 90],
    ['fm27_pack_kuwait_league_data_updates_2027', 12, 132],
    ['fm27_pack_malta_2027', 12, 132],
    ['fm27_pack_moldovan_divizia_2027', 8, 56],
    ['fm27_pack_montenegro_2027', 10, 90],
    ['fm27_pack_mozambic_premier_division_2027', 14, 182],
    ['fm27_pack_myanmar_national_league_2027', 12, 132],
    ['fm27_pack_panama_2027', 12, 132],
    ['fm27_pack_peru_2027', 18, 306],
    ['fm27_pack_philippines_football_league_2027', 10, 90],
    ['fm27_pack_south_sudan_league_2027', 14, 182],
    ['fm27_pack_togo_league_2027', 12, 132],
    ['fm27_pack_lesotho_first_division_2027', 14, 182],
    ['fm27_pack_oman_2027', 14, 182],
    ['fm27_pack_bangladesh_premier_league_2027', 13, 156],
    ['fm27_pack_liberia_premier_league_2027', 18, 306],
    ['fm27_pack_sierra_leone_league_2027', 16, 240],
    ['fm27_pack_bahrain_league_data_updates_2027', 12, 132],
    ['fm27_pack_benine_leauge_2027', 18, 306],
    ['fm27_pack_burkina_faso_first_division_2027', 16, 240],
    ['fm27_pack_burundi_leauge_2027', 16, 240],
    ['fm27_pack_nepal_a_division_league_2027', 17, 136],
    ['fm27_pack_new_zealand_leauge_2027', 11, 110],
    ['fm27_pack_somalia_league_2027', 9, 72],
    ['fm27_pack_namibia_2027', 16, 240],
    ['fm27_pack_mauritania_division_2027', 14, 182],
    ['fm27_pack_guinea_league_2027', 13, 156],
    ['fm27_pack_mali_premier_division_2027', 15, 210],
    ['fm27_pack_andorra_first_div_2027', 10, 90],
    ['fm27_pack_kazakhstan_premier_league_2027', 16, 240],
    ['fm27_pack_uzbekistan_2027', 16, 240],
    ['fm27_pack_costa_rica_primera_div_2027', 10, 90],
    ['fm27_pack_estonian_first_league_2027', 10, 90],
    ['fm27_pack_gibraltar_first_division_2027', 11, 110],
    ['fm27_pack_jamaica_league_2027', 14, 182],
    ['fm27_pack_haiti_championnat_national_2027', 12, 132],
    ['fm27_pack_syrian_premier_league_2027', 14, 182],
    ['fm27_pack_honduras_liga_nacional_de_2027', 12, 132],
    ['fm27_pack_bolivia_premier_division_2027', 16, 240],
    ['fm27_pack_guatemala_liga_nacional_de_2027', 12, 132],
    ['fm27_pack_venezuelan_premier_division_2027', 14, 182],
    ['fm27_pack_trinidad_tobago_pro_league_2027', 13, 156],
    ['fm27_pack_fiji_national_football_league_2027', 10, 90],
    ['fm27_pack_guyana_league_2027', 10, 90],
    ['fm27_pack_faroe_islands_premier_league_2027', 10, 90],
    ['fm27_pack_solomon_islands_s_league_2027', 10, 90],
    ['fm27_pack_cuba_national_league_2027', 16, 240],
    ['fm27_pack_brunei_super_league_2027', 13, 156],
    ['fm27_pack_san_marino_league_2027', 16, 240],
    ['fm27_pack_lebanese_premier_league_2027', 12, 132],
    ['fm27_pack_nicaragu_primera_division_2027', 10, 90],
    ['fm27_pack_belize_premier_football_league_2027', 7, 42],
    ['fm27_pack_guam_soccer_league_2027', 5, 20],
    ['fm27_pack_american_samoan_senior_league_2027', 9, 72],
    ['fm27_pack_yemen_first_division_2027', 11, 110],
    ['fm27_pack_antigua_and_barbuda_premier_division_2027', 10, 90],
    ['fm27_pack_st_kitts_nevis_super_league_2027', 10, 90],
    ['fm27_pack_samoa_league_2027', 9, 72],
    ['fm27_pack_anguilla_league_2027', 10, 90],
    ['fm27_pack_dominican_league_2027', 8, 56],
    ['fm27_pack_st_lucia_first_division_2027', 9, 72],
    ['fm27_pack_cayman_islands_premier_league_2027', 10, 90],
    ['fm27_pack_aruba_league_2027', 10, 90],
    ['fm27_pack_bahamas_bfa_senior_league_2027', 8, 56],
    ['fm27_pack_bermuda_premier_division_2027', 10, 90],
    ['fm27_pack_grenads_premier_division_2027', 10, 90],
    ['fm27_pack_guinea_bissau_first_division_2027', 13, 156],
    ['fm27_pack_madagascar_league_2027', 10, 90],
    ['fm27_pack_seychelles_league_2027', 10, 90],
    ['fm27_pack_djibouti_league_2027', 10, 90],
    ['fm27_pack_macau_first_division_2027', 10, 90],
    ['fm27_pack_tuvalu_division_2027', 8, 56],
    ['fm27_pack_turks_and_caicos_islands_premier_league_2027', 8, 56],
    ['fm27_pack_puerto_rico_soccer_league_2027', 9, 72],
    ["fm27_pack_guadeloupe_division_d_honneur_2027", 14, 182],
    ['fm27_pack_eq_guinea_first_division_2027', 24, 276],
    ['fm27_pack_libya_league_data_updates_2027', 28, 378],
    ['fm27_pack_sudan_premier_league_2027', 33, 528],
    ['fm27_pack_central_african_first_division_2027', 9, 72],
    ['fm27_pack_st_pierre_miquelon_division_2027', 3, 6],
    ['fm27_pack_zanzibar_division_2027', 16, 240],
    ['fm27_pack_new_caledonia_super_league_2027', 10, 90],
    ['fm27_pack_sri_lankan_football_premier_league_2027', 9, 72],
    ['fm27_pack_tahiti_first_division_2027', 17, 272],
    ['fm27_pack_north_korean_premier_football_league_2027', 12, 132],
    ['fm27_pack_tajikistan_high_league_2027', 12, 132],
    ['fm27_pack_tonga_leauge_2027', 7, 42],
    ['fm27_pack_canada_2027', 8, 56],
    ['fm27_pack_chinese_taipei_2027', 8, 56],
    ['fm27_pack_cook_islands_leauge_2027', 6, 30],
    ['fm27_pack_niger_2027', 16, 240],
    ['fm27_pack_papua_nueva_guinea_2027', 9, 72],
    ['fm27_pack_bhutan_thimphu_a_division_2027', 10, 90],
    ['fm27_pack_afghanistan_premier_league_2027', 10, 90],
    ['fm27_pack_congo_leauge_2027', 14, 182],
    ['fm27_pack_swaziland_division_2027', 16, 240],
    ['fm27_pack_mauritius_division_2027', 10, 90],
    ['fm27_pack_kiribati_national_championship_2027', 14, 182],
    ['fm27_pack_st_vincent_club_championship_2027', 10, 90],
    ['fm27_pack_sint_maarten_championship_2027', 11, 110],
    ['fm27_pack_suriname_svb_topklasse_2027', 11, 110],
    ['fm27_pack_eritrea_division_2027', 14, 182],
    ['fm27_pack_british_virgin_premier_league_2027', 9, 72],
    ['fm27_pack_crimea_league_2027', 7, 42],
    ['fm27_pack_comoros_leauge_2027', 3, 3],
    ['fm27_pack_asean_club_championship_2027', 14, 42],
    ['fm27_pack_gulf_club_champions_league_2027', 12, 36],
    ['fm27_pack_asian_champions_league_2027', 32, 128],
    ['fm27_pack_pakistan_2027', 12, 12],
    ['fm27_pack_dominican_rep_liga_dominicana_2027', 12, 66],
    ['fm27_pack_macedonian_first_league_2027', 10, 180],
    ['fm27_pack_bosnia_and_herzegovina_leauge_2027', 10, 180],
    ['fm27_pack_gulf_cup_of_nations_2027', 8, 12],
    ['fm27_pack_gulf_cup_of_nations_u23_2027', 8, 12],
    ['fm27_pack_gulf_cup_of_nations_u19_2027', 8, 12],
    ['fm27_pack_baltic_cup_2027', 4, 4],
    ['fm27_pack_baltic_cup_u19_2027', 3, 3],
    ['fm27_pack_baltic_cup_u21_2027', 3, 3],
    ['fm27_pack_south_east_asian_under_23_championship_2027', 10, 12],
    ['fm27_pack_south_east_asian_under_19_championship_2027', 11, 15],
    ['fm27_pack_central_asian_under_19_championship_2027', 5, 10],
    ['fm27_pack_pan_american_games_2027', 8, 12],
    ['fm27_pack_central_american_games_2027', 6, 6],
    ['fm27_pack_central_american_caribbean_games_2027', 8, 12],
    ['fm27_pack_west_asian_football_federation_u23_championship_2027', 8, 4],
    ['fm27_pack_arab_nations_cup_2027', 16, 24],
    ['fm27_pack_indian_ocean_island_games_2027', 6, 6],
    ['fm27_pack_saint_martin_championship_2027', 6, 30],
  ] as const;
  for (const [id, teams, matches] of verifiedPackCounts) {
    const competition = career.competitions.find((item) => item.id === id);
    assert.ok(competition, `missing verified league pack ${id}`);
    assert.equal(competition.teamIds.length, teams);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === id).length, matches);
  }
  assert.equal(career.competitions.filter((c) => c.id.startsWith('fm27_comp_')).length, 309);
  const importedPacks = career.competitions.filter((c) => c.id.startsWith('fm27_pack_'));
  assert.equal(importedPacks.length, 236);
  assert.ok(importedPacks.some((c) => c.name === 'Zambian Premier League 2027'));
  assert.equal(Object.values(career.clubs).filter((c) => c.id.startsWith('fm27_club_')).length, 201);
  assert.equal(Object.values(career.clubs).filter((c) => c.id.startsWith('zpl_')).length, 20);
  for (const [id, expectedMatches] of [['lg_zambia_stream_a', 90], ['lg_zambia_stream_b', 90]] as const) {
    const zambiaLeague = career.competitions.find((competition) => competition.id === id);
    assert.ok(zambiaLeague, `missing ${id}`);
    assert.equal(zambiaLeague.teamIds.length, 10);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === id).length, expectedMatches);
  }
  const premier = leagues.find((c) => c.id === 'lg_premier');
  assert.ok(premier);
  assert.equal(premier.teamIds.length, 20);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === 'lg_premier').length, 380);
  const championship = leagues.find((c) => c.id === 'lg_championship');
  assert.ok(championship);
  assert.equal(championship.teamIds.length, 24);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === 'lg_championship').length, 552);
  const expectedEuropeanLeagues = [
    ['lg_laliga', 20, 380],
    ['lg_bundesliga', 18, 306],
    ['lg_seriea', 20, 380],
    ['lg_ligue1', 18, 306],
    ['lg_eredivisie', 18, 306],
    ['lg_primeira', 18, 306],
  ] as const;
  for (const [id, teams, matches] of expectedEuropeanLeagues) {
    const league = leagues.find((competition) => competition.id === id);
    assert.ok(league, `missing ${id}`);
    assert.equal(league.teamIds.length, teams);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === id).length, matches);
  }
  const userClub = career.clubs[career.userClubId];
  assert.ok(userClub.lineupIds.length >= 20 && userClub.lineupIds.length <= 25);
  assert.ok(career.fixtures.length > 250);
  assert.ok(career.youthAcademy.length >= 5);
});

test('knockout draws resolve to a stable penalty shoot-out winner', () => {
  const fixture = {
    id: 'cup-final-season-1',
    homeClubId: 'club_home',
    awayClubId: 'club_away',
    knockout: true,
  } as Fixture;
  const levelResult = { homeGoals: 1, awayGoals: 1 } as MatchResult;
  const firstWinner = resolveKnockoutWinner(fixture, levelResult);
  assert.ok(firstWinner === fixture.homeClubId || firstWinner === fixture.awayClubId);
  assert.equal(resolveKnockoutWinner(fixture, levelResult), firstWinner);
  assert.equal(
    resolveKnockoutWinner(fixture, { ...levelResult, homeGoals: 2 } as MatchResult),
    fixture.homeClubId
  );
  assert.equal(
    resolveKnockoutWinner(fixture, { ...levelResult, awayGoals: 2 } as MatchResult),
    fixture.awayClubId
  );
});

test('advancing calendar reaches next fixture and simulates background league matches', () => {
  const career = createQuickDemoCareer(0);
  const res = advanceToNextFixture(career, 20);
  assert.ok(res.pausedForMatch, 'should stop on user matchday');
  const playedOthers = res.state.fixtures.filter((f) => f.played).length;
  assert.ok(playedOthers > 0, 'background AI fixtures should be simulated');
});

test('applying match result updates standings, manager stats, and player records', () => {
  const career = createQuickDemoCareer(0);
  const fx = getNextUserFixture(career)!;
  const hc = career.clubs[fx.homeClubId];
  const ac = career.clubs[fx.awayClubId];
  const result = quickSimulateFixture(hc, ac, career.players, 555);
  const next = applyMatchResult(career, fx.id, result);
  assert.equal(next.manager.matchesManaged, 1);
  const table = next.standings[fx.competitionId];
  const homeRow = table.find((r) => r.clubId === hc.id)!;
  assert.equal(homeRow.played, 1);
  assert.equal(homeRow.gf, result.homeGoals);
});

test('transfer negotiation and completion update budgets and club ownership', () => {
  const career = createQuickDemoCareer(0);
  const target = Object.values(career.players).find(
    (p) => p.clubId && p.clubId !== career.userClubId && career.clubs[p.clubId].category === 'league' && p.marketValue < 20_000_000
  )!;
  const lowEval = evaluateTransferOffer(career, {
    playerId: target.id,
    type: 'Permanent',
    fee: Math.round(target.marketValue * 0.25),
    bonus: 0,
    sellOnPct: 0,
    wageOffer: target.wage,
    contractYears: 4,
    signingBonus: 0,
  });
  assert.equal(lowEval.accepted, false);
  assert.ok(lowEval.counterFee && lowEval.counterFee > 0);

  const fairFee = Math.round(target.marketValue * 1.25);
  const fairWage = Math.round(target.wage * 1.15);
  const highEval = evaluateTransferOffer(career, {
    playerId: target.id,
    type: 'Permanent',
    fee: fairFee,
    bonus: 0,
    sellOnPct: 5,
    wageOffer: fairWage,
    contractYears: 4,
    signingBonus: 100_000,
  });
  assert.equal(highEval.accepted, true);

  const oldBudget = career.clubs[career.userClubId].transferBudget;
  const completed = completeTransfer(career, {
    id: 'off_test',
    playerId: target.id,
    fromClubId: career.userClubId,
    toClubId: target.clubId,
    type: 'Permanent',
    fee: fairFee,
    bonus: 0,
    sellOnPct: 5,
    wageOffer: fairWage,
    contractYears: 4,
    signingBonus: 100_000,
    status: 'accepted',
    note: '',
    createdDate: career.currentDate,
  });
  assert.equal(completed.players[target.id].clubId, career.userClubId);
  assert.equal(completed.clubs[career.userClubId].transferBudget, oldBudget - fairFee - 100_000);
});

test('training session boosts sharpness and youth promotion moves prospect to senior squad', () => {
  const career = createQuickDemoCareer(0);
  const trained = runTrainingSession(career, 'Attacking');
  assert.equal(trained.state.trainingCompletedToday, true);
  const yp = trained.state.youthAcademy[0];
  const promoted = promoteYouthPlayer(trained.state, yp.id);
  assert.equal(promoted.youthAcademy.length, trained.state.youthAcademy.length - 1);
  assert.ok(Object.values(promoted.players).some((p) => p.name === yp.name && p.clubId === promoted.userClubId));
});

test('nine-team ABCS cup schedules a preliminary round without dropping entrants', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_abcs_tournament_2027');
  assert.ok(competition, 'ABCS Tournament must be included in a new career');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 9);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 1);
  assert.equal(fixtures[0].round, 'Preliminary Round');
  assert.ok(competition.teamIds.includes(fixtures[0].homeClubId));
  assert.ok(competition.teamIds.includes(fixtures[0].awayClubId));
});

test('US Virgin Islands club championship cup schedules all four qualified teams', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_us_virgin_islands_fa_club_championship_2027');
  assert.ok(competition, 'US Virgin Islands FA Club Championship must be included');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 4);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 2);
  assert.ok(fixtures.every((fixture) => fixture.round === 'Semi-Final'));
});

test('verified Mayotte, Liechtenstein and Maldives cups schedule all entrants', () => {
  const career = createQuickDemoCareer(0);
  const expected = [
    ['fm27_pack_mayotte_2027', 12, 4],
    ['fm27_pack_liechtenstein_2027', 18, 2],
    ['fm27_pack_maldivas_2027', 10, 2],
  ] as const;
  for (const [id, teams, firstRoundFixtures] of expected) {
    const competition = career.competitions.find((item) => item.id === id);
    assert.ok(competition, `${id} must be included in a new career`);
    assert.equal(competition.type, 'cup');
    assert.equal(competition.teamIds.length, teams);
    const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === id);
    assert.equal(fixtures.length, firstRoundFixtures);
    assert.ok(fixtures.every((fixture) => fixture.round === 'Preliminary Round'));
  }
});

test('additional national cups keep their full verified participant pools', () => {
  const career = createQuickDemoCareer(0);
  const expected = [
    ['fm27_pack_vanuatu_2027', 8, 4],
    ['fm27_pack_el_salvador_primera_2027', 12, 4],
    ['fm27_pack_franch_guiana_championnat_2027', 12, 4],
    ['fm27_pack_turkmenistan_2027', 8, 4],
    ['fm27_pack_bonaire_kampionato_2027', 10, 2],
    ['fm27_pack_curacao_kampionato_liga_2027', 10, 2],
    ['fm27_pack_mongolia_2027', 10, 2],
    ['fm27_pack_east_timor_primeira_divisaun_2027', 10, 2],
    ['fm27_pack_saint_barth_lemy_ligue_2027', 4, 2],
    ['fm27_pack_caribbean_club_shield_2027', 22, 6],
  ] as const;
  for (const [id, teams, firstRoundFixtures] of expected) {
    const competition = career.competitions.find((item) => item.id === id);
    assert.ok(competition, `${id} must be included in a new career`);
    assert.equal(competition.type, 'cup');
    assert.equal(competition.teamIds.length, teams);
    const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === id);
    assert.equal(fixtures.length, firstRoundFixtures);
  }
});

test('ASEAN Shopee Cup schedules two seven-club single-round-robin groups', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_asean_club_championship_2027');
  assert.ok(competition, 'ASEAN Club Championship must be included');
  assert.equal(competition.teamIds.length, 14);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [7, 7]);
  assert.deepEqual(competition.groups?.map((group) => group.legs), [1, 1]);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 42);
  for (const fixture of fixtures) {
    assert.ok(competition.groups?.some((group) => group.teamIds.includes(fixture.homeClubId) && group.teamIds.includes(fixture.awayClubId)));
  }
});

test('Gulf Club Champions League schedules three four-club home-and-away groups', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_gulf_club_champions_league_2027');
  assert.ok(competition, 'Gulf Club Champions League must be included');
  assert.equal(competition.teamIds.length, 12);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [4, 4, 4]);
  assert.deepEqual(competition.groups?.map((group) => group.legs), [2, 2, 2]);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 36);
  for (const fixture of fixtures) {
    assert.ok(competition.groups?.some((group) => group.teamIds.includes(fixture.homeClubId) && group.teamIds.includes(fixture.awayClubId)));
  }
});

test('Concacaf Champions Cup includes 27 clubs and schedules two-leg preliminary ties', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_concacaf_champions_league_2027');
  assert.ok(competition, 'Concacaf Champions Cup must be included');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 27);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 22);
  const participants = new Set(fixtures.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
  assert.equal(participants.size, 22);
  const ties = new Map<string, typeof fixtures>();
  for (const fixture of fixtures) {
    const key = [fixture.homeClubId, fixture.awayClubId].sort().join('|');
    ties.set(key, [...(ties.get(key) ?? []), fixture]);
  }
  assert.equal(ties.size, 11);
  assert.ok([...ties.values()].every((tie) => tie.length === 2 && tie[0].homeClubId === tie[1].awayClubId));
  assert.equal(competition.teamIds.filter((id) => !participants.has(id)).length, 5);
});

test('AFC Champions League Elite regional league stages give every club eight games, four home and four away', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_asian_champions_league_2027');
  assert.ok(competition, 'AFC Champions League Elite must be included');
  assert.equal(competition.teamIds.length, 32);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [16, 16]);
  assert.ok(competition.groups?.every((group) => group.columns?.length === 4 && group.columns.every((column) => column.length === 4)));
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 128);
  for (const group of competition.groups ?? []) {
    const groupFixtures = fixtures.filter((fixture) => group.teamIds.includes(fixture.homeClubId));
    assert.equal(groupFixtures.length, 64);
    for (const teamId of group.teamIds) {
      const teamFixtures = groupFixtures.filter((fixture) => fixture.homeClubId === teamId || fixture.awayClubId === teamId);
      assert.equal(teamFixtures.length, 8);
      assert.equal(teamFixtures.filter((fixture) => fixture.homeClubId === teamId).length, 4);
      assert.equal(teamFixtures.filter((fixture) => fixture.awayClubId === teamId).length, 4);
      assert.equal(new Set(teamFixtures.map((fixture) => fixture.homeClubId === teamId ? fixture.awayClubId : fixture.homeClubId)).size, 8);
    }
  }
});

test('Pakistan National Challenge Cup has four three-team single-round-robin groups', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_pakistan_2027');
  assert.ok(competition, 'Pakistan National Challenge Cup must be included');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 12);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [3, 3, 3, 3]);
  assert.deepEqual(competition.groups?.map((group) => group.legs), [1, 1, 1, 1]);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 12);
  for (const fixture of fixtures) {
    assert.ok(competition.groups?.some((group) => group.teamIds.includes(fixture.homeClubId) && group.teamIds.includes(fixture.awayClubId)));
  }
});

test('Copa LDF uses the 12-club single-round-robin regular stage', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_dominican_rep_liga_dominicana_2027');
  assert.ok(competition, 'Copa LDF must be included');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 12);
  assert.equal(competition.groups?.length, 1);
  assert.equal(competition.groups?.[0].teamIds.length, 12);
  assert.equal(competition.groups?.[0].legs, 1);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 66);
  for (const teamId of competition.teamIds) {
    assert.equal(fixtures.filter((fixture) => fixture.homeClubId === teamId || fixture.awayClubId === teamId).length, 11);
  }
});

test('Macedonian First League uses four meetings per opponent over 36 rounds', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_macedonian_first_league_2027');
  assert.ok(competition, 'Macedonian First League must be included');
  assert.equal(competition.teamIds.length, 10);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 180);
  for (const teamId of competition.teamIds) {
    const teamFixtures = fixtures.filter((fixture) => fixture.homeClubId === teamId || fixture.awayClubId === teamId);
    assert.equal(teamFixtures.length, 36);
    assert.equal(teamFixtures.filter((fixture) => fixture.homeClubId === teamId).length, 18);
    assert.equal(teamFixtures.filter((fixture) => fixture.awayClubId === teamId).length, 18);
  }
});

test('Bosnia and Herzegovina Premier League alias shares ten clubs and 36 rounds', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_bosnia_and_herzegovina_leauge_2027');
  assert.ok(competition, 'Bosnia and Herzegovina League pack must be included');
  assert.equal(competition.teamIds.length, 10);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 180);
  for (const teamId of competition.teamIds) {
    const teamFixtures = fixtures.filter((fixture) => fixture.homeClubId === teamId || fixture.awayClubId === teamId);
    assert.equal(teamFixtures.length, 36);
    assert.equal(teamFixtures.filter((fixture) => fixture.homeClubId === teamId).length, 18);
    assert.equal(teamFixtures.filter((fixture) => fixture.awayClubId === teamId).length, 18);
  }
});

test('Khaleeji 27 uses the official eight national teams and two confirmed groups', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_gulf_cup_of_nations_2027');
  assert.ok(competition, 'Gulf Cup of Nations pack must be included');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 8);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [4, 4]);
  const fixtures = career.fixtures.filter((fixture) => fixture.competitionId === competition.id);
  assert.equal(fixtures.length, 12);
  const nationalIds = new Set(['nat_sau', 'nat_irq', 'nat_omn', 'nat_kuw', 'nat_uae', 'nat_qat', 'nat_bhr', 'nat_yem']);
  assert.ok(competition.teamIds.every((id) => nationalIds.has(id)));
  for (const fixture of fixtures) {
    assert.ok(competition.groups?.some((group) => group.teamIds.includes(fixture.homeClubId) && group.teamIds.includes(fixture.awayClubId)));
  }
});

test('Gulf U23 and U20 packs use the published two-group national-team fields', () => {
  const career = createQuickDemoCareer(0);
  const expected = [
    { id: 'fm27_pack_gulf_cup_of_nations_u23_2027', prefix: 'nat_', teams: 8 },
    { id: 'fm27_pack_gulf_cup_of_nations_u19_2027', prefix: 'nat_', teams: 8 },
  ];
  for (const item of expected) {
    const competition = career.competitions.find((entry) => entry.id === item.id);
    assert.ok(competition, `${item.id} must be included`);
    assert.equal(competition.teamIds.length, item.teams);
    assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [4, 4]);
    assert.ok(competition.teamIds.every((id) => id.startsWith(item.prefix)));
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === item.id).length, 12);
  }
});

test('Baltic senior, U19 and U21 packs use the latest published national-team fields', () => {
  const career = createQuickDemoCareer(0);
  const senior = career.competitions.find((item) => item.id === 'fm27_pack_baltic_cup_2027');
  assert.ok(senior, 'Baltic Cup must be included');
  assert.equal(senior.teamIds.length, 4);
  const seniorFixtures = career.fixtures.filter((fixture) => fixture.competitionId === senior.id);
  assert.equal(seniorFixtures.length, 4);
  assert.equal(seniorFixtures.filter((fixture) => fixture.round === 'Semi-Final').length, 2);
  assert.equal(seniorFixtures.filter((fixture) => fixture.round === 'Third Place').length, 1);
  assert.equal(seniorFixtures.filter((fixture) => fixture.round === 'Final').length, 1);
  for (const id of ['fm27_pack_baltic_cup_u19_2027', 'fm27_pack_baltic_cup_u21_2027']) {
    const competition = career.competitions.find((item) => item.id === id);
    assert.ok(competition, `${id} must be included`);
    assert.equal(competition.teamIds.length, 3);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === id).length, 3);
  }
});

test('ASEAN U23 and U19 championships schedule all published group matches', () => {
  const career = createQuickDemoCareer(0);
  const expected = [
    { id: 'fm27_pack_south_east_asian_under_23_championship_2027', groups: [4, 3, 3], fixtures: 12 },
    { id: 'fm27_pack_south_east_asian_under_19_championship_2027', groups: [4, 4, 3], fixtures: 15 },
  ];
  for (const item of expected) {
    const competition = career.competitions.find((entry) => entry.id === item.id);
    assert.ok(competition, `${item.id} must be included`);
    assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), item.groups);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === item.id).length, item.fixtures);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('Central Asian U19 archive pack uses the latest five-team CAFA U20 field', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_central_asian_under_19_championship_2027');
  assert.ok(competition, 'Central Asian youth championship must be included');
  assert.equal(competition.teamIds.length, 5);
  assert.equal(competition.groups?.length, 1);
  assert.equal(competition.groups?.[0].teamIds.length, 5);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === competition.id).length, 10);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Pan American Games pack uses the 2023 eight-team U23 group draw', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_pan_american_games_2027');
  assert.ok(competition, 'Pan American Games must be included');
  assert.equal(competition.teamIds.length, 8);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [4, 4]);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === competition.id).length, 12);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Central American Games and CAC Games use their latest published U21 group fields', () => {
  const career = createQuickDemoCareer(0);
  const expected = [
    { id: 'fm27_pack_central_american_games_2027', groups: [3, 3], fixtures: 6 },
    { id: 'fm27_pack_central_american_caribbean_games_2027', groups: [4, 4], fixtures: 12 },
  ];
  for (const item of expected) {
    const competition = career.competitions.find((entry) => entry.id === item.id);
    assert.ok(competition, `${item.id} must be included`);
    assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), item.groups);
    assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === item.id).length, item.fixtures);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('WAFF U23 pack schedules the four published two-team group matches', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_west_asian_football_federation_u23_championship_2027');
  assert.ok(competition, 'WAFF U23 Championship must be included');
  assert.equal(competition.teamIds.length, 8);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [2, 2, 2, 2]);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === competition.id).length, 4);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Arab Nations Cup pack uses the 16-team FIFA Arab Cup 2025 group draw', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_arab_nations_cup_2027');
  assert.ok(competition, 'Arab Nations Cup must be included');
  assert.equal(competition.teamIds.length, 16);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [4, 4, 4, 4]);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === competition.id).length, 24);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Indian Ocean Island Games pack uses the six-team 2023 football field', () => {
  const career = createQuickDemoCareer(0);
  const competition = career.competitions.find((item) => item.id === 'fm27_pack_indian_ocean_island_games_2027');
  assert.ok(competition, 'Indian Ocean Island Games must be included');
  assert.equal(competition.teamIds.length, 6);
  assert.deepEqual(competition.groups?.map((group) => group.teamIds.length), [3, 3]);
  assert.equal(career.fixtures.filter((fixture) => fixture.competitionId === competition.id).length, 6);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});
