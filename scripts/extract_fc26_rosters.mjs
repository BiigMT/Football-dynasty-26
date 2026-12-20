import { readEaFile, loadTemplateMetadata } from 'eafc-db-kit';
import { readFile, writeFile } from 'node:fs/promises';

const bytes = await readFile('squad-source.bin');
const save = await readEaFile('squad-source.bin', { version: 'FC 26', tables: ['players', 'teams', 'teamplayerlinks', 'nations', 'editedplayernames'] });
const tables = save.databases.flatMap((database) => database.tables);
const pick = (name) => tables.find((table) => table.name === name)?.records ?? [];
const players = pick('players');
const teams = pick('teams');
const links = pick('teamplayerlinks');
const nations = pick('nations');
const editedNames = pick('editedplayernames');
const metadata = await loadTemplateMetadata('FC 26');
const playerMeta = metadata.tables.find((table) => table.name === 'players');
const report = {
  source: 'EA FC 26 community squad save bundled in repository',
  sourceBytes: bytes.length,
  tableCounts: Object.fromEntries(tables.map((table) => [table.name, table.records.length])),
  playerFields: playerMeta?.fields?.map((field) => ({ name: field.name, shortName: field.shortName, type: field.type })),
  samplePlayer: players[0] ?? null,
  sampleTeam: teams[0] ?? null,
  sampleLink: links[0] ?? null,
  players,
  teams,
  links,
  nations,
  editedNames,
};
await writeFile('fc26-roster-extract.json', JSON.stringify(report));
console.log(JSON.stringify({
  sourceBytes: report.sourceBytes,
  players: players.length,
  teams: teams.length,
  links: links.length,
  nations: nations.length,
  editedNames: editedNames.length,
  playerFields: report.playerFields?.length,
  samplePlayer: players[0] ?? null,
  sampleTeam: teams[0] ?? null,
  sampleLink: links[0] ?? null,
}, null, 2));
