import test from 'node:test';
import assert from 'node:assert/strict';
import { FM27_PACK_ROWS, FM27_CLUB_ROWS } from '../data/fm27Packs.ts';
import { FM27_PACK_COMPETITIONS } from '../data/database.ts';
import { VERIFIED_PACK_CLUB_ROWS, VERIFIED_PACK_COMPETITIONS } from '../data/verifiedPackClubs.ts';

test('audit source club coverage across the complete FM27 pack catalogue', () => {
  const clubCounts = new Map<string, number>();
  for (const row of FM27_CLUB_ROWS) {
    for (const packName of row[6]) {
      clubCounts.set(packName, (clubCounts.get(packName) ?? 0) + 1);
    }
  }
  const rows = FM27_PACK_ROWS.map(([name, country, type, expectedClubs]) => ({
    name, country, type, expectedClubs, sourceClubs: clubCounts.get(name) ?? 0,
  }));
  const sourcePlayable = rows.filter((row) => row.sourceClubs >= 2);
  const sourceLinked = rows.filter((row) => row.sourceClubs > 0);
  const expectedIntegratedSourceClubs = (packName: string, sourceClubs: number) => {
    const verifiedRows = VERIFIED_PACK_CLUB_ROWS.filter((row) => row.packName === packName);
    if (verifiedRows.length === 0) return sourceClubs;
    const verifiedNames = new Set(verifiedRows.map((row) => row.name.trim().toLocaleLowerCase()));
    return FM27_CLUB_ROWS.filter((row) => row[6].includes(packName) && verifiedNames.has(row[1].trim().toLocaleLowerCase())).length;
  };
  for (const row of sourceLinked) {
    const id = `fm27_pack_${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`;
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    const expectedSourceClubs = expectedIntegratedSourceClubs(row.name, row.sourceClubs);
    assert.ok(competition, `Missing pack competition for ${row.name}`);
    assert.ok(competition.teamIds.length >= expectedSourceClubs, `${row.name} should expose its eligible ${expectedSourceClubs} archive-linked clubs; got ${competition.teamIds.length}`);
  }
  const noSourceClubs = rows.filter((row) => row.sourceClubs === 0);
  console.log(JSON.stringify({
    cataloguePacks: rows.length,
    sourceClubIdentities: FM27_CLUB_ROWS.length,
    packsWithAtLeastTwoSourceClubs: sourcePlayable.length,
    packsWithAnySourceClubs: sourceLinked.length,
    sourceLinkedMembershipsIntegrated: sourceLinked.every((row) => {
      const id = `fm27_pack_${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`;
      const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
      return Boolean(competition && competition.teamIds.length >= expectedIntegratedSourceClubs(row.name, row.sourceClubs));
    }),
    packsWithZeroSourceClubs: noSourceClubs.length,
    sourcePlayablePacks: sourcePlayable,
    sourceClubRows: FM27_CLUB_ROWS,
    noSourceClubPacks: noSourceClubs.map(({ name, country, type, expectedClubs }) => ({ name, country, type, expectedClubs })),
    remainingPackLists: rows.filter((row) => !VERIFIED_PACK_CLUB_ROWS.some((club) => club.packName === row.name)),
  }, null, 2));
  assert.equal(rows.length, 236, 'The uploaded archive catalogue should contain 236 packs.');
  assert.equal(new Set(rows.map((row) => row.name)).size, 236, 'Pack names must be unique.');
});

