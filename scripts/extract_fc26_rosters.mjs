import { readEaFile, loadTemplateMetadata } from 'eafc-db-kit';
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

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

const nameResponse = await fetch('https://raw.githubusercontent.com/ismailoksuz/EAFC26-DataHub/main/data/players.json.gz');
if (!nameResponse.ok) throw new Error(`Could not fetch public FC26 player-name index: ${nameResponse.status}`);
const namePayload = gunzipSync(Buffer.from(await nameResponse.arrayBuffer()));
const rawNames = namePayload.toString('utf8').replace(/^\uFEFF/, '').replace(/:\s*NaN(?=\s*[,}])/g, ': null').replace(/:\s*-?Infinity(?=\s*[,}])/g, ': null').trim();
let nameData;
try { nameData = JSON.parse(rawNames); } catch (error) { throw new Error(`FC26 name index JSON parse failed: ${error.message}; bytes=${namePayload.length}; prefix=${rawNames.slice(0,80)}`); }
const nameRows = Array.isArray(nameData) ? nameData : (nameData.players ?? nameData.data ?? []);
const names = new Map(nameRows.map((row) => [Number(row.player_id ?? row.playerid), row]));
const teamById = new Map(teams.map((team) => [Number(team.teamid), team]));
const linksByPlayer = new Map();
for (const link of links) {
  const key = Number(link.playerid);
  if (!linksByPlayer.has(key)) linksByPlayer.set(key, []);
  linksByPlayer.get(key).push(link);
}
const compactPlayers = [];
for (const player of players) {
  const playerId = Number(player.playerid);
  const named = names.get(playerId);
  if (!named) continue;
  const playerLinks = linksByPlayer.get(playerId) ?? [];
  const preferredTeamId = Number(named.club_team_id ?? 0);
  const linked = playerLinks.find((link) => Number(link.teamid) === preferredTeamId) ?? playerLinks.find((link) => teamById.has(Number(link.teamid)));
  const team = linked ? teamById.get(Number(linked.teamid)) : null;
  compactPlayers.push({
    playerId,
    name: named.long_name || named.short_name || '',
    shortName: named.short_name || '',
    teamId: team ? Number(team.teamid) : Number(named.club_team_id ?? 0),
    teamName: team?.teamname || named.club_name || '',
    jerseyNumber: linked?.jerseynumber ?? named.club_jersey_number ?? null,
    position: named.player_positions || '',
    overall: Number(player.overallrating ?? named.overall ?? 0),
    potential: Number(player.potential ?? named.potential ?? 0),
    nationality: named.nationality_name || '',
    age: Number(named.age ?? 0),
    heightCm: Number(named.height_cm ?? player.height ?? 0),
    weightKg: Number(named.weight_kg ?? player.weight ?? 0),
    preferredFoot: named.preferred_foot || '',
    weakFoot: Number(named.weak_foot ?? 0),
    skillMoves: Number(named.skill_moves ?? player.skillmoves ?? 0),
    pace: Number(named.pace ?? 0),
    shooting: Number(named.shooting ?? 0),
    passing: Number(named.passing ?? 0),
    dribbling: Number(named.dribbling ?? 0),
    defending: Number(named.defending ?? 0),
    physic: Number(named.physic ?? 0),
    source: 'EA FC 26 community squad save + EAFC26-DataHub name/stat index',
  });
}
const report = {
  sourceBytes: bytes.length,
  tableCounts: Object.fromEntries(tables.map((table) => [table.name, table.records.length])),
  nameIndexRows: nameRows.length,
  nameMatches: compactPlayers.length,
  teamCount: teams.length,
  playerFields: playerMeta?.fields?.map((field) => ({ name: field.name, shortName: field.shortName, type: field.type })),
  samplePlayer: compactPlayers[0] ?? null,
  sampleTeams: teams.slice(0, 8).map((team) => ({ teamId: team.teamid, teamName: team.teamname })),
  players: compactPlayers,
};
await writeFile('fc26-real-player-index.json', JSON.stringify(report));
console.log(JSON.stringify({
  sourceBytes: report.sourceBytes,
  tableCounts: report.tableCounts,
  nameIndexRows: report.nameIndexRows,
  nameMatches: report.nameMatches,
  teamCount: report.teamCount,
  samplePlayer: report.samplePlayer,
  sampleTeams: report.sampleTeams,
}, null, 2));
