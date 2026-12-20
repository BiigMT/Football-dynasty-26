import test from 'node:test';
import assert from 'node:assert/strict';
import { FM27_PACK_ROWS, FM27_CLUB_ROWS } from '../data/fm27Packs.ts';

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
  const noSourceClubs = rows.filter((row) => row.sourceClubs === 0);
  console.log(JSON.stringify({
    cataloguePacks: rows.length,
    sourceClubIdentities: FM27_CLUB_ROWS.length,
    packsWithAtLeastTwoSourceClubs: sourcePlayable.length,
    packsWithZeroSourceClubs: noSourceClubs.length,
    sourcePlayablePacks: sourcePlayable,
    sourceClubRows: FM27_CLUB_ROWS,
    noSourceClubPacks: noSourceClubs.map(({ name, country, type }) => ({ name, country, type })),
  }, null, 2));
  assert.equal(rows.length, 236, 'The uploaded archive catalogue should contain 236 packs.');
  assert.equal(new Set(rows.map((row) => row.name)).size, 236, 'Pack names must be unique.');
});