test('newly researched 2026/27 leagues are present and playable', () => {
  const expected = [
    ['Estonian First League 2027', 10],
    ['Gibraltar First Division 2027', 11],
    ['Jamaica League 2027', 14],
    ['Haiti Championnat National 2027', 12],
    ['Syrian Premier League 2027', 14],
    ['Honduras Liga Nacional de 2027', 12],
    ['Bolivia Premier Division 2027', 16],
    ['Guatemala Liga Nacional de 2027', 12],
    ['Venezuelan Premier Division 2027', 14],
    ['Trinidad & Tobago Pro League 2027', 13],
    ['Fiji National Football League 2027', 10],
    ['Guyana League 2027', 10],
    ['Faroe Islands Premier League 2027', 10],
    ['Solomon Islands S-League 2027', 10],
    ['Cuba National League 2027', 16],
    ['Brunei Super League 2027', 13],
    ['San Marino League 2027', 16],
    ['Lebanese Premier League 2027', 12],
    ['Nicaragu Primera Division 2027', 10],
    ['Belize Premier Football League 2027', 7],
    ['Guam Soccer League 2027', 5],
    ['American Samoan Senior League 2027', 9],
    ['Yemen First Division 2027', 11],
    ['Antigua and Barbuda Premier Division 2027', 10],
    ['ST Kitts & Nevis Super League 2027', 10],
    ['Samoa League 2027', 9],
    ['Anguilla League 2027', 10],
    ['Dominican League 2027', 8],
    ['St Lucia First Division 2027', 9],
    ['Cayman Islands Premier League 2027', 10],
    ['Aruba League 2027', 10],
    ['Bahamas BFA Senior League 2027', 8],
    ['Bermuda Premier Division 2027', 10],
    ['Grenads Premier Division 2027', 10],
    ['Guinea-bissau First Division 2027', 13],
    ['Madagascar League 2027', 10],
    ['Seychelles League 2027', 10],
    ['Djibouti League 2027', 10],
    ['Macau First Division 2027', 10],
    ['Tuvalu Division 2027', 8],
    ['Turks and Caicos Islands Premier League 2027', 8],
    ['Puerto Rico Soccer League 2027', 9],
    ["Guadeloupe Division D'Honneur 2027", 14],
    ['Eq. Guinea First Division 2027', 24],
    ['Libya League & Data Updates 2027', 28],
    ['Sudan Premier League 2027', 33],
    ['Central African First Division 2027', 9],
    ['St Pierre & Miquelon Division 2027', 3],
    ['Zanzibar Division 2027', 16],
    ['New Caledonia Super League 2027', 10],
    ['Sri Lankan Football Premier League 2027', 9],
    ['Tahiti First Division 2027', 17],
    ['North Korean Premier Football League 2027', 12],
    ['Tajikistan High League 2027', 12],
    ['Eritrea Division 2027', 14],
    ['British Virgin Premier League 2027', 9],
    ['Crimea League 2027', 7],
    ['Comoros  Leauge 2027', 3],
    ['Saint-Martin Championship 2027', 6],
    ['Asean Club Championship 2027', 14],
    ['Gulf Club Champions League 2027', 12],
    ['Asian Champions League 2027', 32],
    ['Tonga Leauge 2027', 7],
    ['Canada 2027', 8],
    ['Chinese Taipei 2027', 8],
    ['Cook Islands Leauge 2027', 6],
    ['Niger 2027', 16],
    ['Papua Nueva Guinea 2027', 9],
    ['Bhutan Thimphu A Division 2027', 10],
    ['Afghanistan Premier League 2027', 10],
    ['Congo Leauge 2027', 14],
    ['Swaziland Division 2027', 16],
    ['Mauritius Division 2027', 10],
    ['Kiribati National Championship 2027', 14],
    ['St Vincent Club Championship 2027', 10],
    ['Sint Maarten Championship 2027', 11],
    ['Suriname SVB Topklasse 2027', 11],
  ] as const;
  for (const [name, clubCount] of expected) {
    assert.ok(FM27_PACK_ROWS.some((row) => row[0] === name), `Archive catalogue is missing ${name}`);
    const id = `fm27_pack_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`;
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `Playable competition is missing for ${name}`);
    assert.equal(competition.type, 'league', `${name} must be treated as a league`);
    assert.equal(competition.teamIds.length, clubCount, `${name} should have ${clubCount} clubs`);
    assert.equal(new Set(competition.teamIds).size, clubCount, `${name} must not contain duplicate clubs`);
  }
});

test('ABCS cup exposes all nine archive-linked clubs', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_abcs_tournament_2027');
  assert.ok(competition, 'ABCS Tournament pack must be present');
  assert.equal(competition.type, 'cup');
  assert.equal(competition.teamIds.length, 9);
});

test('verified cup packs retain cup type and all participants', () => {
  const cups = [
    ['fm27_pack_abcs_tournament_2027', 9],
    ['fm27_pack_us_virgin_islands_fa_club_championship_2027', 4],
    ['fm27_pack_mayotte_2027', 12],
    ['fm27_pack_liechtenstein_2027', 18],
    ['fm27_pack_maldivas_2027', 10],
    ['fm27_pack_vanuatu_2027', 8],
    ['fm27_pack_el_salvador_primera_2027', 12],
    ['fm27_pack_franch_guiana_championnat_2027', 12],
    ['fm27_pack_turkmenistan_2027', 8],
    ['fm27_pack_bonaire_kampionato_2027', 10],
    ['fm27_pack_curacao_kampionato_liga_2027', 10],
    ['fm27_pack_mongolia_2027', 10],
    ['fm27_pack_east_timor_primeira_divisaun_2027', 10],
    ['fm27_pack_saint_barth_lemy_ligue_2027', 4],
    ['fm27_pack_concacaf_champions_league_2027', 27],
    ['fm27_pack_caribbean_club_shield_2027', 22],
    ['fm27_pack_dominican_rep_liga_dominicana_2027', 12],
  ] as const;
  for (const [id, expectedTeams] of cups) {
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `${id} must be present`);
    assert.equal(competition.type, 'cup');
    assert.equal(competition.teamIds.length, expectedTeams);
  }
});

