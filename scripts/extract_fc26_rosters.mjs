import { readEaFile } from 'eafc-db-kit';
import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';

const bytes = await readFile('squad-source.bin');
const save = await readEaFile('squad-source.bin', { version: 'FC 26', tables: ['players', 'teams', 'teamplayerlinks'] });
const tables = save.databases.flatMap((database) => database.tables);
const pick = (name) => tables.find((table) => table.name === name)?.records ?? [];
const players = pick('players');
const teams = pick('teams');
const links = pick('teamplayerlinks');

const nameResponse = await fetch('https://raw.githubusercontent.com/ismailoksuz/EAFC26-DataHub/main/data/players.json.gz');
if (!nameResponse.ok) throw new Error(`Could not fetch public FC26 player index: ${nameResponse.status}`);
const namePayload = gunzipSync(Buffer.from(await nameResponse.arrayBuffer()));
const rawNames = namePayload.toString('utf8').replace(/^\uFEFF/, '').replace(/:\s*NaN(?=\s*[,}])/g, ': null').replace(/:\s*-?Infinity(?=\s*[,}])/g, ': null').trim();
let nameData;
try { nameData = JSON.parse(rawNames); } catch (error) { throw new Error(`FC26 player index JSON parse failed: ${error.message}`); }
const nameRows = Array.isArray(nameData) ? nameData : (nameData.players ?? nameData.data ?? []);
const names = new Map(nameRows.map((row) => [Number(row.player_id ?? row.playerid), row]));
const teamById = new Map(teams.map((team) => [Number(team.teamid), team]));
const linksByPlayer = new Map();
for (const link of links) {
  const key = Number(link.playerid);
  if (!linksByPlayer.has(key)) linksByPlayer.set(key, []);
  linksByPlayer.get(key).push(link);
}

const gameNames = new Set();
const fm27Source = await readFile('src/data/fm27Packs.ts', 'utf8');
const packedMatch = fm27Source.match(/atob\("([^"]+)"\)/);
if (!packedMatch) throw new Error('FM27 pack data payload missing');
const fm27 = JSON.parse(gunzipSync(Buffer.from(packedMatch[1], 'base64')).toString('utf8'));
for (const row of fm27.clubs) gameNames.add(row[1]);
for (const path of ['src/data/realEurope.ts', 'src/data/realEpl.ts', 'src/data/realChampionship.ts', 'src/data/realZambia.ts', 'src/data/verifiedPackClubs.ts']) {
  const source = await readFile(path, 'utf8');
  for (const match of source.matchAll(/["']?name["']?\s*:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/g)) {
    gameNames.add((match[1] ?? match[2]).replace(/\\(['"\\])/g, '$1'));
  }
}
const normalize = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const prefixes = new Set(['fc','afc','acf','ac','as','cd','ud','rcd','rc','ss','us','sv','vfb','vfl','tsg','bsc','ogc','ssc','sl']);
const suffixes = new Set(['fc','cf','sc','cfc','club','footballclub','de','da']);
const variants = (value) => {
  const tokens = String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').match(/[a-z0-9]+/g) ?? [];
  const out = new Set([normalize(value)]);
  if (tokens.length && prefixes.has(tokens[0])) out.add(tokens.slice(1).join(''));
  if (tokens.length && suffixes.has(tokens[tokens.length - 1])) out.add(tokens.slice(0, -1).join(''));
  if (tokens.length > 1 && prefixes.has(tokens[0]) && suffixes.has(tokens[tokens.length - 1])) out.add(tokens.slice(1, -1).join(''));
  return [...out].filter(Boolean);
};
const gameVariantMap = new Map();
for (const name of gameNames) for (const variant of variants(name)) {
  if (!gameVariantMap.has(variant)) gameVariantMap.set(variant, new Set());
  gameVariantMap.get(variant).add(name);
}
const explicitAliases = new Map(Object.entries({
  'Feyenoord':'Feyenoord Rotterdam','Real Madrid':'Real Madrid CF','Alverca':'FC Alverca','Arouca':'FC Arouca',
  'Famalicão':'FC Famalicão','Fiorentina':'ACF Fiorentina','Genoa':'Genoa CFC','Como':'Como 1907',
  'Torino':'Torino FC','Rayo Vallecano':'Rayo Vallecano de Madrid','Lille':'Lille OSC','Venezia':'Venezia FC',
  'Benfica':'Sport Lisboa e Benfica','Sporting CP':'Sporting Clube de Portugal','Braga':'Sporting Clube de Braga',
  'Marseille':'Olympique de Marseille','Lyon':'Olympique Lyonnais','Monaco':'AS Monaco FC',
  'Paris Saint-Germain':'Paris Saint-Germain FC','Inter':'FC Internazionale Milano','Milan':'AC Milan',
  'Napoli':'SSC Napoli','Roma':'AS Roma','Ajax':'AFC Ajax','Bayern München':'FC Bayern München',
  'Atlético de Madrid':'Club Atlético de Madrid','Real Betis':'Real Betis Balompié','Real Sociedad':'Real Sociedad de Fútbol',
  'Espanyol':'RCD Espanyol de Barcelona','Deportivo La Coruña':'RC Deportivo La Coruña','Barcelona':'FC Barcelona',
  'Union Berlin':'1. FC Union Berlin','Cologne':'1. FC Köln','Bayer Leverkusen':'Bayer 04 Leverkusen',
  'Borussia Mönchengladbach':'Borussia Mönchengladbach','Bournemouth':'AFC Bournemouth','Newcastle':'Newcastle United',
  'Wolves':'Wolverhampton Wanderers','Brighton':'Brighton & Hove Albion','West Brom':'West Bromwich Albion',
  'Al-Ahli SFC':'Al Ahli','Al-Ahli Jeddah':'Al Ahli','Al Hilal Riyadh':'Al Hilal','Al-Hilal SFC':'Al Hilal',
  'Al-Nassr Riyadh':'Al Nassr','Al-Nassr FC':'Al Nassr','Al-Ittihad Jeddah':'Al Ittihad','Al-Ittihad FC':'Al Ittihad',
  'Al-Qadsiah FC':'Al Qadsiah','Al Faisaly FC':'Al Faisaly','Al-Fateh SC':'Al Fateh','Al-Hazem SC':'Al Hazem',
  'Al Riyadh FC':'Al Riyadh','Al Taawoun FC':'Al Taawoun','Al Ettifaq FC':'Al Ettifaq','Al Khaleej FC':'Al Khaleej',
  'Al Kholood FC':'Al Kholood','Al Fayha FC':'Al Fayha','Al Shabab FC':'Al Shabab',
  'Al Ahly':'El Ahly Cairo','Al Ahly SC':'El Ahly Cairo','Al Masry':'El Masry SC','ENPPI':'Enppi SC',
  'El Mokawloon Al Arab':'El Mokawloon SC','Al Mokawloon Al Arab':'El Mokawloon SC','Pyramids':'Pyramids FC',
  'Ittihad Alexandria':'Ittihad Alexandria SC','Wadi Degla':'Wadi Degla FC','Future':'Future FC',
  'Shabab Al Ahli Dubai':'Shabab Al-Ahli','Al Ain SC':'Al-Ain SC','Al Dhafra':'Al-Dhafra',
  'True Bangkok United':'Bangkok United','Singha Chiangrai United':'Chiangrai United','Port':'Port FC',
  'PT Prachuap FC':'PT Prachuap','Rasi Salai United':'Rasisalai United',
  'Hanoi Police':'Cong An Ha Noi','Cong An Hanoi':'Cong An Ha Noi','Ho Chi Minh City Police':'Cong An TP Ho Chi Minh',
  'Thanh Hoa':'Dong A Thanh Hoa','Hanoi':'Hanoi FC','The Cong Viettel':'The Cong - Viettel','Nam Dinh':'Thep Xanh Nam Dinh',
  'Aduana FC':'Aduana Stars','FC Ashantigold':'Ashantigold \'04','Ashanti Gold SC 04':'Ashantigold \'04',
  'Bibiani Goldstars':'Bibiani Gold Stars','Debibi United FC':'Debibi United','Medeama':'Medeama SC',
  'Samartex':'Samartex FC','Young Apostles FC':'Young Apostles','Dreams':'Dreams FC',
  'Tractor Sazi':'Tractor FC','Persepolis':'Persepolis FC','Fajr Shahid Sepasi':'Fajr Sepasi Shiraz',
  'Gol Gohar FC':'Gol Gohar Sirjan FC','Malavan FC':'Malavan of Bandar Anzali','FC Zob Ahan':'Zob Ahan Esfahan',
  'ASFAR':'AS FAR','CODM':'COD Meknès','DHJ':'DH El-Jadida','FUS':'FUS Rabat','HUSA':'HUS Agadir',
  'IRT':'IR Tanger','KACM':'KAC Marrakech','MAS':'MAS Fez','MAT':'MA Tétouan','Raja':'Raja CA',
  'RCAZ':'RCA Zemamra','RSB':'RS Berkane','USAT':'US Amal Tiznit','WST':'WS Témara','WAC':'Wydad AC',
  'Abia Warriors FC':'Abia Warriors','Enugu Rangers':'Enugu Rangers','Rangers International FC':'Enugu Rangers',
  'Enyimba FC':'Enyimba','Kano Pillars FC':'Kano Pillars','Rivers United FC':'Rivers United',
  'Shooting Stars Sports Club (3SC)':'Shooting Stars','Kun Khalifat Football Club':'Kun Khalifat FC',
  'Kwara United FC':'Kwara United','Nasarawa United FC':'Nasarawa United','Niger Tornadoes FC':'Niger Tornadoes',
  'Bendel Insurance FC':'Bendel Insurance','Plateau United FC':'Plateau United','Warri Wolves FC':'Warri Wolves',
    'Al Ain FC (UAE)':'Al-Ain SC','Borussia M\'gladbach':'Borussia Mönchengladbach',
  'Bologna':'Bologna FC 1909','Cagliari':'Cagliari Calcio','Udinese':'Udinese Calcio',
  'Parma':'Parma Calcio 1913','Sassuolo':'US Sassuolo Calcio',
'FC Twente':'FC Twente \'65',
  'Tottenham':'Tottenham Hotspur','Leeds':'Leeds United'
}));
const resolveGameClub = (teamName, alternateName) => {
  const sourceNames = [teamName, alternateName];
  for (const sourceName of sourceNames) {
    const alias = explicitAliases.get(String(sourceName ?? '').trim());
    if (alias && gameNames.has(alias)) return alias;
  }
  for (const sourceName of sourceNames) {
    const candidates = new Set();
    for (const variant of variants(sourceName)) for (const candidate of gameVariantMap.get(variant) ?? []) candidates.add(candidate);
    if (candidates.size === 1) return [...candidates][0];
  }
  return null;
};

const compactPlayers = [];
const matchedGameClubs = new Set();
const sourceTeams = new Set();
for (const player of players) {
  const playerId = Number(player.playerid);
  const named = names.get(playerId);
  if (!named) continue;
  const playerLinks = linksByPlayer.get(playerId) ?? [];
  const preferredTeamId = Number(named.club_team_id ?? 0);
  const linked = playerLinks.find((link) => Number(link.teamid) === preferredTeamId) ?? playerLinks.find((link) => teamById.has(Number(link.teamid)));
  const team = linked ? teamById.get(Number(linked.teamid)) : null;
  const teamName = team?.teamname || named.club_name || '';
  const gameClubName = resolveGameClub(teamName, named.club_name);
  if (!gameClubName) continue;
  const positions = String(named.player_positions || '').split(',').map((p) => p.trim().toUpperCase()).filter(Boolean);
  compactPlayers.push({
    playerId, name: named.long_name || named.short_name || '', shortName: named.short_name || '',
    teamName, gameClubName, teamId: team ? Number(team.teamid) : Number(named.club_team_id ?? 0),
    jerseyNumber: linked?.jerseynumber ?? named.club_jersey_number ?? null,
    position: positions[0] || 'CM', secondaryPosition: positions[1] || '',
    overall: Number(player.overallrating ?? named.overall ?? 0),
    potential: Number(player.potential ?? named.potential ?? 0),
    nationality: named.nationality_name || '', age: Number(named.age ?? 0),
    heightCm: Number(named.height_cm ?? player.height ?? 0), weightKg: Number(named.weight_kg ?? player.weight ?? 0),
    preferredFoot: named.preferred_foot || '', weakFoot: Number(named.weak_foot ?? player.weakfootabilitytypecode ?? 3),
    skillMoves: Number(named.skill_moves ?? player.skillmoves ?? 0),
    marketValue: Number(named.value_eur ?? 0), wage: Number(named.wage_eur ?? 0),
    finishing: Number(player.finishing ?? 0), shotPower: Number(player.shotpower ?? 0), longShots: Number(player.longshots ?? 0),
    positioning: Number(player.positioning ?? 0), volleys: Number(player.volleys ?? 0), penalties: Number(player.penalties ?? 0),
    shortPassing: Number(player.shortpassing ?? 0), longPassing: Number(player.longpassing ?? 0), vision: Number(player.vision ?? 0),
    crossing: Number(player.crossing ?? 0), curve: Number(player.curve ?? 0),
    standingTackle: Number(player.standingtackle ?? 0), slidingTackle: Number(player.slidingtackle ?? 0),
    interceptions: Number(player.interceptions ?? 0), defensiveAwareness: Number(player.defensiveawareness ?? 0),
    heading: Number(player.headingaccuracy ?? 0), acceleration: Number(player.acceleration ?? 0),
    pace: Number(named.pace ?? 0), sprintSpeed: Number(player.sprintspeed ?? 0),
    strength: Number(player.strength ?? 0), stamina: Number(player.stamina ?? 0), jumping: Number(player.jumping ?? 0),
    agility: Number(player.agility ?? 0), ballControl: Number(player.ballcontrol ?? 0), dribbling: Number(player.dribbling ?? 0),
    gkReflexes: Number(player.gkreflexes ?? 0), gkDiving: Number(player.gkdiving ?? 0),
    gkHandling: Number(player.gkhandling ?? 0), gkPositioning: Number(player.gkpositioning ?? 0), gkKicking: Number(player.gkkicking ?? 0),
    shooting: Number(named.shooting ?? 0), passing: Number(named.passing ?? 0), defending: Number(named.defending ?? 0),
    physic: Number(named.physic ?? 0), source: 'EA FC 26 community squads + EAFC26-DataHub',
  });
  matchedGameClubs.add(gameClubName);
  sourceTeams.add(teamName);
}
const byClub = new Map();
for (const player of compactPlayers) {
  if (!byClub.has(player.gameClubName)) byClub.set(player.gameClubName, []);
  byClub.get(player.gameClubName).push(player);
}
const completeClubNames = new Set([...byClub.entries()].filter(([, rows]) => rows.length >= 20).map(([name]) => name));
const finalPlayers = compactPlayers.filter((player) => completeClubNames.has(player.gameClubName));
const finalByClub = new Map();
for (const player of finalPlayers) {
  if (!finalByClub.has(player.gameClubName)) finalByClub.set(player.gameClubName, []);
  finalByClub.get(player.gameClubName).push(player);
}
const report = {
  sourceBytes: bytes.length,
  tableCounts: Object.fromEntries(tables.map((table) => [table.name, table.records.length])),
  nameIndexRows: nameRows.length,
  nameMatches: players.filter((player) => names.has(Number(player.playerid))).length,
  matchedGameClubs: finalByClub.size,
  matchedPlayers: finalPlayers.length,
  unmatchedNamedTeams: [...new Set(teams.map((team) => team.teamname).filter((name) => name && !resolveGameClub(name, name)))].length,
  unmatchedTeamNames: [...new Set(teams.map((team) => team.teamname).filter((name) => name && !resolveGameClub(name, name)))].sort(),
  players: finalPlayers,
  clubs: [...finalByClub.entries()].map(([name, rows]) => ({ name, playerCount: rows.length })),
};
await writeFile('fc26-real-player-index.json', JSON.stringify(report));

console.log(JSON.stringify({
  sourceBytes: report.sourceBytes, tableCounts: report.tableCounts,
  nameIndexRows: report.nameIndexRows, nameMatches: report.nameMatches,
  matchedGameClubs: report.matchedGameClubs, matchedPlayers: report.matchedPlayers,
  sampleClubs: report.clubs.slice(0, 12),
}, null, 2));