test('Macedonian First League pack has ten official 2026/27 clubs', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_macedonian_first_league_2027');
  assert.ok(competition, 'Macedonian First League pack must be playable');
  assert.equal(competition.teamIds.length, 10);
});

test('Bosnia and Herzegovina League pack uses the ten-club 2026/27 field', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_bosnia_and_herzegovina_leauge_2027');
  assert.ok(competition, 'Bosnia and Herzegovina League pack must be playable');
  assert.equal(competition.teamIds.length, 10);
});

test('all verified overlays match exact archive pack names with no ID collisions', () => {
  const archiveNames = new Set([...FM27_PACK_ROWS, ['West Asian Football Federation U23 Championship 2027', 'International', 'international', 0, 1] as const].map(([name]) => name));
  const unmatched = VERIFIED_PACK_COMPETITIONS.filter((item) => !archiveNames.has(item.packName)).map((item) => item.packName);
  assert.deepEqual(unmatched, [], 'verified pack overlays must use exact archive names');
  const packIds = FM27_PACK_COMPETITIONS.map((item) => item.id);
  assert.equal(new Set(packIds).size, packIds.length, 'archive pack IDs must be unique');
});

test('Gulf Cup of Nations pack resolves to eight national-team identities', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_gulf_cup_of_nations_2027');
  assert.ok(competition, 'Gulf Cup of Nations pack must be playable');
  assert.equal(competition.teamIds.length, 8);
  assert.ok(competition.teamIds.every((id) => id.startsWith('nat_')));
});

test('Gulf U23 and U19 archive packs resolve all eight national teams', () => {
  for (const id of ['fm27_pack_gulf_cup_of_nations_u23_2027', 'fm27_pack_gulf_cup_of_nations_u19_2027']) {
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `${id} must be playable`);
    assert.equal(competition.teamIds.length, 8);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('Baltic Cup archive packs resolve all senior and youth national teams', () => {
  const expected = [
    ['fm27_pack_baltic_cup_2027', 4],
    ['fm27_pack_baltic_cup_u19_2027', 3],
    ['fm27_pack_baltic_cup_u21_2027', 3],
  ] as const;
  for (const [id, count] of expected) {
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `${id} must be playable`);
    assert.equal(competition.teamIds.length, count);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('ASEAN youth competition packs resolve their full national-team fields', () => {
  const expected = [
    ['fm27_pack_south_east_asian_under_23_championship_2027', 10],
    ['fm27_pack_south_east_asian_under_19_championship_2027', 11],
  ] as const;
  for (const [id, count] of expected) {
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `${id} must be playable`);
    assert.equal(competition.teamIds.length, count);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('Central Asian youth championship resolves five CAFA national teams', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_central_asian_under_19_championship_2027');
  assert.ok(competition, 'Central Asian youth pack must be playable');
  assert.equal(competition.teamIds.length, 5);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Pan American Games pack resolves all eight U23 national teams', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_pan_american_games_2027');
  assert.ok(competition, 'Pan American Games pack must be playable');
  assert.equal(competition.teamIds.length, 8);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Central American Games and CAC Games resolve all U21 national teams', () => {
  const expected = [
    ['fm27_pack_central_american_games_2027', 6],
    ['fm27_pack_central_american_caribbean_games_2027', 8],
  ] as const;
  for (const [id, count] of expected) {
    const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === id);
    assert.ok(competition, `${id} must be playable`);
    assert.equal(competition.teamIds.length, count);
    assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
  }
});

test('WAFF U23 pack resolves eight national-team participants', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_west_asian_football_federation_u23_championship_2027');
  assert.ok(competition, 'WAFF U23 pack must be playable');
  assert.equal(competition.teamIds.length, 8);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Arab Nations Cup pack resolves all 16 national-team participants', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_arab_nations_cup_2027');
  assert.ok(competition, 'Arab Nations Cup pack must be playable');
  assert.equal(competition.teamIds.length, 16);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});

test('Indian Ocean Games pack resolves all six national teams', () => {
  const competition = FM27_PACK_COMPETITIONS.find((item) => item.id === 'fm27_pack_indian_ocean_island_games_2027');
  assert.ok(competition, 'Indian Ocean Games pack must be playable');
  assert.equal(competition.teamIds.length, 6);
  assert.ok(competition.teamIds.every((teamId) => teamId.startsWith('nat_')));
});
