import { createDefaultTactics, FORMATIONS, POSITION_GROUP, positionCompatibility } from './formations';
import { clamp, createPRNG, type PRNG } from '../engine/prng';
import { addDays } from '../engine/storage';
import { REAL_EPL_CLUB_TEMPLATES, REAL_EPL_FIXTURES } from './realEpl';
import { REAL_CHAMPIONSHIP_CLUB_TEMPLATES, REAL_CHAMPIONSHIP_FIXTURES } from './realChampionship';
import { REAL_EUROPE_LEAGUES } from './realEurope';
import { REAL_ZAMBIA_LEAGUES } from './realZambia';
import { FM27_PACK_ROWS, FM27_SUPPLEMENTAL_PACK_ROWS, FM27_CLUB_ROWS } from './fm27Packs';
import { FM27_COMPETITION_ROWS } from './fm27CompetitionNames';
import { FC26_REAL_PLAYERS, type FC26RealPlayerRecord } from './fc26RealPlayers';
import { TRANSFERMARKT_REAL_PLAYERS } from './transfermarktRealPlayers';
import { VERIFIED_PACK_CLUB_ROWS, VERIFIED_PACK_COMPETITIONS } from './verifiedPackClubs';
import type {
  BoardObjective,
  CareerSettings,
  CareerState,
  Club,
  ClubPoolCategory,
  Competition,
  CrestPattern,
  Fixture,
  FormationId,
  ManagerProfile,
  Player,
  PlayerAttributes,
  PlayerPersonality,
  Position,
  ScoutRegion,
  StaffMember,
  StaffRole,
  StandingRow,
  TacticalPresetId,
  TrainingCategory,
  YouthPlayer,
} from '../types/game';

interface ClubTemplate {
  id: string;
  name: string;
  shortName: string;
  country: string;
  city: string;
  stadiumName: string;
  capacity: number;
  leagueId: string;
  category: ClubPoolCategory;
  rep: number;
  primary: string;
  secondary: string;
  accent: string;
  pattern: CrestPattern;
  budget: number; // millions
  wage: number; // thousands weekly
  formation: FormationId;
  preset: TacticalPresetId;
}

const fm27PackId = (name: string) => `fm27_pack_${(name === 'Central American and Caribbean Games 2027' ? 'central_american_caribbean_games_2027' : name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''))}`;

const verifiedPackClubCount = (packName: string) => VERIFIED_PACK_CLUB_ROWS.filter((club) => club.packName === packName).length;

export const FM27_PACK_CATALOG = [...FM27_PACK_ROWS, ...FM27_SUPPLEMENTAL_PACK_ROWS].map(([name, country, type, clubCount, competitionCount]) => {
  const verifiedClubs = verifiedPackClubCount(name);
  const verifiedCompetition = VERIFIED_PACK_COMPETITIONS.find((competition) => competition.packName === name);
  const sourceClubs = FM27_CLUB_ROWS.filter((row) => row[6].includes(name)).length;
  return {
    id: fm27PackId(name),
    name,
    country,
    type: (verifiedCompetition?.type ?? (verifiedCompetition ? 'league' : type)) as Competition['type'],
    clubCount: verifiedCompetition ? (verifiedClubs || sourceClubs || verifiedCompetition.teams?.length || clubCount) : clubCount,
    competitionCount: verifiedCompetition ? Math.max(1, competitionCount) : competitionCount,
  };
});

// Source-derived club identities; stadium/city defaults and financial/tactical values are game estimates.
const FM27_IMPORTED_CLUB_TEMPLATES: ClubTemplate[] = FM27_CLUB_ROWS.map(
  ([sourceId, name, shortName, country, stadiumName, _competitionUid, packNames], index) => {
    const palette = [
      ['#1D4ED8', '#FFFFFF', '#D4AF37'],
      ['#15803D', '#FFFFFF', '#FACC15'],
      ['#B91C1C', '#FFFFFF', '#111827'],
      ['#0F766E', '#F8FAFC', '#D4AF37'],
      ['#7C3AED', '#FFFFFF', '#F59E0B'],
    ][index % 5];
    const primaryPackName = packNames[0] ?? '';
    const pack = FM27_PACK_CATALOG.find((item) => item.name === primaryPackName);
    return {
      id: `fm27_club_${sourceId}`,
      name,
      shortName: shortName.trim().slice(0, 10) || name.slice(0, 3).toUpperCase(),
      country,
      city: 'Unknown',
      stadiumName: stadiumName || 'Home Ground',
      capacity: 20_000,
      leagueId: pack?.id ?? fm27PackId(primaryPackName),
      category: 'league',
      rep: 48 + (index % 18),
      primary: palette[0],
      secondary: palette[1],
      accent: palette[2],
      pattern: 'solid',
      budget: 1.5,
      wage: 12,
      formation: '4-2-3-1',
      preset: 'Possession',
    };
  }
);

const SHARED_COMPETITION_PACK_NAMES = new Set(['Asean Club Championship 2027', 'Gulf Club Champions League 2027', 'CONCACAF Champions League 2027', 'Caribbean Club Shield 2027', 'Asian Champions League 2027', 'Pakistan 2027', 'Dominican Rep. Liga Dominicana  2027', 'Bosnia and Herzegovina Leauge 2027', 'Gulf Cup of Nations 2027', 'Gulf Cup of Nations U23 2027', 'Gulf Cup of Nations U19 2027', 'Baltic Cup 2027', 'Baltic Cup U19 2027', 'Baltic Cup U21 2027', 'South East Asian Under 23 Championship 2027', 'South East Asian Under 19 Championship 2027', 'Central Asian Under 19 Championship 2027', 'Pan American Games 2027', 'Central American Games 2027', 'Central American and Caribbean Games 2027', 'West Asian Football Federation U23 Championship 2027', 'Arab Nations Cup 2027', 'Indian Ocean Island Games 2027']);
const NATIONAL_TEAM_PACK_IDS: Record<string, string> = {
  "Saudi Arabia": "nat_sau",
  "Iraq": "nat_irq",
  "Oman": "nat_omn",
  "Kuwait": "nat_kuw",
  "United Arab Emirates": "nat_uae",
  "Qatar": "nat_qat",
  "Bahrain": "nat_bhr",
  "Yemen": "nat_yem",
  "Syria": "nat_syr", "Tunisia": "nat_tun", "Palestine": "nat_pal", "Morocco": "nat_mar", "Comoros": "nat_com",
  "Egypt": "nat_egy", "Jordan": "nat_jor", "Algeria": "nat_alg", "Sudan": "nat_sdn",
  "Madagascar": "nat_mad", "Mauritius": "nat_mri", "Seychelles": "nat_sey", "Réunion": "nat_reu", "Mayotte": "nat_myt",
  "Qatar U23": "nat_qat_u23", "Saudi Arabia U23": "nat_sau_u23", "Bahrain U23": "nat_bhr_u23", "Kuwait U23": "nat_kuw_u23",
  "Iraq U23": "nat_irq_u23", "United Arab Emirates U23": "nat_uae_u23", "Oman U23": "nat_omn_u23", "Yemen U23": "nat_yem_u23",
  "Saudi Arabia U20": "nat_sau_u20", "Qatar U20": "nat_qat_u20", "Kuwait U20": "nat_kuw_u20", "Yemen U20": "nat_yem_u20",
  "Lebanon U23": "nat_lbn_u23", "Syria U23": "nat_syr_u23", "Jordan U23": "nat_jor_u23",
  "Oman U20": "nat_omn_u20", "Iraq U20": "nat_irq_u20", "Bahrain U20": "nat_bhr_u20", "Egypt U20": "nat_egy_u20",
  "Estonia": "nat_est", "Latvia": "nat_lat", "Lithuania": "nat_ltu", "Faroe Islands": "nat_fro",
  "Estonia U19": "nat_est_u19", "Latvia U19": "nat_lat_u19", "Lithuania U19": "nat_ltu_u19",
  "Estonia U21": "nat_est_u21", "Latvia U21": "nat_lat_u21", "Lithuania U21": "nat_ltu_u21",
  "Indonesia U23": "nat_idn_u23", "Malaysia U23": "nat_mys_u23", "Philippines U23": "nat_phl_u23", "Brunei U23": "nat_brn_u23",
  "Vietnam U23": "nat_vie_u23", "Cambodia U23": "nat_khm_u23", "Laos U23": "nat_lao_u23", "Thailand U23": "nat_tha_u23",
  "Myanmar U23": "nat_mmr_u23", "Timor-Leste U23": "nat_tls_u23",
  "Indonesia U19": "nat_idn_u19", "Timor-Leste U19": "nat_tls_u19", "Myanmar U19": "nat_mmr_u19", "Vietnam U19": "nat_vie_u19",
  "Thailand U19": "nat_tha_u19", "Malaysia U19": "nat_mys_u19", "Singapore U19": "nat_sgp_u19", "Brunei U19": "nat_brn_u19",
  "Australia U19": "nat_aus_u19", "Cambodia U19": "nat_khm_u19", "Philippines U19": "nat_phl_u19",
  "Afghanistan U20": "nat_afg_u20", "Kyrgyzstan U20": "nat_kgz_u20", "Tajikistan U20": "nat_tjk_u20",
  "Turkmenistan U20": "nat_tkm_u20", "Uzbekistan U20": "nat_uzb_u20",
  "Chile U23": "nat_chl_u23", "Mexico U23": "nat_mex_u23", "Uruguay U23": "nat_uru_u23", "Dominican Republic U23": "nat_dom_u23",
  "Brazil U23": "nat_bra_u23", "United States U23": "nat_usa_u23", "Colombia U23": "nat_col_u23", "Honduras U23": "nat_hon_u23",
  "Guatemala U21": "nat_gua_u21", "El Salvador U21": "nat_slv_u21", "Nicaragua U21": "nat_nic_u21", "Panama U21": "nat_pan_u21",
  "Costa Rica U21": "nat_crc_u21", "Honduras U21": "nat_hon_u21", "Mexico U21": "nat_mex_u21", "Dominican Republic U21": "nat_dom_u21",
  "Venezuela U21": "nat_ven_u21", "Cuba U21": "nat_cub_u21", "Colombia U21": "nat_col_u21",
};
const normalizeClubIdentity = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]/g, '');

const REAL_VERIFIED_PACK_CLUB_TEMPLATES: ClubTemplate[] = VERIFIED_PACK_CLUB_ROWS
  .filter((row) => !FM27_CLUB_ROWS.some((sourceRow) => sourceRow[6].includes(row.packName) && sourceRow[1].trim().toLocaleLowerCase() === row.name.trim().toLocaleLowerCase()))
  .filter((row) => !SHARED_COMPETITION_PACK_NAMES.has(row.packName) || (
    !FM27_CLUB_ROWS.some((sourceRow) => normalizeClubIdentity(sourceRow[1]) === normalizeClubIdentity(row.name))
    && !VERIFIED_PACK_CLUB_ROWS.some((other) =>
      !SHARED_COMPETITION_PACK_NAMES.has(other.packName) && other.country === row.country && normalizeClubIdentity(other.name) === normalizeClubIdentity(row.name))
  ))
  .map((row, index) => {
  const palette = [['#0F766E','#F8FAFC','#D4AF37'],['#B91C1C','#FFFFFF','#111827'],['#1D4ED8','#FFFFFF','#D4AF37'],['#15803D','#FFFFFF','#FACC15'],['#7C3AED','#FFFFFF','#F59E0B']][index % 5];
  return { id: `verified_${row.id}`, name: row.name, shortName: row.shortName, country: row.country, city: row.city,
    stadiumName: 'Home Ground', capacity: 15_000, leagueId: fm27PackId(row.packName), category: 'league',
    rep: row.reputation, primary: palette[0], secondary: palette[1], accent: palette[2], pattern: 'solid',
    budget: Math.round(row.reputation * 0.65), wage: Math.round(row.reputation * 24), formation: '4-2-3-1', preset: 'Possession' };
});

export const FM27_IMPORTED_COMPETITIONS: Competition[] = FM27_COMPETITION_ROWS.map(
  ([sourceId, name, shortName, country, type]) => {
    const teamIds = FM27_CLUB_ROWS
      .filter((row) => row[5] === sourceId)
      .map((row) => `fm27_club_${row[0]}`);
    return {
      id: `fm27_comp_${sourceId}`,
      name,
      shortName: shortName.slice(0, 16),
      type: type as Competition['type'],
      country,
      teamIds,
      prizePool: 0,
      tier: 3,
    };
  }
);

export const FM27_PACK_COMPETITIONS: Competition[] = FM27_PACK_CATALOG.map((pack) => {
  const verifiedLeague = VERIFIED_PACK_COMPETITIONS.find((item) => item.packName === pack.name);
  const verifiedPackRows = VERIFIED_PACK_CLUB_ROWS.filter((row) => row.packName === pack.name);
  // The FM27 pack file's explicit membership is authoritative for its source club identities.
  // Do not discard those identities merely because a human-verified competition label exists.
  const sourceClubIds = FM27_CLUB_ROWS
    .filter((row) => pack.name !== 'Zambian Premier League 2027'
      && row[6].includes(pack.name)
      && (!verifiedLeague || verifiedPackRows.length === 0
        || verifiedPackRows.some((verified) => verified.name.trim().toLocaleLowerCase() === row[1].trim().toLocaleLowerCase())))
    .map((row) => `fm27_club_${row[0]}`);
  const verifiedClubIds = REAL_VERIFIED_PACK_CLUB_TEMPLATES.filter((club) => club.leagueId === pack.id).map((club) => club.id);
  const resolveClubId = (teamName: string) => {
    const nationalTeamId = NATIONAL_TEAM_PACK_IDS[teamName];
    if (nationalTeamId) return nationalTeamId;
    const key = normalizeClubIdentity(teamName);
    const existing = FM27_IMPORTED_CLUB_TEMPLATES.find((club) => normalizeClubIdentity(club.name) === key)
      ?? REAL_VERIFIED_PACK_CLUB_TEMPLATES.find((club) => normalizeClubIdentity(club.name) === key);
    return existing?.id ?? '';
  };
  const groups = verifiedLeague?.groups?.map((group) => ({
    name: group.name,
    legs: group.legs,
    teamIds: group.teams.map(resolveClubId).filter(Boolean),
    ...(group.columns ? { columns: group.columns.map((column) => column.map(resolveClubId).filter(Boolean)) } : {}),
  }));
  const groupedTeamIds = groups?.flatMap((group) => group.teamIds);
  const verifiedNamedTeamIds = SHARED_COMPETITION_PACK_NAMES.has(pack.name)
    ? verifiedLeague?.teams?.map(resolveClubId).filter(Boolean)
    : undefined;
  return { id: pack.id, name: verifiedLeague?.name ?? pack.name,
    shortName: verifiedLeague?.shortName ?? pack.name.replace(/[^A-Za-z]/g, '').slice(0, 8).toUpperCase(),
    type: verifiedLeague?.type ?? (verifiedLeague ? 'league' : pack.type), country: verifiedLeague?.country ?? pack.country,
    teamIds: groupedTeamIds ?? (verifiedNamedTeamIds?.length ? [...new Set(verifiedNamedTeamIds)] : [...new Set([...sourceClubIds, ...verifiedClubIds])]),
    ...(groups ? { groups } : {}),
    prizePool: 0, tier: 2 };
});


export const CLUB_TEMPLATES: ClubTemplate[] = [
  // Albion Premier (England)
  { id: 'alb_nor', name: 'Northgate Athletic', shortName: 'NGA', country: 'England', city: 'London', stadiumName: 'Highbury Terrace', capacity: 60400, leagueId: 'lg_albion', category: 'league', rep: 88, primary: '#C81E2B', secondary: '#F8FAFC', accent: '#D4AF37', pattern: 'solid', budget: 115, wage: 2400, formation: '4-3-3', preset: 'Possession' },
  { id: 'alb_irn', name: 'Ironbridge City', shortName: 'IBC', country: 'England', city: 'Manchester', stadiumName: 'Eastway Arena', capacity: 55200, leagueId: 'lg_albion', category: 'league', rep: 92, primary: '#38BDF8', secondary: '#0F172A', accent: '#FFFFFF', pattern: 'solid', budget: 165, wage: 3100, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'alb_mer', name: 'Mersey Crown FC', shortName: 'MCF', country: 'England', city: 'Liverpool', stadiumName: 'Redbank Park', capacity: 61000, leagueId: 'lg_albion', category: 'league', rep: 90, primary: '#991B1B', secondary: '#FEF2F2', accent: '#F59E0B', pattern: 'sash', budget: 120, wage: 2600, formation: '4-3-3', preset: 'Gegenpress' },
  { id: 'alb_wes', name: 'Westbridge Blues', shortName: 'WBB', country: 'England', city: 'London', stadiumName: 'Stamford Wharf', capacity: 42500, leagueId: 'lg_albion', category: 'league', rep: 84, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#FACC15', pattern: 'solid', budget: 105, wage: 2200, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'alb_tyn', name: 'Tynecastle United', shortName: 'TYU', country: 'England', city: 'Newcastle', stadiumName: 'St. James Ridge', capacity: 52300, leagueId: 'lg_albion', category: 'league', rep: 81, primary: '#18181B', secondary: '#F8FAFC', accent: '#10B981', pattern: 'stripes', budget: 88, wage: 1850, formation: '4-3-3', preset: 'Gegenpress' },
  { id: 'alb_mid', name: 'Midlands Villa', shortName: 'MDV', country: 'England', city: 'Birmingham', stadiumName: 'Trinity Ground', capacity: 44800, leagueId: 'lg_albion', category: 'league', rep: 80, primary: '#7F1D1D', secondary: '#7DD3FC', accent: '#FDE047', pattern: 'halves', budget: 68, wage: 1600, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'alb_sou', name: 'Southcoast Albion', shortName: 'SCA', country: 'England', city: 'Brighton', stadiumName: 'Downs Stadium', capacity: 32500, leagueId: 'lg_albion', category: 'league', rep: 76, primary: '#0284C7', secondary: '#FFFFFF', accent: '#F59E0B', pattern: 'stripes', budget: 48, wage: 1150, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'alb_yor', name: 'Yorkshire Rovers', shortName: 'YKR', country: 'England', city: 'Leeds', stadiumName: 'Whitehall Field', capacity: 38200, leagueId: 'lg_albion', category: 'league', rep: 72, primary: '#E2E8F0', secondary: '#1E3A8A', accent: '#FACC15', pattern: 'chevron', budget: 32, wage: 880, formation: '4-1-4-1', preset: 'Direct Football' },

  // Iberia Primera (Spain)
  { id: 'ibe_cas', name: 'Real Castilia', shortName: 'RCA', country: 'Spain', city: 'Madrid', stadiumName: 'Estadio Sol', capacity: 81000, leagueId: 'lg_iberia', category: 'league', rep: 94, primary: '#F8FAFC', secondary: '#1E293B', accent: '#D4AF37', pattern: 'solid', budget: 175, wage: 3400, formation: '4-3-3', preset: 'Counterattack' },
  { id: 'ibe_cat', name: 'Catalonia Nova', shortName: 'CTN', country: 'Spain', city: 'Barcelona', stadiumName: 'Arena Mediterranea', capacity: 78500, leagueId: 'lg_iberia', category: 'league', rep: 91, primary: '#1E3A8A', secondary: '#B91C1C', accent: '#FACC15', pattern: 'stripes', budget: 110, wage: 2500, formation: '4-3-3', preset: 'Possession' },
  { id: 'ibe_met', name: 'Atletico Centro', shortName: 'ATC', country: 'Spain', city: 'Madrid', stadiumName: 'Parque Civico', capacity: 68400, leagueId: 'lg_iberia', category: 'league', rep: 86, primary: '#DC2626', secondary: '#FFFFFF', accent: '#1E3A8A', pattern: 'stripes', budget: 82, wage: 2050, formation: '5-3-2', preset: 'Counterattack' },
  { id: 'ibe_and', name: 'Andalusia Royal', shortName: 'ADR', country: 'Spain', city: 'Seville', stadiumName: 'Estadio Triana', capacity: 56000, leagueId: 'lg_iberia', category: 'league', rep: 79, primary: '#15803D', secondary: '#FFFFFF', accent: '#D4AF37', pattern: 'stripes', budget: 44, wage: 1180, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'ibe_bas', name: 'Basque Lions', shortName: 'BQL', country: 'Spain', city: 'Bilbao', stadiumName: 'San Lorenzo Arena', capacity: 53200, leagueId: 'lg_iberia', category: 'league', rep: 81, primary: '#B91C1C', secondary: '#F8FAFC', accent: '#18181B', pattern: 'stripes', budget: 52, wage: 1300, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'ibe_val', name: 'Levante Gold', shortName: 'LVG', country: 'Spain', city: 'Valencia', stadiumName: 'Campo Turia', capacity: 48500, leagueId: 'lg_iberia', category: 'league', rep: 77, primary: '#EAB308', secondary: '#0F172A', accent: '#FFFFFF', pattern: 'sash', budget: 38, wage: 1020, formation: '4-4-2', preset: 'Wing Play' },
  { id: 'ibe_nor', name: 'Costa Norte', shortName: 'CSN', country: 'Spain', city: 'San Sebastian', stadiumName: 'Bahia Park', capacity: 39500, leagueId: 'lg_iberia', category: 'league', rep: 78, primary: '#2563EB', secondary: '#FFFFFF', accent: '#38BDF8', pattern: 'stripes', budget: 42, wage: 1090, formation: '4-3-3', preset: 'Possession' },
  { id: 'ibe_gal', name: 'Galicia Celta', shortName: 'GLC', country: 'Spain', city: 'Vigo', stadiumName: 'Atlantico Field', capacity: 29800, leagueId: 'lg_iberia', category: 'league', rep: 73, primary: '#7DD3FC', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'solid', budget: 26, wage: 760, formation: '3-4-3', preset: 'Wing Play' },

  // Rheinland Liga (Germany)
  { id: 'rhe_bav', name: 'FC Bavaria Stern', shortName: 'BVS', country: 'Germany', city: 'Munich', stadiumName: 'Alpen Arena', capacity: 75000, leagueId: 'lg_rhein', category: 'league', rep: 92, primary: '#DC2626', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'solid', budget: 145, wage: 2900, formation: '4-2-3-1', preset: 'High Press' },
  { id: 'rhe_ruh', name: 'Borussia Ruhr', shortName: 'BRR', country: 'Germany', city: 'Dortmund', stadiumName: 'Westfalen Wall', capacity: 81300, leagueId: 'lg_rhein', category: 'league', rep: 85, primary: '#FACC15', secondary: '#09090B', accent: '#FFFFFF', pattern: 'solid', budget: 78, wage: 1900, formation: '4-3-3', preset: 'Gegenpress' },
  { id: 'rhe_bay', name: 'Rheinwerk 04', shortName: 'RHW', country: 'Germany', city: 'Leverkusen', stadiumName: 'Nordrhein Arena', capacity: 30200, leagueId: 'lg_rhein', category: 'league', rep: 86, primary: '#18181B', secondary: '#DC2626', accent: '#F8FAFC', pattern: 'cross', budget: 84, wage: 1950, formation: '3-4-3', preset: 'Possession' },
  { id: 'rhe_sax', name: 'Saxony Bullen', shortName: 'SXB', country: 'Germany', city: 'Leipzig', stadiumName: 'Elster Park', capacity: 47000, leagueId: 'lg_rhein', category: 'league', rep: 82, primary: '#F8FAFC', secondary: '#E11D48', accent: '#FACC15', pattern: 'chevron', budget: 72, wage: 1650, formation: '4-2-2-2', preset: 'Gegenpress' },
  { id: 'rhe_mai', name: 'Eintracht Main', shortName: 'ETM', country: 'Germany', city: 'Frankfurt', stadiumName: 'Waldstadion Neu', capacity: 58000, leagueId: 'lg_rhein', category: 'league', rep: 79, primary: '#18181B', secondary: '#EF4444', accent: '#FFFFFF', pattern: 'stripes', budget: 46, wage: 1220, formation: '3-5-2', preset: 'Counterattack' },
  { id: 'rhe_swa', name: 'VfB Swabia', shortName: 'SWB', country: 'Germany', city: 'Stuttgart', stadiumName: 'Neckar Ring', capacity: 60100, leagueId: 'lg_rhein', category: 'league', rep: 78, primary: '#FFFFFF', secondary: '#DC2626', accent: '#18181B', pattern: 'sash', budget: 40, wage: 1080, formation: '4-4-2', preset: 'Possession' },
  { id: 'rhe_bla', name: 'Schwarzwald SC', shortName: 'SWS', country: 'Germany', city: 'Freiburg', stadiumName: 'Breisgau Park', capacity: 34700, leagueId: 'lg_rhein', category: 'league', rep: 75, primary: '#B91C1C', secondary: '#18181B', accent: '#F8FAFC', pattern: 'halves', budget: 30, wage: 860, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'rhe_han', name: 'Hanseatic SV', shortName: 'HSV', country: 'Germany', city: 'Hamburg', stadiumName: 'Elbe Stadium', capacity: 57000, leagueId: 'lg_rhein', category: 'league', rep: 72, primary: '#0369A1', secondary: '#FFFFFF', accent: '#0F172A', pattern: 'cross', budget: 25, wage: 740, formation: '4-1-4-1', preset: 'Wing Play' },

  // Azzurra Serie (Italy)
  { id: 'azz_lom', name: 'Inter Lombardia', shortName: 'ILB', country: 'Italy', city: 'Milan', stadiumName: 'Stadio Meazza Nord', capacity: 75800, leagueId: 'lg_azzurra', category: 'league', rep: 89, primary: '#1D4ED8', secondary: '#09090B', accent: '#D4AF37', pattern: 'stripes', budget: 96, wage: 2350, formation: '3-5-2', preset: 'Counterattack' },
  { id: 'azz_ros', name: 'AC Milano Rosso', shortName: 'AMR', country: 'Italy', city: 'Milan', stadiumName: 'Arena Navigli', capacity: 71000, leagueId: 'lg_azzurra', category: 'league', rep: 86, primary: '#B91C1C', secondary: '#09090B', accent: '#FFFFFF', pattern: 'stripes', budget: 82, wage: 2050, formation: '4-2-3-1', preset: 'Wing Play' },
  { id: 'azz_pie', name: 'Piedmont Bianco', shortName: 'PDB', country: 'Italy', city: 'Turin', stadiumName: 'Alpi Stadium', capacity: 41500, leagueId: 'lg_azzurra', category: 'league', rep: 87, primary: '#F8FAFC', secondary: '#111827', accent: '#D4AF37', pattern: 'stripes', budget: 90, wage: 2200, formation: '4-3-3', preset: 'Possession' },
  { id: 'azz_ves', name: 'Vesuvio Azzurri', shortName: 'VSA', country: 'Italy', city: 'Naples', stadiumName: 'Golfo Arena', capacity: 54700, leagueId: 'lg_azzurra', category: 'league', rep: 84, primary: '#0EA5E9', secondary: '#FFFFFF', accent: '#1E3A8A', pattern: 'solid', budget: 70, wage: 1720, formation: '3-4-3', preset: 'High Press' },
  { id: 'azz_ber', name: 'Bergamo Dea', shortName: 'BGD', country: 'Italy', city: 'Bergamo', stadiumName: 'Orobica Park', capacity: 24900, leagueId: 'lg_azzurra', category: 'league', rep: 82, primary: '#1E40AF', secondary: '#111827', accent: '#38BDF8', pattern: 'stripes', budget: 54, wage: 1350, formation: '3-4-3', preset: 'Gegenpress' },
  { id: 'azz_cap', name: 'AS Capitale', shortName: 'ACP', country: 'Italy', city: 'Rome', stadiumName: 'Foro Olimpico', capacity: 70600, leagueId: 'lg_azzurra', category: 'league', rep: 80, primary: '#881337', secondary: '#F59E0B', accent: '#FFFFFF', pattern: 'solid', budget: 48, wage: 1400, formation: '3-5-2', preset: 'Counterattack' },
  { id: 'azz_tus', name: 'Toscana Viola', shortName: 'TSV', country: 'Italy', city: 'Florence', stadiumName: 'Arno Campo', capacity: 43100, leagueId: 'lg_azzurra', category: 'league', rep: 76, primary: '#6D28D9', secondary: '#FFFFFF', accent: '#F8FAFC', pattern: 'solid', budget: 36, wage: 980, formation: '4-3-2-1', preset: 'Possession' },
  { id: 'azz_emi', name: 'Emilia Rossoblu', shortName: 'EMR', country: 'Italy', city: 'Bologna', stadiumName: 'Portici Arena', capacity: 36400, leagueId: 'lg_azzurra', category: 'league', rep: 75, primary: '#991B1B', secondary: '#1E3A8A', accent: '#FFFFFF', pattern: 'stripes', budget: 32, wage: 880, formation: '4-2-3-1', preset: 'High Press' },

  // Gallia Division (France)
  { id: 'gal_sei', name: 'Paris Seine SG', shortName: 'PSS', country: 'France', city: 'Paris', stadiumName: 'Parc Etoile', capacity: 48500, leagueId: 'lg_gallia', category: 'league', rep: 90, primary: '#1E3A8A', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'sash', budget: 170, wage: 3200, formation: '4-3-3', preset: 'Possession' },
  { id: 'gal_pro', name: 'Olympique Provence', shortName: 'OLP', country: 'France', city: 'Marseille', stadiumName: 'Stade Mistral', capacity: 67300, leagueId: 'lg_gallia', category: 'league', rep: 81, primary: '#F8FAFC', secondary: '#38BDF8', accent: '#D4AF37', pattern: 'solid', budget: 55, wage: 1450, formation: '4-2-3-1', preset: 'High Press' },
  { id: 'gal_riv', name: 'AS Riviera', shortName: 'ASR', country: 'France', city: 'Monaco', stadiumName: 'Stade Monte', capacity: 18500, leagueId: 'lg_gallia', category: 'league', rep: 82, primary: '#DC2626', secondary: '#FFFFFF', accent: '#D4AF37', pattern: 'sash', budget: 64, wage: 1520, formation: '4-2-2-2', preset: 'Gegenpress' },
  { id: 'gal_rho', name: 'Rhone Olympique', shortName: 'RHO', country: 'France', city: 'Lyon', stadiumName: 'Lumiere Park', capacity: 59100, leagueId: 'lg_gallia', category: 'league', rep: 79, primary: '#F8FAFC', secondary: '#1D4ED8', accent: '#EF4444', pattern: 'chevron', budget: 44, wage: 1200, formation: '4-3-3', preset: 'Wing Play' },
  { id: 'gal_nor', name: 'Nord Metropole', shortName: 'NMT', country: 'France', city: 'Lille', stadiumName: 'Flandres Arena', capacity: 50100, leagueId: 'lg_gallia', category: 'league', rep: 78, primary: '#BE123C', secondary: '#1E293B', accent: '#FFFFFF', pattern: 'chevron', budget: 40, wage: 1050, formation: '4-2-3-1', preset: 'Counterattack' },
  { id: 'gal_azu', name: 'OGC Cote Azur', shortName: 'OCA', country: 'France', city: 'Nice', stadiumName: 'Stade Soleil', capacity: 35600, leagueId: 'lg_gallia', category: 'league', rep: 76, primary: '#DC2626', secondary: '#18181B', accent: '#FFFFFF', pattern: 'stripes', budget: 35, wage: 920, formation: '3-4-3', preset: 'Counterattack' },
  { id: 'gal_art', name: 'RC Artois', shortName: 'RCA', country: 'France', city: 'Lens', stadiumName: 'Mineurs Park', capacity: 38200, leagueId: 'lg_gallia', category: 'league', rep: 75, primary: '#EAB308', secondary: '#DC2626', accent: '#18181B', pattern: 'halves', budget: 30, wage: 840, formation: '3-5-2', preset: 'Gegenpress' },
  { id: 'gal_bre', name: 'Bretagne Stade', shortName: 'BRS', country: 'France', city: 'Rennes', stadiumName: 'Armorica Ground', capacity: 29700, leagueId: 'lg_gallia', category: 'league', rep: 74, primary: '#B91C1C', secondary: '#111827', accent: '#FFFFFF', pattern: 'solid', budget: 28, wage: 790, formation: '4-3-2-1', preset: 'Possession' },

  // Fictional Expansion Clubs (playable in Albion/custom)
  { id: 'fic_val', name: 'Valkyrie FC', shortName: 'VLK', country: 'England', city: 'Bristol', stadiumName: 'Aegis Bowl', capacity: 45000, leagueId: 'lg_albion', category: 'fictional', rep: 78, primary: '#0F766E', secondary: '#F8FAFC', accent: '#D4AF37', pattern: 'chevron', budget: 80, wage: 1500, formation: '4-3-3', preset: 'High Press' },
  { id: 'fic_obs', name: 'Obsidian Crown', shortName: 'OBC', country: 'Spain', city: 'Malaga', stadiumName: 'Monolith Arena', capacity: 52000, leagueId: 'lg_iberia', category: 'fictional', rep: 82, primary: '#18181B', secondary: '#D4AF37', accent: '#F8FAFC', pattern: 'sash', budget: 130, wage: 2200, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'fic_har', name: 'Harborview Rangers', shortName: 'HVR', country: 'England', city: 'Portsmouth', stadiumName: 'Breakwater Park', capacity: 28500, leagueId: 'lg_albion', category: 'fictional', rep: 69, primary: '#1E3A8A', secondary: '#38BDF8', accent: '#F59E0B', pattern: 'cross', budget: 18, wage: 580, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'fic_sol', name: 'Solaris Sporting', shortName: 'SLS', country: 'Italy', city: 'Palermo', stadiumName: 'Helios Stadium', capacity: 39000, leagueId: 'lg_azzurra', category: 'fictional', rep: 76, primary: '#EA580C', secondary: '#111827', accent: '#FDE047', pattern: 'halves', budget: 55, wage: 1200, formation: '3-4-3', preset: 'Gegenpress' },

  // National Teams (World Nations Cup)
  { id: 'nat_alb', name: 'England', shortName: 'ENG', country: 'England', city: 'London', stadiumName: 'National Arch Stadium', capacity: 90000, leagueId: 'cup_world', category: 'national', rep: 88, primary: '#F8FAFC', secondary: '#1E3A8A', accent: '#DC2626', pattern: 'solid', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'nat_ibe', name: 'Spain', shortName: 'ESP', country: 'Spain', city: 'Madrid', stadiumName: 'Estadio Nacional', capacity: 72000, leagueId: 'cup_world', category: 'national', rep: 90, primary: '#DC2626', secondary: '#1E3A8A', accent: '#FACC15', pattern: 'solid', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_gal', name: 'France', shortName: 'FRA', country: 'France', city: 'Paris', stadiumName: 'Grand Stade France', capacity: 80000, leagueId: 'cup_world', category: 'national', rep: 91, primary: '#1E3A8A', secondary: '#FFFFFF', accent: '#EF4444', pattern: 'solid', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Counterattack' },
  { id: 'nat_rhe', name: 'Germany', shortName: 'GER', country: 'Germany', city: 'Berlin', stadiumName: 'Olympia Feld', capacity: 74500, leagueId: 'cup_world', category: 'national', rep: 87, primary: '#F8FAFC', secondary: '#111827', accent: '#D4AF37', pattern: 'chevron', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Gegenpress' },
  { id: 'nat_azz', name: 'Italy', shortName: 'ITA', country: 'Italy', city: 'Rome', stadiumName: 'Stadio Azzurro', capacity: 70600, leagueId: 'cup_world', category: 'national', rep: 85, primary: '#2563EB', secondary: '#FFFFFF', accent: '#D4AF37', pattern: 'solid', budget: 0, wage: 0, formation: '3-5-2', preset: 'Counterattack' },
  { id: 'nat_bra', name: 'Brazil', shortName: 'BRA', country: 'Brazil', city: 'Rio de Janeiro', stadiumName: 'Estadio Tropical', capacity: 78800, leagueId: 'cup_world', category: 'national', rep: 89, primary: '#FACC15', secondary: '#15803D', accent: '#1D4ED8', pattern: 'solid', budget: 0, wage: 0, formation: '4-3-3', preset: 'Wing Play' },
  { id: 'nat_arg', name: 'Argentina', shortName: 'ARG', country: 'Argentina', city: 'Buenos Aires', stadiumName: 'Monumental Sur', capacity: 83000, leagueId: 'cup_world', category: 'national', rep: 91, primary: '#38BDF8', secondary: '#FFFFFF', accent: '#D4AF37', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_por', name: 'Portugal', shortName: 'POR', country: 'Portugal', city: 'Lisbon', stadiumName: 'Estadio Atlantico', capacity: 65000, leagueId: 'cup_world', category: 'national', rep: 87, primary: '#991B1B', secondary: '#15803D', accent: '#FACC15', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_sau', name: 'Saudi Arabia', shortName: 'KSA', country: 'Saudi Arabia', city: 'Riyadh', stadiumName: 'King Fahd International Stadium', capacity: 68752, leagueId: 'cup_world', category: 'national', rep: 83, primary: '#166534', secondary: '#FFFFFF', accent: '#15803D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_irq', name: 'Iraq', shortName: 'IRQ', country: 'Iraq', city: 'Basra', stadiumName: 'Basra International Stadium', capacity: 65000, leagueId: 'cup_world', category: 'national', rep: 76, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Counterattack' },
  { id: 'nat_omn', name: 'Oman', shortName: 'OMA', country: 'Oman', city: 'Muscat', stadiumName: 'Sultan Qaboos Sports Complex', capacity: 34000, leagueId: 'cup_world', category: 'national', rep: 72, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_kuw', name: 'Kuwait', shortName: 'KUW', country: 'Kuwait', city: 'Kuwait City', stadiumName: 'Jaber Al-Ahmad International Stadium', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 71, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_uae', name: 'United Arab Emirates', shortName: 'UAE', country: 'United Arab Emirates', city: 'Abu Dhabi', stadiumName: 'Zayed Sports City Stadium', capacity: 43000, leagueId: 'cup_world', category: 'national', rep: 78, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'nat_qat', name: 'Qatar', shortName: 'QAT', country: 'Qatar', city: 'Doha', stadiumName: 'Lusail Stadium', capacity: 88966, leagueId: 'cup_world', category: 'national', rep: 79, primary: '#7C2D4F', secondary: '#FFFFFF', accent: '#7C2D4F', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_bhr', name: 'Bahrain', shortName: 'BHR', country: 'Bahrain', city: 'Riffa', stadiumName: 'Bahrain National Stadium', capacity: 24000, leagueId: 'cup_world', category: 'national', rep: 72, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_yem', name: 'Yemen', shortName: 'YEM', country: 'Yemen', city: "Sana'a", stadiumName: 'Althawra Sports City Stadium', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_qat_u23', name: 'Qatar U23', shortName: 'QAT U23', country: 'Qatar', city: 'Doha', stadiumName: 'Lusail Stadium', capacity: 88966, leagueId: 'cup_world', category: 'national', rep: 72, primary: '#7C2D4F', secondary: '#FFFFFF', accent: '#7C2D4F', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_sau_u23', name: 'Saudi Arabia U23', shortName: 'KSA U23', country: 'Saudi Arabia', city: 'Riyadh', stadiumName: 'King Fahd International Stadium', capacity: 68752, leagueId: 'cup_world', category: 'national', rep: 74, primary: '#166534', secondary: '#FFFFFF', accent: '#15803D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_bhr_u23', name: 'Bahrain U23', shortName: 'BHR U23', country: 'Bahrain', city: 'Riffa', stadiumName: 'Bahrain National Stadium', capacity: 24000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_kuw_u23', name: 'Kuwait U23', shortName: 'KUW U23', country: 'Kuwait', city: 'Kuwait City', stadiumName: 'Jaber Al-Ahmad International Stadium', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_irq_u23', name: 'Iraq U23', shortName: 'IRQ U23', country: 'Iraq', city: 'Basra', stadiumName: 'Basra International Stadium', capacity: 65000, leagueId: 'cup_world', category: 'national', rep: 69, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Counterattack' },
  { id: 'nat_uae_u23', name: 'United Arab Emirates U23', shortName: 'UAE U23', country: 'United Arab Emirates', city: 'Abu Dhabi', stadiumName: 'Zayed Sports City Stadium', capacity: 43000, leagueId: 'cup_world', category: 'national', rep: 69, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'nat_omn_u23', name: 'Oman U23', shortName: 'OMA U23', country: 'Oman', city: 'Muscat', stadiumName: 'Sultan Qaboos Sports Complex', capacity: 34000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_yem_u23', name: 'Yemen U23', shortName: 'YEM U23', country: 'Yemen', city: "Sana'a", stadiumName: 'Althawra Sports City Stadium', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 58, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_sau_u20', name: 'Saudi Arabia U20', shortName: 'KSA U20', country: 'Saudi Arabia', city: 'Riyadh', stadiumName: 'King Fahd International Stadium', capacity: 68752, leagueId: 'cup_world', category: 'national', rep: 71, primary: '#166534', secondary: '#FFFFFF', accent: '#15803D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_qat_u20', name: 'Qatar U20', shortName: 'QAT U20', country: 'Qatar', city: 'Doha', stadiumName: 'Lusail Stadium', capacity: 88966, leagueId: 'cup_world', category: 'national', rep: 68, primary: '#7C2D4F', secondary: '#FFFFFF', accent: '#7C2D4F', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_kuw_u20', name: 'Kuwait U20', shortName: 'KUW U20', country: 'Kuwait', city: 'Kuwait City', stadiumName: 'Jaber Al-Ahmad International Stadium', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 62, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_yem_u20', name: 'Yemen U20', shortName: 'YEM U20', country: 'Yemen', city: "Sana'a", stadiumName: 'Althawra Sports City Stadium', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 55, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_omn_u20', name: 'Oman U20', shortName: 'OMA U20', country: 'Oman', city: 'Muscat', stadiumName: 'Sultan Qaboos Sports Complex', capacity: 34000, leagueId: 'cup_world', category: 'national', rep: 61, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_irq_u20', name: 'Iraq U20', shortName: 'IRQ U20', country: 'Iraq', city: 'Basra', stadiumName: 'Basra International Stadium', capacity: 65000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#166534', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Counterattack' },
  { id: 'nat_bhr_u20', name: 'Bahrain U20', shortName: 'BHR U20', country: 'Bahrain', city: 'Riffa', stadiumName: 'Bahrain National Stadium', capacity: 24000, leagueId: 'cup_world', category: 'national', rep: 60, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_egy_u20', name: 'Egypt U20', shortName: 'EGY U20', country: 'Egypt', city: 'Cairo', stadiumName: 'Cairo International Stadium', capacity: 75000, leagueId: 'cup_world', category: 'national', rep: 70, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_est', name: 'Estonia', shortName: 'EST', country: 'Estonia', city: 'Tallinn', stadiumName: 'A. Le Coq Arena', capacity: 14336, leagueId: 'cup_world', category: 'national', rep: 76, primary: '#1D4ED8', secondary: '#000000', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_lat', name: 'Latvia', shortName: 'LVA', country: 'Latvia', city: 'Riga', stadiumName: 'Daugava Stadium', capacity: 10461, leagueId: 'cup_world', category: 'national', rep: 73, primary: '#9E1B34', secondary: '#FFFFFF', accent: '#9E1B34', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_ltu', name: 'Lithuania', shortName: 'LTU', country: 'Lithuania', city: 'Kaunas', stadiumName: 'Darius and Girėnas Stadium', capacity: 15026, leagueId: 'cup_world', category: 'national', rep: 71, primary: '#FDB913', secondary: '#006A44', accent: '#C1272D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_fro', name: 'Faroe Islands', shortName: 'FRO', country: 'Faroe Islands', city: 'Tórshavn', stadiumName: 'Tórsvøllur', capacity: 6000, leagueId: 'cup_world', category: 'national', rep: 70, primary: '#FFFFFF', secondary: '#005EB8', accent: '#D71920', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_est_u19', name: 'Estonia U19', shortName: 'EST U19', country: 'Estonia', city: 'Tallinn', stadiumName: 'A. Le Coq Arena', capacity: 14336, leagueId: 'cup_world', category: 'national', rep: 58, primary: '#1D4ED8', secondary: '#000000', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_lat_u19', name: 'Latvia U19', shortName: 'LVA U19', country: 'Latvia', city: 'Riga', stadiumName: 'Daugava Stadium', capacity: 10461, leagueId: 'cup_world', category: 'national', rep: 56, primary: '#9E1B34', secondary: '#FFFFFF', accent: '#9E1B34', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_ltu_u19', name: 'Lithuania U19', shortName: 'LTU U19', country: 'Lithuania', city: 'Kaunas', stadiumName: 'Darius and Girėnas Stadium', capacity: 15026, leagueId: 'cup_world', category: 'national', rep: 55, primary: '#FDB913', secondary: '#006A44', accent: '#C1272D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_est_u21', name: 'Estonia U21', shortName: 'EST U21', country: 'Estonia', city: 'Tallinn', stadiumName: 'A. Le Coq Arena', capacity: 14336, leagueId: 'cup_world', category: 'national', rep: 63, primary: '#1D4ED8', secondary: '#000000', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_lat_u21', name: 'Latvia U21', shortName: 'LVA U21', country: 'Latvia', city: 'Riga', stadiumName: 'Daugava Stadium', capacity: 10461, leagueId: 'cup_world', category: 'national', rep: 61, primary: '#9E1B34', secondary: '#FFFFFF', accent: '#9E1B34', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_ltu_u21', name: 'Lithuania U21', shortName: 'LTU U21', country: 'Lithuania', city: 'Kaunas', stadiumName: 'Darius and Girėnas Stadium', capacity: 15026, leagueId: 'cup_world', category: 'national', rep: 59, primary: '#FDB913', secondary: '#006A44', accent: '#C1272D', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_idn_u23', name: 'Indonesia U23', shortName: 'IDN U23', country: 'Indonesia', city: 'Jakarta', stadiumName: 'Gelora Bung Karno Stadium', capacity: 77193, leagueId: 'cup_world', category: 'national', rep: 72, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_mys_u23', name: 'Malaysia U23', shortName: 'MAS U23', country: 'Malaysia', city: 'Kuala Lumpur', stadiumName: 'Bukit Jalil National Stadium', capacity: 87411, leagueId: 'cup_world', category: 'national', rep: 69, primary: '#FACC15', secondary: '#000000', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_phl_u23', name: 'Philippines U23', shortName: 'PHI U23', country: 'Philippines', city: 'Manila', stadiumName: 'Rizal Memorial Stadium', capacity: 12000, leagueId: 'cup_world', category: 'national', rep: 64, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Direct Football' },
  { id: 'nat_brn_u23', name: 'Brunei U23', shortName: 'BRU U23', country: 'Brunei', city: 'Bandar Seri Begawan', stadiumName: 'Hassanal Bolkiah National Stadium', capacity: 28000, leagueId: 'cup_world', category: 'national', rep: 55, primary: '#FACC15', secondary: '#000000', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_vie_u23', name: 'Vietnam U23', shortName: 'VIE U23', country: 'Vietnam', city: 'Hanoi', stadiumName: 'My Dinh National Stadium', capacity: 40192, leagueId: 'cup_world', category: 'national', rep: 75, primary: '#DC2626', secondary: '#FACC15', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_khm_u23', name: 'Cambodia U23', shortName: 'CAM U23', country: 'Cambodia', city: 'Phnom Penh', stadiumName: 'Morodok Techo National Stadium', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 58, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_lao_u23', name: 'Laos U23', shortName: 'LAO U23', country: 'Laos', city: 'Vientiane', stadiumName: 'New Laos National Stadium', capacity: 25000, leagueId: 'cup_world', category: 'national', rep: 55, primary: '#DC2626', secondary: '#1D4ED8', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_tha_u23', name: 'Thailand U23', shortName: 'THA U23', country: 'Thailand', city: 'Bangkok', stadiumName: 'Rajamangala National Stadium', capacity: 49722, leagueId: 'cup_world', category: 'national', rep: 75, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_mmr_u23', name: 'Myanmar U23', shortName: 'MYA U23', country: 'Myanmar', city: 'Yangon', stadiumName: 'Thuwunna Stadium', capacity: 32000, leagueId: 'cup_world', category: 'national', rep: 61, primary: '#FACC15', secondary: '#16A34A', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_tls_u23', name: 'Timor-Leste U23', shortName: 'TLS U23', country: 'Timor-Leste', city: 'Dili', stadiumName: 'Estadio Municipal de Dili', capacity: 5000, leagueId: 'cup_world', category: 'national', rep: 53, primary: '#DC2626', secondary: '#FACC15', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_idn_u19', name: 'Indonesia U19', shortName: 'IDN U19', country: 'Indonesia', city: 'Jakarta', stadiumName: 'Gelora Bung Karno Stadium', capacity: 77193, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_tls_u19', name: 'Timor-Leste U19', shortName: 'TLS U19', country: 'Timor-Leste', city: 'Dili', stadiumName: 'Estadio Municipal de Dili', capacity: 5000, leagueId: 'cup_world', category: 'national', rep: 48, primary: '#DC2626', secondary: '#FACC15', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_mmr_u19', name: 'Myanmar U19', shortName: 'MYA U19', country: 'Myanmar', city: 'Yangon', stadiumName: 'Thuwunna Stadium', capacity: 32000, leagueId: 'cup_world', category: 'national', rep: 52, primary: '#FACC15', secondary: '#16A34A', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_vie_u19', name: 'Vietnam U19', shortName: 'VIE U19', country: 'Vietnam', city: 'Hanoi', stadiumName: 'My Dinh National Stadium', capacity: 40192, leagueId: 'cup_world', category: 'national', rep: 66, primary: '#DC2626', secondary: '#FACC15', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_tha_u19', name: 'Thailand U19', shortName: 'THA U19', country: 'Thailand', city: 'Bangkok', stadiumName: 'Rajamangala National Stadium', capacity: 49722, leagueId: 'cup_world', category: 'national', rep: 66, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_mys_u19', name: 'Malaysia U19', shortName: 'MAS U19', country: 'Malaysia', city: 'Kuala Lumpur', stadiumName: 'Bukit Jalil National Stadium', capacity: 87411, leagueId: 'cup_world', category: 'national', rep: 61, primary: '#FACC15', secondary: '#000000', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_sgp_u19', name: 'Singapore U19', shortName: 'SGP U19', country: 'Singapore', city: 'Singapore', stadiumName: 'National Stadium', capacity: 55000, leagueId: 'cup_world', category: 'national', rep: 60, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_brn_u19', name: 'Brunei U19', shortName: 'BRU U19', country: 'Brunei', city: 'Bandar Seri Begawan', stadiumName: 'Hassanal Bolkiah National Stadium', capacity: 28000, leagueId: 'cup_world', category: 'national', rep: 48, primary: '#FACC15', secondary: '#000000', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_aus_u19', name: 'Australia U19', shortName: 'AUS U19', country: 'Australia', city: 'Sydney', stadiumName: 'Stadium Australia', capacity: 83500, leagueId: 'cup_world', category: 'national', rep: 77, primary: '#16A34A', secondary: '#FACC15', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'High Press' },
  { id: 'nat_khm_u19', name: 'Cambodia U19', shortName: 'CAM U19', country: 'Cambodia', city: 'Phnom Penh', stadiumName: 'Morodok Techo National Stadium', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 50, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_phl_u19', name: 'Philippines U19', shortName: 'PHI U19', country: 'Philippines', city: 'Manila', stadiumName: 'Rizal Memorial Stadium', capacity: 12000, leagueId: 'cup_world', category: 'national', rep: 52, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Direct Football' },
  { id: 'nat_afg_u20', name: 'Afghanistan U20', shortName: 'AFG U20', country: 'Afghanistan', city: 'Kabul', stadiumName: 'National Stadium', capacity: 25000, leagueId: 'cup_world', category: 'national', rep: 54, primary: '#000000', secondary: '#DC2626', accent: '#16A34A', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_kgz_u20', name: 'Kyrgyzstan U20', shortName: 'KGZ U20', country: 'Kyrgyzstan', city: 'Bishkek', stadiumName: 'Dolen Omurzakov Stadium', capacity: 23000, leagueId: 'cup_world', category: 'national', rep: 59, primary: '#DC2626', secondary: '#FACC15', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_tjk_u20', name: 'Tajikistan U20', shortName: 'TJK U20', country: 'Tajikistan', city: 'Dushanbe', stadiumName: 'Central Republican Stadium', capacity: 24000, leagueId: 'cup_world', category: 'national', rep: 60, primary: '#DC2626', secondary: '#FFFFFF', accent: '#16A34A', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_tkm_u20', name: 'Turkmenistan U20', shortName: 'TKM U20', country: 'Turkmenistan', city: 'Ashgabat', stadiumName: 'Ashgabat Stadium', capacity: 45000, leagueId: 'cup_world', category: 'national', rep: 57, primary: '#16A34A', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_uzb_u20', name: 'Uzbekistan U20', shortName: 'UZB U20', country: 'Uzbekistan', city: 'Tashkent', stadiumName: 'Pakhtakor Central Stadium', capacity: 35000, leagueId: 'cup_world', category: 'national', rep: 69, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#16A34A', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_chl_u23', name: 'Chile U23', shortName: 'CHI U23', country: 'Chile', city: 'Santiago', stadiumName: 'Estadio Nacional Julio Martínez Prádanos', capacity: 48000, leagueId: 'cup_world', category: 'national', rep: 76, primary: '#DC2626', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_mex_u23', name: 'Mexico U23', shortName: 'MEX U23', country: 'Mexico', city: 'Mexico City', stadiumName: 'Estadio Azteca', capacity: 87000, leagueId: 'cup_world', category: 'national', rep: 78, primary: '#16A34A', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_uru_u23', name: 'Uruguay U23', shortName: 'URU U23', country: 'Uruguay', city: 'Montevideo', stadiumName: 'Estadio Centenario', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 77, primary: '#7DD3FC', secondary: '#FFFFFF', accent: '#000000', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Direct Football' },
  { id: 'nat_dom_u23', name: 'Dominican Republic U23', shortName: 'DOM U23', country: 'Dominican Republic', city: 'Santo Domingo', stadiumName: 'Estadio Olímpico Félix Sánchez', capacity: 27000, leagueId: 'cup_world', category: 'national', rep: 62, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'cross', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_bra_u23', name: 'Brazil U23', shortName: 'BRA U23', country: 'Brazil', city: 'Rio de Janeiro', stadiumName: 'Maracanã', capacity: 78838, leagueId: 'cup_world', category: 'national', rep: 88, primary: '#16A34A', secondary: '#FACC15', accent: '#1D4ED8', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_usa_u23', name: 'United States U23', shortName: 'USA U23', country: 'United States', city: 'Chicago', stadiumName: 'Soldier Field', capacity: 61500, leagueId: 'cup_world', category: 'national', rep: 78, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'High Press' },
  { id: 'nat_col_u23', name: 'Colombia U23', shortName: 'COL U23', country: 'Colombia', city: 'Bogotá', stadiumName: 'Estadio El Campín', capacity: 36343, leagueId: 'cup_world', category: 'national', rep: 76, primary: '#FACC15', secondary: '#1D4ED8', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'nat_hon_u23', name: 'Honduras U23', shortName: 'HON U23', country: 'Honduras', city: 'San Pedro Sula', stadiumName: 'Estadio Olímpico Metropolitano', capacity: 37000, leagueId: 'cup_world', category: 'national', rep: 64, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_gua_u21', name: 'Guatemala U21', shortName: 'GUA U21', country: 'Guatemala', city: 'Guatemala City', stadiumName: 'Estadio Doroteo Guamuch Flores', capacity: 26000, leagueId: 'cup_world', category: 'national', rep: 63, primary: '#60A5FA', secondary: '#FFFFFF', accent: '#60A5FA', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_slv_u21', name: 'El Salvador U21', shortName: 'SLV U21', country: 'El Salvador', city: 'San Salvador', stadiumName: 'Estadio Cuscatlán', capacity: 45000, leagueId: 'cup_world', category: 'national', rep: 61, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_nic_u21', name: 'Nicaragua U21', shortName: 'NCA U21', country: 'Nicaragua', city: 'Managua', stadiumName: 'Estadio Nacional de Fútbol', capacity: 15000, leagueId: 'cup_world', category: 'national', rep: 54, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_pan_u21', name: 'Panama U21', shortName: 'PAN U21', country: 'Panama', city: 'Panama City', stadiumName: 'Estadio Rommel Fernández', capacity: 32000, leagueId: 'cup_world', category: 'national', rep: 67, primary: '#FFFFFF', secondary: '#DC2626', accent: '#1D4ED8', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_crc_u21', name: 'Costa Rica U21', shortName: 'CRC U21', country: 'Costa Rica', city: 'San José', stadiumName: 'Estadio Nacional de Costa Rica', capacity: 35000, leagueId: 'cup_world', category: 'national', rep: 70, primary: '#DC2626', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_hon_u21', name: 'Honduras U21', shortName: 'HON U21', country: 'Honduras', city: 'San Pedro Sula', stadiumName: 'Estadio Olímpico Metropolitano', capacity: 37000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_mex_u21', name: 'Mexico U21', shortName: 'MEX U21', country: 'Mexico', city: 'Mexico City', stadiumName: 'Estadio Azteca', capacity: 87000, leagueId: 'cup_world', category: 'national', rep: 78, primary: '#16A34A', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_dom_u21', name: 'Dominican Republic U21', shortName: 'DOM U21', country: 'Dominican Republic', city: 'Santo Domingo', stadiumName: 'Estadio Olímpico Félix Sánchez', capacity: 27000, leagueId: 'cup_world', category: 'national', rep: 62, primary: '#1D4ED8', secondary: '#DC2626', accent: '#FFFFFF', pattern: 'cross', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_ven_u21', name: 'Venezuela U21', shortName: 'VEN U21', country: 'Venezuela', city: 'Caracas', stadiumName: 'Estadio Olímpico de la UCV', capacity: 24000, leagueId: 'cup_world', category: 'national', rep: 70, primary: '#FACC15', secondary: '#1D4ED8', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_cub_u21', name: 'Cuba U21', shortName: 'CUB U21', country: 'Cuba', city: 'Havana', stadiumName: 'Estadio Pedro Marrero', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 59, primary: '#DC2626', secondary: '#FFFFFF', accent: '#1D4ED8', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_col_u21', name: 'Colombia U21', shortName: 'COL U21', country: 'Colombia', city: 'Bogotá', stadiumName: 'Estadio El Campín', capacity: 36343, leagueId: 'cup_world', category: 'national', rep: 74, primary: '#FACC15', secondary: '#1D4ED8', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-2-3-1', preset: 'Possession' },
  { id: 'nat_lbn_u23', name: 'Lebanon U23', shortName: 'LBN U23', country: 'Lebanon', city: 'Beirut', stadiumName: 'Camille Chamoun Sports City Stadium', capacity: 49500, leagueId: 'cup_world', category: 'national', rep: 62, primary: '#DC2626', secondary: '#FFFFFF', accent: '#16A34A', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_syr_u23', name: 'Syria U23', shortName: 'SYR U23', country: 'Syria', city: 'Damascus', stadiumName: 'Abbasiyyin Stadium', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 63, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_jor_u23', name: 'Jordan U23', shortName: 'JOR U23', country: 'Jordan', city: 'Amman', stadiumName: 'Amman International Stadium', capacity: 17619, leagueId: 'cup_world', category: 'national', rep: 67, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_syr', name: 'Syria', shortName: 'SYR', country: 'Syria', city: 'Damascus', stadiumName: 'Abbasiyyin Stadium', capacity: 30000, leagueId: 'cup_world', category: 'national', rep: 67, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_tun', name: 'Tunisia', shortName: 'TUN', country: 'Tunisia', city: 'Tunis', stadiumName: 'Stade Olympique de Radès', capacity: 60000, leagueId: 'cup_world', category: 'national', rep: 80, primary: '#DC2626', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_pal', name: 'Palestine', shortName: 'PLE', country: 'Palestine', city: 'Ramallah', stadiumName: 'Faisal Al-Husseini International Stadium', capacity: 12500, leagueId: 'cup_world', category: 'national', rep: 67, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_mar', name: 'Morocco', shortName: 'MAR', country: 'Morocco', city: 'Rabat', stadiumName: 'Prince Moulay Abdellah Stadium', capacity: 69000, leagueId: 'cup_world', category: 'national', rep: 88, primary: '#DC2626', secondary: '#166534', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_com', name: 'Comoros', shortName: 'COM', country: 'Comoros', city: 'Moroni', stadiumName: 'Stade de Moroni', capacity: 10000, leagueId: 'cup_world', category: 'national', rep: 63, primary: '#16A34A', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_egy', name: 'Egypt', shortName: 'EGY', country: 'Egypt', city: 'Cairo', stadiumName: 'Cairo International Stadium', capacity: 75000, leagueId: 'cup_world', category: 'national', rep: 83, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'stripes', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_jor', name: 'Jordan', shortName: 'JOR', country: 'Jordan', city: 'Amman', stadiumName: 'Amman International Stadium', capacity: 17619, leagueId: 'cup_world', category: 'national', rep: 77, primary: '#DC2626', secondary: '#FFFFFF', accent: '#166534', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_alg', name: 'Algeria', shortName: 'ALG', country: 'Algeria', city: 'Algiers', stadiumName: 'Nelson Mandela Stadium', capacity: 40000, leagueId: 'cup_world', category: 'national', rep: 84, primary: '#16A34A', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_sdn', name: 'Sudan', shortName: 'SDN', country: 'Sudan', city: 'Omdurman', stadiumName: 'Al-Hilal Stadium', capacity: 35000, leagueId: 'cup_world', category: 'national', rep: 65, primary: '#DC2626', secondary: '#FFFFFF', accent: '#000000', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_mad', name: 'Madagascar', shortName: 'MAD', country: 'Madagascar', city: 'Antananarivo', stadiumName: 'Stade Barea', capacity: 40880, leagueId: 'cup_world', category: 'national', rep: 64, primary: '#DC2626', secondary: '#16A34A', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_mri', name: 'Mauritius', shortName: 'MRI', country: 'Mauritius', city: 'Port Louis', stadiumName: 'Stade Anjalay', capacity: 18000, leagueId: 'cup_world', category: 'national', rep: 60, primary: '#DC2626', secondary: '#1D4ED8', accent: '#FACC15', pattern: 'cross', budget: 0, wage: 0, formation: '4-4-2', preset: 'Direct Football' },
  { id: 'nat_sey', name: 'Seychelles', shortName: 'SEY', country: 'Seychelles', city: 'Victoria', stadiumName: 'Stade Linite', capacity: 10000, leagueId: 'cup_world', category: 'national', rep: 54, primary: '#1D4ED8', secondary: '#FACC15', accent: '#16A34A', pattern: 'stripes', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  { id: 'nat_reu', name: 'Réunion', shortName: 'REU', country: 'Réunion', city: 'Saint-Denis', stadiumName: 'Stade Jean-Ivoula', capacity: 12000, leagueId: 'cup_world', category: 'national', rep: 64, primary: '#1D4ED8', secondary: '#FACC15', accent: '#FFFFFF', pattern: 'halves', budget: 0, wage: 0, formation: '4-3-3', preset: 'Possession' },
  { id: 'nat_myt', name: 'Mayotte', shortName: 'MYT', country: 'Mayotte', city: 'Mamoudzou', stadiumName: 'Stade de Cavani', capacity: 4000, leagueId: 'cup_world', category: 'national', rep: 52, primary: '#1D4ED8', secondary: '#FFFFFF', accent: '#DC2626', pattern: 'halves', budget: 0, wage: 0, formation: '4-4-2', preset: 'Counterattack' },
  ...REAL_EPL_CLUB_TEMPLATES,
  ...REAL_CHAMPIONSHIP_CLUB_TEMPLATES,
  ...REAL_EUROPE_LEAGUES.flatMap((league) => league.clubs),
  ...REAL_ZAMBIA_LEAGUES.flatMap((league) => league.clubs),
  ...FM27_IMPORTED_CLUB_TEMPLATES,
];

export const FIRST_NAMES_BY_REGION: Record<ScoutRegion, string[]> = {
  Europe: ['Liam', 'Noah', 'Oliver', 'Mateo', 'Lucas', 'Julian', 'Lukas', 'Marco', 'Lorenzo', 'Hugo', 'Theo', 'Arthur', 'Callum', 'Kieran', 'Finn', 'Emil', 'Soren', 'Henrik', 'Tomas', 'Piotr', 'Milan', 'Luka', 'Niklas', 'Benoit', 'Alvaro', 'Pablo', 'Diego', 'Federico', 'Matteo', 'Joao', 'Diogo', 'Rafael'],
  'South America': ['Gabriel', 'Thiago', 'Vinicius', 'Matheus', 'Caio', 'Bruno', 'Enzo', 'Lautaro', 'Facundo', 'Julian', 'Tomas', 'Rodrigo', 'Federico', 'Darwin', 'Luis', 'Camilo', 'Santiago', 'Nicolas', 'Felipe', 'Gustavo', 'Ramiro', 'Agustin'],
  Africa: ['Ibrahim', 'Moussa', 'Youssef', 'Tariq', 'Samuel', 'Kwame', 'Kofi', 'Sadio', 'Amadou', 'Ismaila', 'Pape', 'Chidi', 'Tunde', 'Victor', 'Achraf', 'Hakim', 'Denis', 'Franck', 'Wilfried', 'Ezekiel', 'Joseph', 'Benson'],
  Asia: ['Haruto', 'Ren', 'Daiki', 'Kaoru', 'Takumi', 'Min-jun', 'Seo-jun', 'Heung', 'Ji-hoon', 'Wei', 'Jun', 'Arjun', 'Rohan', 'Ali', 'Reza', 'Saeed', 'Omar', 'Kenji', 'Yuto', 'Hiroshi'],
  'North America': ['Tyler', 'Weston', 'Christian', 'Gio', 'Brenden', 'Caleb', 'Jordan', 'Marcus', 'Ethan', 'Mason', 'Alphonso', 'Jonathan', 'Tajon', 'Carlos', 'Hirving', 'Raul', 'Erick', 'Luis', 'Devon', 'Leon'],
  Oceania: ['Jack', 'Lachlan', 'Mitchell', 'Harry', 'Riley', 'Chris', 'Callum', 'Sarpreet', 'Matthew', 'Connor', 'Toby', 'Dylan', 'Owen', 'Sam'],
};

export const LAST_NAMES_BY_REGION: Record<ScoutRegion, string[]> = {
  Europe: ['Sterling', 'Bennett', 'Holloway', 'Mercer', 'Gallagher', 'Okafor', 'Fletcher', 'Bramwell', 'Moreno', 'Navarro', 'Delgado', 'Serrano', 'Castillo', 'Vargas', 'Weber', 'Richter', 'Hoffmann', 'Keller', 'Vogel', 'Brandt', 'Conti', 'Moretti', 'Bellini', 'Ferraro', 'Lombardi', 'Laurent', 'Chevalier', 'Moreau', 'Girard', 'Mercier', 'Ferreira', 'Mendes', 'Almeida', 'Kovacs', 'Novak', 'Lindholm'],
  'South America': ['Silva', 'Santos', 'Oliveira', 'Costa', 'Pereira', 'Rocha', 'Barbosa', 'Teixeira', 'Fernandez', 'Romero', 'Acosta', 'Molina', 'Alvarez', 'Dominguez', 'Herrera', 'Medina', 'Rojas', 'Gomez', 'Vega', 'Suarez', 'Cabrera', 'Rios'],
  Africa: ['Diallo', 'Traore', 'Konate', 'Coulibaly', 'Mensah', 'Boateng', 'Appiah', 'Ndiaye', 'Sarr', 'Gueye', 'Osei', 'Adeyemi', 'Balogun', 'Eze', 'Ndidi', 'Benali', 'Mansour', 'El-Haddad', 'Kessie', 'Bamba', 'Zungu', 'Phiri'],
  Asia: ['Tanaka', 'Sato', 'Suzuki', 'Watanabe', 'Ito', 'Nakamura', 'Kobayashi', 'Kato', 'Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Hwang', 'Patel', 'Sharma', 'Al-Mansoor', 'Karimi'],
  'North America': ['Adams', 'Brooks', 'Carter', 'Dempsey', 'Reynolds', 'Turner', 'Morris', 'Walker', 'Davies', 'David', 'Eustaquio', 'Jimenez', 'Lozano', 'Pineda', 'Chavez', 'Vazquez', 'Reyes', 'Bailey', 'Blake'],
  Oceania: ['Irvine', 'Souttar', 'Boyle', 'Duke', 'Mooy', 'Wood', 'Cacace', 'Boxall', 'Garbett', 'Reid', 'Waine', 'Singh', 'Goodwin', 'Ryan'],
};

const REGION_NATIONALITIES: Record<ScoutRegion, string[]> = {
  Europe: ['England', 'Spain', 'Germany', 'Italy', 'France', 'Portugal', 'Netherlands', 'Belgium', 'Croatia', 'Sweden', 'Denmark', 'Poland', 'Scotland', 'Ireland', 'Switzerland', 'Austria', 'Norway'],
  'South America': ['Brazil', 'Argentina', 'Uruguay', 'Colombia', 'Chile', 'Ecuador', 'Paraguay', 'Peru'],
  Africa: ['Nigeria', 'Ghana', 'Senegal', 'Morocco', 'Ivory Coast', 'Cameroon', 'Egypt', 'South Africa', 'Mali', 'Zambia', 'Algeria', 'Kenya'],
  Asia: ['Japan', 'South Korea', 'Australia', 'Iran', 'Saudi Arabia', 'Qatar', 'Iraq', 'India'],
  'North America': ['USA', 'Canada', 'Mexico', 'Jamaica', 'Costa Rica', 'Panama'],
  Oceania: ['Australia', 'New Zealand', 'Fiji'],
};

const SKIN_TONES = ['#F6D5B8', '#EAC096', '#D9A173', '#B87A4B', '#8D5524', '#5C3416'];
const HAIR_COLORS = ['#181412', '#2E221A', '#563D2D', '#8C6239', '#C8A165', '#4A2C1D'];
const PERSONALITIES: PlayerPersonality[] = [
  'Leader', 'Model Professional', 'Ambitious', 'Loyal', 'Driven', 'Temperamental', 'Team Player', 'Composed',
];

const ROLE_BY_POS: Record<Position, string[]> = {
  GK: ['Sweeper Keeper', 'Shot Stopper', 'Commanding Keeper'],
  CB: ['Ball-Playing CB', 'Stopper', 'Covering Defender'],
  LB: ['Attacking Full Back', 'Wing Back', 'Inverted Full Back'],
  RB: ['Attacking Full Back', 'Wing Back', 'No-Nonsense FB'],
  LWB: ['Complete Wing Back', 'Overlap Specialist'],
  RWB: ['Complete Wing Back', 'Overlap Specialist'],
  CDM: ['Deep Playmaker', 'Anchor Man', 'Destroyer'],
  CM: ['Box-to-Box', 'Mezzala', 'Central Playmaker'],
  CAM: ['Classic Number 10', 'Shadow Striker', 'Advanced Playmaker'],
  LM: ['Wide Playmaker', 'Touchline Winger'],
  RM: ['Wide Playmaker', 'Touchline Winger'],
  LW: ['Inside Forward', 'Inverted Winger', 'Direct Winger'],
  RW: ['Inside Forward', 'Inverted Winger', 'Direct Winger'],
  CF: ['False Nine', 'Second Striker'],
  ST: ['Complete Forward', 'Poacher', 'Target Forward', 'Pressing Forward'],
};

export function regionForCountry(country: string): ScoutRegion {
  if (['Brazil', 'Argentina', 'Uruguay', 'Colombia', 'Chile', 'Ecuador', 'Paraguay', 'Peru'].includes(country)) return 'South America';
  if (['Nigeria', 'Ghana', 'Senegal', 'Morocco', 'Ivory Coast', 'Cameroon', 'Egypt', 'South Africa', 'Mali', 'Zambia', 'Algeria', 'Kenya'].includes(country)) return 'Africa';
  if (['Japan', 'South Korea', 'Iran', 'Saudi Arabia', 'Qatar', 'Iraq', 'India'].includes(country)) return 'Asia';
  if (['USA', 'Canada', 'Mexico', 'Jamaica', 'Costa Rica', 'Panama'].includes(country)) return 'North America';
  if (['Australia', 'New Zealand', 'Fiji'].includes(country)) return 'Oceania';
  return 'Europe';
}

export function buildAttributes(pos: Position, overall: number, rng: PRNG): PlayerAttributes {
  const g = POSITION_GROUP[pos];
  const j = (base: number, spread = 7) => clamp(Math.round(base + rng.int(-spread, spread)), 22, 99);
  const o = overall;

  if (g === 'GK') {
    return {
      finishing: j(26, 6), shotPower: j(52, 8), longShots: j(24, 5), positioning: j(30, 6), volleys: j(24, 5), penalties: j(28, 6),
      shortPassing: j(o - 14, 7), longPassing: j(o - 8, 8), vision: j(o - 16, 7), crossing: j(28, 5), curve: j(32, 6),
      tackling: j(28, 5), marking: j(26, 5), interceptions: j(34, 6), defensiveAwareness: j(36, 6), heading: j(32, 6),
      pace: j(48, 8), acceleration: j(50, 8), strength: j(o - 6, 7), stamina: j(58, 8), jumping: j(o - 2, 7), agility: j(o - 4, 7),
      ballControl: j(o - 16, 7), dribbling: j(38, 8), firstTouch: j(o - 15, 7), balance: j(58, 8), weakFoot: rng.int(2, 3),
      reflexes: j(o + 2, 5), diving: j(o + 1, 5), handling: j(o, 5), gkPositioning: j(o + 1, 5), kicking: j(o - 3, 7), aerialAbility: j(o - 1, 6),
    };
  }

  const isWide = ['LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'LWB', 'RWB'].includes(pos);
  const isCB = pos === 'CB';
  const isCDM = pos === 'CDM';
  const isCAM = pos === 'CAM';

  const atkBias = g === 'FWD' ? 4 : isCAM ? 0 : g === 'MID' ? -9 : isCB ? -26 : -18;
  const pasBias = g === 'MID' ? 4 : isCAM ? 6 : g === 'FWD' ? -5 : isCB ? -10 : -4;
  const defBias = g === 'DEF' ? (isCB ? 5 : 1) : isCDM ? 3 : g === 'MID' ? -10 : -32;
  const pacBias = isWide || pos === 'ST' ? 6 : isCB ? -7 : 0;
  const strBias = isCB || pos === 'ST' || isCDM ? 5 : isWide ? -7 : -1;
  const tecBias = g === 'FWD' || isCAM || isWide ? 4 : isCB ? -12 : 1;

  return {
    finishing: j(o + atkBias + (pos === 'ST' ? 3 : 0), 6),
    shotPower: j(o + atkBias + 4, 7),
    longShots: j(o + atkBias + (g === 'MID' ? 6 : 0), 7),
    positioning: j(o + atkBias + 3, 6),
    volleys: j(o + atkBias - 2, 8),
    penalties: j(o + atkBias + 1, 8),
    shortPassing: j(o + pasBias + 4, 5),
    longPassing: j(o + pasBias, 7),
    vision: j(o + pasBias + (isCAM ? 4 : 0), 6),
    crossing: j(o + pasBias + (isWide ? 8 : -8), 7),
    curve: j(o + pasBias + (isWide || isCAM ? 5 : -4), 7),
    tackling: j(o + defBias + 2, 6),
    marking: j(o + defBias + 1, 6),
    interceptions: j(o + defBias + 2, 6),
    defensiveAwareness: j(o + defBias + 2, 6),
    heading: j(o + (isCB || pos === 'ST' ? 5 : -10), 7),
    pace: j(o + pacBias, 7),
    acceleration: j(o + pacBias + 1, 7),
    strength: j(o + strBias, 7),
    stamina: j(o + (g === 'MID' ? 5 : 1), 6),
    jumping: j(o + (isCB || pos === 'ST' ? 4 : -4), 7),
    agility: j(o + (isWide || isCAM ? 5 : isCB ? -10 : 0), 7),
    ballControl: j(o + tecBias + 3, 5),
    dribbling: j(o + tecBias + (isWide ? 4 : 0), 6),
    firstTouch: j(o + tecBias + 2, 5),
    balance: j(o + (isWide || isCAM ? 3 : -4), 7),
    weakFoot: rng.int(2, 5),
    reflexes: j(22, 4), diving: j(20, 4), handling: j(20, 4), gkPositioning: j(22, 4), kicking: j(30, 5), aerialAbility: j(24, 5),
  };
}

export function computeMarketValue(overall: number, potential: number, age: number): number {
  const base = Math.pow(Math.max(1, overall - 52), 2.85) * 1450;
  const potBonus = Math.max(0, potential - overall) * Math.pow(Math.max(1, potential - 58), 2.1) * 520;
  let ageMult = 1.0;
  if (age <= 20) ageMult = 1.35;
  else if (age <= 24) ageMult = 1.25;
  else if (age <= 28) ageMult = 1.05;
  else if (age <= 31) ageMult = 0.72;
  else if (age <= 34) ageMult = 0.42;
  else ageMult = 0.22;
  const raw = (base + potBonus) * ageMult;
  return Math.max(250_000, Math.round(raw / 50_000) * 50_000);
}

export function computeWeeklyWage(overall: number, age: number): number {
  const base = Math.pow(Math.max(1, overall - 54), 2.45) * 28;
  const ageMult = age < 20 ? 0.45 : age < 23 ? 0.75 : age > 32 ? 0.85 : 1.05;
  return Math.max(3_000, Math.round((base * ageMult) / 500) * 500);
}

export function generatePlayer(
  id: string,
  pos: Position,
  targetOvr: number,
  clubCountry: string,
  clubId: string | null,
  jerseyNumber: number,
  rng: PRNG,
  forcedRegion?: ScoutRegion,
  forcedAge?: number
): Player {
  const foreign = !forcedRegion && rng.chance(0.46);
  const region: ScoutRegion = forcedRegion
    ? forcedRegion
    : foreign
      ? rng.pick(['Europe', 'Europe', 'Europe', 'South America', 'South America', 'Africa', 'Africa', 'Asia', 'North America'])
      : regionForCountry(clubCountry);
  const nationality = forcedRegion || foreign ? rng.pick(REGION_NATIONALITIES[region]) : clubCountry;
  const firstName = rng.pick(FIRST_NAMES_BY_REGION[region]);
  const lastName = rng.pick(LAST_NAMES_BY_REGION[region]);
  const age = forcedAge ?? clamp(Math.round(rng.float(17.5, 34.5) - (rng.chance(0.25) ? 2 : 0)), 17, 37);
  const overall = clamp(Math.round(targetOvr), 56, 94);
  const maxGrowth = age <= 20 ? rng.int(7, 17) : age <= 23 ? rng.int(3, 10) : age <= 26 ? rng.int(0, 4) : 0;
  const potential = clamp(overall + maxGrowth, overall, 96);
  const attributes = buildAttributes(pos, overall, rng);
  const skinIdx = region === 'Africa' ? rng.int(3, 5) : region === 'South America' ? rng.int(1, 4) : region === 'Asia' ? rng.int(0, 2) : rng.int(0, 3);
  const hairIdx = region === 'Africa' || region === 'Asia' ? rng.int(0, 1) : rng.int(0, HAIR_COLORS.length - 1);
  const group = POSITION_GROUP[pos];
  const defaultPlan: TrainingCategory =
    group === 'GK' ? 'Goalkeeping' : group === 'DEF' ? 'Defending' : group === 'MID' ? 'Passing' : 'Attacking';

  return {
    id,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    age,
    nationality,
    position: pos,
    role: rng.pick(ROLE_BY_POS[pos]),
    overall,
    potential,
    marketValue: computeMarketValue(overall, potential, age),
    wage: computeWeeklyWage(overall, age),
    contractYears: clubId ? rng.int(1, 5) : 0,
    jerseyNumber,
    fitness: rng.int(88, 100),
    sharpness: rng.int(72, 92),
    morale: rng.int(68, 86),
    form: Number(rng.float(6.3, 7.6).toFixed(1)),
    injuryDays: 0,
    personality: rng.pick(PERSONALITIES),
    skinTone: SKIN_TONES[skinIdx],
    hairColor: HAIR_COLORS[hairIdx],
    heightCm: pos === 'GK' ? rng.int(186, 200) : pos === 'CB' ? rng.int(183, 196) : rng.int(170, 190),
    attributes,
    developmentPlan: defaultPlan,
    developmentXp: rng.int(0, 65),
    transferListed: false,
    loanListed: false,
    registered: true,
    stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, ratingSum: 0, minutes: 0 },
    clubId,
  };
}

export function generateYouthPlayer(id: string, region: ScoutRegion, rng: PRNG, scoutBonus = 0): YouthPlayer {
  const nationality = rng.pick(REGION_NATIONALITIES[region]);
  const firstName = rng.pick(FIRST_NAMES_BY_REGION[region]);
  const lastName = rng.pick(LAST_NAMES_BY_REGION[region]);
  const positions: Position[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
  const pos = rng.pick(positions);
  const age = rng.int(15, 17);
  const overall = clamp(rng.int(53, 66) + Math.round(scoutBonus * 0.08), 52, 72);
  const truePotential = clamp(rng.int(72, 90) + Math.round(scoutBonus * 0.1), overall + 8, 95);
  const spread = Math.max(3, 9 - Math.floor(scoutBonus / 15));
  const skinIdx = region === 'Africa' ? rng.int(3, 5) : region === 'South America' ? rng.int(1, 4) : region === 'Asia' ? rng.int(0, 2) : rng.int(0, 3);
  const group = POSITION_GROUP[pos];
  return {
    id,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    age,
    nationality,
    region,
    position: pos,
    overall,
    potentialMin: clamp(truePotential - rng.int(2, spread), overall + 4, truePotential),
    potentialMax: clamp(truePotential + rng.int(2, spread), truePotential, 96),
    truePotential,
    personality: rng.pick(PERSONALITIES),
    skinTone: SKIN_TONES[skinIdx],
    hairColor: HAIR_COLORS[rng.int(0, 3)],
    trainingFocus: group === 'GK' ? 'Goalkeeping' : group === 'DEF' ? 'Defending' : group === 'MID' ? 'Passing' : 'Attacking',
    progress: rng.int(10, 50),
    contractSigned: false,
    wage: rng.int(1500, 4000),
  };
}

export function autoPickLineup(clubPlayers: Player[], formation: FormationId): string[] {
  const slots = FORMATIONS[formation];
  const remaining = [...clubPlayers];
  const starters: string[] = [];

  for (const slot of slots) {
    let bestIdx = 0;
    let bestScore = -999;
    for (let i = 0; i < remaining.length; i++) {
      const p = remaining[i];
      const fitPenalty = p.injuryDays > 0 ? -45 : p.fitness < 60 ? -12 : 0;
      const compat = positionCompatibility(p.position, slot.label);
      const score = p.overall * compat + fitPenalty;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (remaining[bestIdx]) {
      starters.push(remaining[bestIdx].id);
      remaining.splice(bestIdx, 1);
    }
  }

  remaining.sort((a, b) => (b.injuryDays === 0 ? b.overall : b.overall - 20) - (a.injuryDays === 0 ? a.overall : a.overall - 20));
  return [...starters, ...remaining.map((p) => p.id)];
}

export function recalcClubRatings(club: Club, players: Record<string, Player>): Club {
  const starters = club.lineupIds.slice(0, 11).map((id) => players[id]).filter(Boolean);
  const avg = (list: Player[]) => (list.length ? Math.round(list.reduce((s, p) => s + p.overall, 0) / list.length) : 70);
  const defs = starters.filter((p) => POSITION_GROUP[p.position] === 'DEF' || p.position === 'GK');
  const mids = starters.filter((p) => POSITION_GROUP[p.position] === 'MID');
  const fwds = starters.filter((p) => POSITION_GROUP[p.position] === 'FWD');
  const attackRating = avg(fwds.length ? fwds : starters);
  const midfieldRating = avg(mids.length ? mids : starters);
  const defenseRating = avg(defs.length ? defs : starters);
  const overallRating = Math.round((attackRating + midfieldRating + defenseRating) / 3);
  return { ...club, attackRating, midfieldRating, defenseRating, overallRating };
}

function generateRoundRobinFixtures(
  compId: string,
  compName: string,
  teamIds: string[],
  startDate: string,
  spacingDays: number,
  legs = 2,
  fixtureCompetitionId = compId
): Fixture[] {
  const teams = [...teamIds];
  if (teams.length % 2 !== 0) teams.push('BYE');
  const n = teams.length;
  const half = n / 2;
  const rounds = n - 1;
  const fixtures: Fixture[] = [];
  const rot = teams.slice(1);
  let fxIdx = 1;

  for (let leg = 0; leg < legs; leg++) {
    for (let r = 0; r < rounds; r++) {
      const md = leg * rounds + r + 1;
      const date = addDays(startDate, (md - 1) * spacingDays);
      const list = [teams[0], ...rot];
      for (let i = 0; i < half; i++) {
        const t1 = list[i];
        const t2 = list[n - 1 - i];
        if (t1 === 'BYE' || t2 === 'BYE') continue;
        const swap = (r + i + leg) % 2 === 1;
        fixtures.push({
          id: `${compId}_f${fxIdx++}`,
          competitionId: fixtureCompetitionId,
          competitionName: compName,
          round: `Matchday ${md}`,
          matchday: md,
          date,
          homeClubId: swap ? t2 : t1,
          awayClubId: swap ? t1 : t2,
          played: false,
        });
      }
      const last = rot.pop()!;
      rot.unshift(last);
    }
  }
  return fixtures;
}

function generateBalticCupFixtures(
  compId: string,
  compName: string,
  teamIds: string[],
  startDate: string
): Fixture[] {
  if (teamIds.length !== 4) return [];
  const [lithuania, latvia, estonia, faroeIslands] = teamIds;
  const finalDate = addDays(startDate, 3);
  return [
    { id: `${compId}_sf_1`, competitionId: compId, competitionName: compName, round: 'Semi-Final', matchday: 1, date: startDate, homeClubId: lithuania, awayClubId: latvia, played: false, knockout: true },
    { id: `${compId}_sf_2`, competitionId: compId, competitionName: compName, round: 'Semi-Final', matchday: 1, date: startDate, homeClubId: estonia, awayClubId: faroeIslands, played: false, knockout: true },
    { id: `${compId}_third_place`, competitionId: compId, competitionName: compName, round: 'Third Place', matchday: 2, date: finalDate, homeClubId: latvia, awayClubId: faroeIslands, played: false, knockout: true },
    { id: `${compId}_final`, competitionId: compId, competitionName: compName, round: 'Final', matchday: 2, date: finalDate, homeClubId: estonia, awayClubId: lithuania, played: false, knockout: true },
  ];
}

function generateAfcGridFixtures(
  compId: string,
  compName: string,
  groupName: string,
  columns: string[][],
  startDate: string
): Fixture[] {
  if (columns.length !== 4 || columns.some((column) => column.length !== 4)) return [];
  const fixtures: Fixture[] = [];
  const phases: Array<Array<[number, number]>> = [
    [[0, 1], [2, 3]],
    [[1, 2], [3, 0]],
  ];
  const groupSlug = groupName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  let matchday = 1;
  for (const phase of phases) {
    for (let rotation = 0; rotation < 4; rotation++) {
      for (const [homeColumn, awayColumn] of phase) {
        for (let teamIndex = 0; teamIndex < 4; teamIndex++) {
          const homeClubId = columns[homeColumn][teamIndex];
          const awayClubId = columns[awayColumn][(teamIndex + rotation) % 4];
          fixtures.push({
            id: `${compId}_${groupSlug}_md${matchday}_f${fixtures.length + 1}`,
            competitionId: compId,
            competitionName: `${compName} ${groupName}`,
            round: `Matchday ${matchday}`,
            matchday,
            date: addDays(startDate, (matchday - 1) * 7),
            homeClubId,
            awayClubId,
            played: false,
          });
        }
      }
      matchday++;
    }
  }
  return fixtures;
}

function generateKnockoutQuarterFinals(
  compId: string,
  compName: string,
  teamIds: string[],
  startDate: string,
  legs = 1
): Fixture[] {
  const count = teamIds.length;
  if (count < 2) return [];
  const bracketSize = 2 ** Math.floor(Math.log2(count));
  const preliminaryMatches = count - bracketSize;
  const selected = preliminaryMatches > 0 ? teamIds.slice(count - preliminaryMatches * 2) : teamIds;
  const roundName = preliminaryMatches > 0
    ? 'Preliminary Round'
    : count === 8 ? 'Quarter-Final'
      : count === 4 ? 'Semi-Final'
        : count === 2 ? 'Final' : `Round of ${count}`;
  const idPrefix = preliminaryMatches > 0 ? 'prelim' : count === 8 ? 'qf' : `r${count}`;
  const fixtures: Fixture[] = [];
  for (let i = 0; i < selected.length - 1; i += 2) {
    const matchId = `${compId}_${idPrefix}_${i / 2 + 1}`;
    for (let leg = 0; leg < legs; leg++) {
      const reverse = leg % 2 === 1;
      fixtures.push({
        id: legs === 1 ? matchId : `${matchId}_leg${leg + 1}`,
        competitionId: compId,
        competitionName: compName,
        round: roundName,
        matchday: leg + 1,
        date: addDays(startDate, leg * 7),
        homeClubId: reverse ? selected[i + 1] : selected[i],
        awayClubId: reverse ? selected[i] : selected[i + 1],
        played: false,
        knockout: true,
      });
    }
  }
  return fixtures;
}
function generateStaffPool(rng: PRNG): StaffMember[] {
  const roles: StaffRole[] = [
    'Assistant Manager', 'Head Coach', 'Fitness Coach', 'Goalkeeping Coach',
    'Youth Coach', 'Chief Scout', 'Scout', 'Physiotherapist',
  ];
  const specialties: Record<StaffRole, string[]> = {
    'Assistant Manager': ['Tactical Analysis', 'Match Preparation', 'Man Management'],
    'Head Coach': ['Attacking Drills', 'Defensive Shape', 'Possession Play'],
    'Fitness Coach': ['Match Sharpness', 'Injury Prevention', 'Stamina Conditioning'],
    'Goalkeeping Coach': ['Shot Stopping', 'Sweeper Distribution', 'Aerial Command'],
    'Youth Coach': ['Prospect Growth', 'Technical Refinement', 'Academy Transition'],
    'Chief Scout': ['Global Networks', 'Hidden Gems', 'Potential Judging'],
    Scout: ['Regional Talent', 'Contract Watch', 'Youth Recruitment'],
    Physiotherapist: ['Rapid Recovery', 'Muscle Rehabilitation', 'Load Management'],
  };
  const pool: StaffMember[] = [];
  let idx = 1;
  for (const role of roles) {
    for (let k = 0; k < 3; k++) {
      const region = rng.pick(['Europe', 'Europe', 'South America', 'Africa'] as ScoutRegion[]);
      const rating = clamp(62 + k * 9 + rng.int(-3, 5), 58, 92);
      pool.push({
        id: `stf_${idx++}`,
        name: `${rng.pick(FIRST_NAMES_BY_REGION[region])} ${rng.pick(LAST_NAMES_BY_REGION[region])}`,
        role,
        nationality: rng.pick(REGION_NATIONALITIES[region]),
        age: rng.int(34, 62),
        rating,
        specialty: rng.pick(specialties[role]),
        weeklyWage: Math.round((rating * rating * 3.2) / 500) * 500,
        hired: false,
      });
    }
  }
  return pool;
}

export function createStandings(competitions: Competition[]): Record<string, StandingRow[]> {
  const standings: Record<string, StandingRow[]> = {};
  for (const comp of competitions) {
    if (comp.type === 'league') {
      standings[comp.id] = comp.teamIds.map((clubId) => ({
        clubId,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
        form: [],
      }));
    }
  }
  return standings;
}

export function createSeasonFixtures(competitions: Competition[], seasonStart: string): Fixture[] {
  const fixtures: Fixture[] = [];
  const leagueStart = addDays(seasonStart, 7);
  for (const comp of competitions) {
    if (comp.id === 'lg_premier' && seasonStart === '2026-08-08') {
      fixtures.push(...REAL_EPL_FIXTURES.map((fixture) => ({
        id: fixture.id,
        competitionId: comp.id,
        competitionName: comp.name,
        round: `Matchday ${fixture.matchday}`,
        matchday: fixture.matchday,
        date: fixture.date,
        homeClubId: fixture.homeClubId,
        awayClubId: fixture.awayClubId,
        played: false,
      })));
    } else if (comp.id === 'lg_championship' && seasonStart === '2026-08-08') {
      fixtures.push(...REAL_CHAMPIONSHIP_FIXTURES.map((fixture) => ({
        id: fixture.id,
        competitionId: comp.id,
        competitionName: comp.name,
        round: `Matchday ${fixture.matchday}`,
        matchday: fixture.matchday,
        date: fixture.date,
        homeClubId: fixture.homeClubId,
        awayClubId: fixture.awayClubId,
        played: false,
      })));
    } else if (seasonStart === '2026-08-08' && REAL_EUROPE_LEAGUES.some((league) => league.id === comp.id)) {
      const sourceLeague = REAL_EUROPE_LEAGUES.find((league) => league.id === comp.id)!;
      fixtures.push(...sourceLeague.fixtures.map((fixture) => ({ id: fixture.id, competitionId: comp.id, competitionName: comp.name, round: `Matchday ${fixture.matchday}`, matchday: fixture.matchday, date: fixture.date, homeClubId: fixture.homeClubId, awayClubId: fixture.awayClubId, played: false })));
    } else if (comp.groups?.length) {
      const competitionStart = leagueStart;
      for (const group of comp.groups) {
        if (group.columns?.length === 4) {
          fixtures.push(...generateAfcGridFixtures(comp.id, comp.name, group.name, group.columns, competitionStart));
        } else {
          const groupSlug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          fixtures.push(...generateRoundRobinFixtures(`${comp.id}_${groupSlug}`, `${comp.name} ${group.name}`, group.teamIds, competitionStart, 7, group.legs, comp.id));
        }
      }
    } else if (comp.type === 'league') {
      const competitionStart = comp.id.startsWith('lg_zambia_stream_') && seasonStart === '2026-08-08' ? '2026-10-03' : leagueStart;
      // These competitions use single-leg scheduling in-game: Nepal's official 17-club round robin,
      // plus large multi-region/group leagues whose exact group-stage fixtures are not yet represented.
      const singleLegPackIds = new Set([
        'fm27_pack_nepal_a_division_league_2027',
        'fm27_pack_eq_guinea_first_division_2027',
        'fm27_pack_libya_league_data_updates_2027',
        'fm27_pack_sudan_premier_league_2027',
        'fm27_pack_comoros_leauge_2027',
      ]);
      const fourLegPackIds = new Set([
        'fm27_pack_north_macedonian_football_leagues_2027',
        'fm27_pack_macedonian_first_league_2027',
        'fm27_pack_bosnian_premier_league_2027',
        'fm27_pack_bosnia_and_herzegovina_leauge_2027',
      ]);
      const legs = fourLegPackIds.has(comp.id) ? 4 : singleLegPackIds.has(comp.id) ? 1 : 2;
      fixtures.push(...generateRoundRobinFixtures(comp.id, comp.name, comp.teamIds, competitionStart, 7, legs));
    } else if (comp.id === 'cup_champions') {
      fixtures.push(...generateKnockoutQuarterFinals(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 24)));
    } else if (comp.id === 'cup_europa') {
      fixtures.push(...generateKnockoutQuarterFinals(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 25)));
    } else if (comp.id === 'cup_fa') {
      fixtures.push(...generateKnockoutQuarterFinals(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 17)));
    } else if (comp.id === 'cup_world') {
      fixtures.push(...generateKnockoutQuarterFinals(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 112)));
    } else if (comp.id === 'fm27_pack_baltic_cup_2027') {
      fixtures.push(...generateBalticCupFixtures(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 30)));
    } else if (comp.teamIds.length >= 2) {
      const knockoutLegs = comp.id === 'fm27_pack_concacaf_champions_league_2027' ? 2 : 1;
      fixtures.push(...generateKnockoutQuarterFinals(comp.id, comp.name, comp.teamIds, addDays(leagueStart, 30), knockoutLegs));
    }
  }
  fixtures.sort((a, b) => a.date.localeCompare(b.date));
  return fixtures;
}

const FC26_PLAYERS_BY_CLUB = new Map<string, FC26RealPlayerRecord[]>();
for (const player of FC26_REAL_PLAYERS) {
  const clubName = player.gameClubName.trim();
  if (!clubName) continue;
  const current = FC26_PLAYERS_BY_CLUB.get(clubName) ?? [];
  current.push(player);
  FC26_PLAYERS_BY_CLUB.set(clubName, current);
}

const TRANSFERMARKT_PLAYERS_BY_CLUB = new Map<string, FC26RealPlayerRecord[]>();
for (const player of TRANSFERMARKT_REAL_PLAYERS) {
  const clubName = player.gameClubName.trim();
  if (!clubName) continue;
  const current = TRANSFERMARKT_PLAYERS_BY_CLUB.get(clubName) ?? [];
  current.push(player);
  TRANSFERMARKT_PLAYERS_BY_CLUB.set(clubName, current);
}

export const FC26_IMPORTED_PLAYER_COUNT = FC26_REAL_PLAYERS.length;
export const FC26_IMPORTED_CLUB_COUNT = FC26_PLAYERS_BY_CLUB.size;
export const TRANSFERMARKT_IMPORTED_PLAYER_COUNT = TRANSFERMARKT_REAL_PLAYERS.length;
export const TRANSFERMARKT_IMPORTED_CLUB_COUNT = TRANSFERMARKT_PLAYERS_BY_CLUB.size;

const SQUAD_POSITIONS: Position[] = [
  'GK', 'GK',
  'RB', 'LB', 'CB', 'CB', 'CB', 'RB',
  'CDM', 'CM', 'CM', 'CAM', 'CDM', 'CM',
  'LW', 'RW', 'LM', 'ST', 'ST', 'CF',
];

function selectRealSquad(roster: FC26RealPlayerRecord[], squadSize: number): FC26RealPlayerRecord[] {
  const available = [...roster].sort((a, b) => b.overall - a.overall);
  const selected: FC26RealPlayerRecord[] = [];
  for (const target of SQUAD_POSITIONS.slice(0, squadSize)) {
    const matchingIndex = available.findIndex((player) =>
      player.position === target || player.secondaryPosition === target
    );
    const index = matchingIndex >= 0 ? matchingIndex : 0;
    const player = available.splice(index, 1)[0];
    if (player) selected.push(player);
  }
  while (selected.length < squadSize && available.length) selected.push(available.shift()!);
  return selected;
}

export function createNewCareer(
  manager: ManagerProfile,
  selectedClubId: string,
  settings: CareerSettings,
  slotIndex: number,
  seed = 20260801
): CareerState {
  const rng = createPRNG(seed);
  const startYear = Number(settings.startingSeason.split('/')[0]) || 2026;
  const startMonthDay = settings.transferWindow === 'Second Window' ? '01-02' : '08-08';
  const currentDate = `${settings.transferWindow === 'Second Window' ? startYear + 1 : startYear}-${startMonthDay}`;
  const budgetMult = settings.financialStrictness === 'Strict' ? 0.72 : settings.financialStrictness === 'Lenient' ? 1.45 : 1.0;

  const selectedTemplate = CLUB_TEMPLATES.find((t) => t.id === selectedClubId) ?? CLUB_TEMPLATES[0];
  const isFictional = selectedTemplate.category === 'fictional';
  const isNational = selectedTemplate.category === 'national';

  // Pick 40 league clubs (swap out lowest-rep in that league if user chose a fictional expansion club)
  const activeTemplates: ClubTemplate[] = [];
  const leagueIds = ['lg_premier', 'lg_championship', ...REAL_EUROPE_LEAGUES.map((league) => league.id)];
  for (const lid of leagueIds) {
    const base = CLUB_TEMPLATES.filter((t) => t.leagueId === lid && t.category === 'league');
    if (isFictional && selectedTemplate.leagueId === lid) {
      base.sort((a, b) => b.rep - a.rep);
      base.pop();
      base.push(selectedTemplate);
    }
    activeTemplates.push(...base);
  }
  // Include every decoded club identity from the 236 FM27 packs.
  activeTemplates.push(...REAL_ZAMBIA_LEAGUES.flatMap((league) => league.clubs));
  activeTemplates.push(...FM27_IMPORTED_CLUB_TEMPLATES);
  activeTemplates.push(...REAL_VERIFIED_PACK_CLUB_TEMPLATES);
  // Always include 8 national teams
  activeTemplates.push(...CLUB_TEMPLATES.filter((t) => t.category === 'national'));

  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};
  let playerSeq = 1;

  for (const tpl of activeTemplates) {
    const clubPlayers: Player[] = [];
    const baseOvr = tpl.rep - 4;
    const isNat = tpl.category === 'national';
    const realRoster = FC26_PLAYERS_BY_CLUB.get(tpl.name.trim()) ?? TRANSFERMARKT_PLAYERS_BY_CLUB.get(tpl.name.trim()) ?? [];
    const squadSize = isNat ? 18 : realRoster.length >= 20 ? Math.min(25, realRoster.length) : 20;
    const squadRows = realRoster.length >= 11 ? selectRealSquad(realRoster, Math.min(squadSize, realRoster.length)) : null;
    const usedNums = new Set<number>();
    const pickNum = (pos: Position, idx: number) => {
      const pref = pos === 'GK' ? (idx === 0 ? 1 : 13) : idx < 11 ? idx + 1 : rng.int(12, 44);
      let n = pref;
      while (usedNums.has(n)) n = (n % 99) + 1;
      usedNums.add(n);
      return n;
    };

    for (let i = 0; i < squadSize; i++) {
      const sourcePlayer = squadRows?.[i];
      const sourcePosition = String(sourcePlayer?.position ?? SQUAD_POSITIONS[i]) as Position;
      const fallbackPosition = SQUAD_POSITIONS[i % SQUAD_POSITIONS.length];
      const pos = (SQUAD_POSITIONS.includes(sourcePosition) ? sourcePosition : sourcePosition === 'RM' ? 'RW' : sourcePosition === 'RWB' ? 'RB' : sourcePosition === 'LWB' ? 'LB' : fallbackPosition) as Position;
      const tierOffset = i < 11 ? rng.int(-1, 5) : i < 17 ? rng.int(-6, 1) : rng.int(-10, -2);
      const sourceNumber = Number(sourcePlayer?.jerseyNumber ?? 0);
      const jerseyNumber = sourceNumber >= 1 && sourceNumber <= 99 && !usedNums.has(sourceNumber)
        ? (usedNums.add(sourceNumber), sourceNumber)
        : pickNum(pos, i);
      const p = generatePlayer(
        `p_${playerSeq++}`,
        pos,
        Number(sourcePlayer?.overall ?? baseOvr + tierOffset) || baseOvr + tierOffset,
        tpl.country,
        tpl.id,
        jerseyNumber,
        rng,
        isNat ? regionForCountry(tpl.country) : undefined
      );
      if (sourcePlayer) {
        const fullName = String(sourcePlayer.name ?? '').trim();
        const nameParts = fullName.split(/\\s+/).filter(Boolean);
        if (fullName) {
          p.firstName = nameParts[0] ?? p.firstName;
          p.lastName = nameParts.slice(1).join(' ') || p.lastName;
          p.name = fullName;
        }
        p.nationality = sourcePlayer.nationality || tpl.country;
        p.age = clamp(Number(sourcePlayer.age) || p.age, 16, 45);
        p.heightCm = clamp(Number(sourcePlayer.heightCm) || p.heightCm, 150, 215);
        p.overall = clamp(Number(sourcePlayer.overall) || p.overall, 40, 99);
        p.potential = clamp(Number(sourcePlayer.potential) || p.potential, p.overall, 99);
        p.marketValue = Math.max(0, Number(sourcePlayer.marketValue) || computeMarketValue(p.overall, p.potential, p.age));
        p.wage = Math.max(0, Number(sourcePlayer.wage) || computeWeeklyWage(p.overall, p.age));
        const stat = (value: number, fallback: number) => value > 0 ? clamp(value, 1, 99) : fallback;
        p.attributes = {
          ...p.attributes,
          finishing: stat(sourcePlayer.finishing, p.attributes.finishing),
          shotPower: stat(sourcePlayer.shotPower, p.attributes.shotPower),
          longShots: stat(sourcePlayer.longShots, p.attributes.longShots),
          positioning: stat(sourcePlayer.positioning, p.attributes.positioning),
          volleys: stat(sourcePlayer.volleys, p.attributes.volleys),
          penalties: stat(sourcePlayer.penalties, p.attributes.penalties),
          shortPassing: stat(sourcePlayer.shortPassing, p.attributes.shortPassing),
          longPassing: stat(sourcePlayer.longPassing, p.attributes.longPassing),
          vision: stat(sourcePlayer.vision, p.attributes.vision),
          crossing: stat(sourcePlayer.crossing, p.attributes.crossing),
          curve: stat(sourcePlayer.curve, p.attributes.curve),
          tackling: stat(Math.round((sourcePlayer.standingTackle + sourcePlayer.slidingTackle) / 2), p.attributes.tackling),
          marking: stat(sourcePlayer.defensiveAwareness, p.attributes.marking),
          interceptions: stat(sourcePlayer.interceptions, p.attributes.interceptions),
          defensiveAwareness: stat(sourcePlayer.defensiveAwareness, p.attributes.defensiveAwareness),
          heading: stat(sourcePlayer.heading, p.attributes.heading),
          acceleration: stat(sourcePlayer.acceleration, p.attributes.acceleration),
          pace: stat(sourcePlayer.pace, p.attributes.pace),
          strength: stat(sourcePlayer.strength, p.attributes.strength),
          stamina: stat(sourcePlayer.stamina, p.attributes.stamina),
          jumping: stat(sourcePlayer.jumping, p.attributes.jumping),
          agility: stat(sourcePlayer.agility, p.attributes.agility),
          ballControl: stat(sourcePlayer.ballControl, p.attributes.ballControl),
          dribbling: stat(sourcePlayer.dribbling, p.attributes.dribbling),
          firstTouch: stat(sourcePlayer.ballControl, p.attributes.firstTouch),
          balance: p.attributes.balance,
          weakFoot: clamp(Number(sourcePlayer.weakFoot) || p.attributes.weakFoot, 1, 5),
          reflexes: stat(sourcePlayer.gkReflexes, p.attributes.reflexes),
          diving: stat(sourcePlayer.gkDiving, p.attributes.diving),
          handling: stat(sourcePlayer.gkHandling, p.attributes.handling),
          gkPositioning: stat(sourcePlayer.gkPositioning, p.attributes.gkPositioning),
          kicking: stat(sourcePlayer.gkKicking, p.attributes.kicking),
          aerialAbility: stat(sourcePlayer.jumping, p.attributes.aerialAbility),
        };
        const secondary = String(sourcePlayer.secondaryPosition ?? '') as Position;
        if (SQUAD_POSITIONS.includes(secondary)) p.secondaryPosition = secondary;
      }
      if (isNat && !sourcePlayer) p.nationality = tpl.country;
      players[p.id] = p;
      clubPlayers.push(p);
    }
    const lineupIds = autoPickLineup(clubPlayers, tpl.formation);
    const outfield = lineupIds.slice(1, 11).map((id) => players[id]).filter(Boolean);
    const bestBy = (fn: (p: Player) => number) =>
      [...outfield].sort((a, b) => fn(b) - fn(a))[0]?.id ?? lineupIds[0];

    const isUser = tpl.id === selectedTemplate.id;
    const rawBudget = tpl.budget * 1_000_000 * (isUser ? budgetMult : 1);
    const rawWage = tpl.wage * 1_000 * (isUser ? budgetMult : 1);
    const rivals = activeTemplates
      .filter((o) => o.leagueId === tpl.leagueId && o.id !== tpl.id && (o.city === tpl.city || Math.abs(o.rep - tpl.rep) <= 3))
      .slice(0, 2)
      .map((o) => o.id);

    const club: Club = {
      id: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      country: tpl.country,
      city: tpl.city,
      stadiumName: tpl.stadiumName,
      stadiumCapacity: tpl.capacity,
      leagueId: tpl.leagueId,
      category: tpl.category,
      reputation: tpl.rep,
      primaryColor: tpl.primary,
      secondaryColor: tpl.secondary,
      accentColor: tpl.accent,
      crestPattern: tpl.pattern,
      transferBudget: Math.round(rawBudget),
      wageBudget: Math.round(rawWage),
      balance: Math.round(rawBudget * 1.45 + tpl.capacity * 420),
      debt: tpl.rep > 86 ? Math.round(tpl.capacity * 900) : Math.round(tpl.capacity * 280),
      matchdayRevenue: Math.round(tpl.capacity * 52),
      sponsorRevenue: Math.round(tpl.rep * 1_150_000),
      stadiumUpkeep: Math.round(tpl.capacity * 8),
      rivals,
      lineupIds,
      tactics: createDefaultTactics(tpl.formation, isUser && manager.philosophy !== 'Balanced' ? (manager.philosophy as TacticalPresetId) : tpl.preset),
      roles: {
        captainId: bestBy((p) => p.overall + p.age * 0.9 + (p.personality === 'Leader' ? 12 : 0)),
        penaltyId: bestBy((p) => p.attributes.penalties + p.attributes.finishing * 0.4),
        freeKickId: bestBy((p) => p.attributes.curve + p.attributes.longShots * 0.5),
        leftCornerId: bestBy((p) => p.attributes.crossing + p.attributes.curve * 0.4),
        rightCornerId: bestBy((p) => p.attributes.crossing + p.attributes.vision * 0.3),
      },
      attackRating: tpl.rep,
      midfieldRating: tpl.rep,
      defenseRating: tpl.rep,
      overallRating: tpl.rep,
    };
    clubs[club.id] = recalcClubRatings(club, players);
  }

  // Free agents pool (24 players)
  const faPositions: Position[] = ['GK', 'CB', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'ST'];
  for (let i = 0; i < 24; i++) {
    const pos = faPositions[i % faPositions.length];
    const reg = rng.pick(['Europe', 'South America', 'Africa', 'North America', 'Asia'] as ScoutRegion[]);
    const p = generatePlayer(`p_fa_${i + 1}`, pos, rng.int(65, 81), 'England', null, rng.int(1, 99), rng, reg, rng.int(20, 34));
    players[p.id] = p;
  }

  const userClubId = isNational ? 'alb_nor' : selectedTemplate.id;
  const userNationalTeamId = isNational ? selectedTemplate.id : undefined;

  const leagueTeams = (lid: string) => Object.values(clubs).filter((c) => c.leagueId === lid && c.category !== 'national').map((c) => c.id);
  const topClubs = [...Object.values(clubs).filter((c) => c.category !== 'national')].sort((a, b) => b.reputation - a.reputation);
  const userLeague = clubs[userClubId].leagueId;

  const competitions: Competition[] = [
    { id: 'lg_premier', name: 'Premier League', shortName: 'EPL', type: 'league', country: 'England', teamIds: leagueTeams('lg_premier'), prizePool: 80_000_000, tier: 1 },
    { id: 'lg_championship', name: 'EFL Championship', shortName: 'CH', type: 'league', country: 'England', teamIds: leagueTeams('lg_championship'), prizePool: 25_000_000, tier: 2 },





    ...REAL_EUROPE_LEAGUES.map((league) => ({ id: league.id, name: league.name, shortName: league.shortName, type: 'league' as const, country: league.country, teamIds: leagueTeams(league.id), prizePool: league.prizePool, tier: league.tier })),
    ...REAL_ZAMBIA_LEAGUES.map((league) => ({ id: league.id, name: league.name, shortName: league.shortName, type: 'league' as const, country: league.country, teamIds: leagueTeams(league.id), prizePool: league.prizePool, tier: league.tier })),
    ...FM27_IMPORTED_COMPETITIONS,
    ...FM27_PACK_COMPETITIONS,
    { id: 'cup_champions', name: 'Continental Champions Cup', shortName: 'CCC', type: 'continental', country: 'Europe', teamIds: topClubs.slice(0, 8).map((c) => c.id), prizePool: 65_000_000, tier: 1 },
    { id: 'cup_europa', name: 'Continental Europa Shield', shortName: 'CES', type: 'continental', country: 'Europe', teamIds: topClubs.slice(8, 16).map((c) => c.id), prizePool: 24_000_000, tier: 2 },
    { id: 'cup_fa', name: 'Domestic FA Trophy', shortName: 'FAT', type: 'cup', country: clubs[userClubId].country, teamIds: leagueTeams(userLeague), prizePool: 12_000_000, tier: 2 },
    { id: 'cup_world', name: 'World Nations Cup', shortName: 'WNC', type: 'international', country: 'International', teamIds: Object.values(clubs).filter((c) => c.category === 'national').map((c) => c.id), prizePool: 35_000_000, tier: 1 },
  ];

  // Ensure user's club is inside continental cup if reputation >= 82 or Europa otherwise
  const championsCup = competitions.find((competition) => competition.id === 'cup_champions')!;
  const europaCup = competitions.find((competition) => competition.id === 'cup_europa')!;
  if (clubs[userClubId].reputation >= 84 && !championsCup.teamIds.includes(userClubId)) {
    championsCup.teamIds[7] = userClubId;
  } else if (clubs[userClubId].reputation >= 76 && !championsCup.teamIds.includes(userClubId) && !europaCup.teamIds.includes(userClubId)) {
    europaCup.teamIds[7] = userClubId;
  }

  const standings = createStandings(competitions);
  const fixtures = createSeasonFixtures(competitions, currentDate);

  const staffPool = generateStaffPool(rng);
  const initialRoles: StaffRole[] = ['Assistant Manager', 'Head Coach', 'Fitness Coach', 'Goalkeeping Coach', 'Youth Coach', 'Chief Scout', 'Physiotherapist'];
  const staff: StaffMember[] = [];
  const availableStaff: StaffMember[] = [];
  const pickedRoles = new Set<StaffRole>();
  for (const s of staffPool) {
    if (initialRoles.includes(s.role) && !pickedRoles.has(s.role)) {
      staff.push({ ...s, hired: true });
      pickedRoles.add(s.role);
    } else {
      availableStaff.push(s);
    }
  }

  const youthAcademy: YouthPlayer[] = Array.from({ length: 6 }, (_, i) =>
    generateYouthPlayer(`yp_init_${i + 1}`, i < 4 ? 'Europe' : rng.pick(['South America', 'Africa']), rng, 15)
  );

  const userClub = clubs[userClubId];
  const leagueTarget = userClub.reputation >= 88 ? 'Win the League Title' : userClub.reputation >= 81 ? 'Finish in Top 3' : userClub.reputation >= 75 ? 'Finish in Top 5' : 'Avoid Relegation';
  const objectives: BoardObjective[] = [
    { id: 'obj_lg', category: 'League', title: leagueTarget, priority: 'Critical', progress: 25, status: 'On Track' },
    { id: 'obj_cup', category: 'Cup', title: 'Reach the FA Trophy Semi-Finals', priority: 'Medium', progress: 15, status: 'On Track' },
    { id: 'obj_yth', category: 'Youth', title: 'Promote 1 Academy prospect to the senior squad', priority: 'Low', progress: 0, status: 'On Track' },
    { id: 'obj_fin', category: 'Financial', title: 'Keep club wages within the weekly budget', priority: 'High', progress: 80, status: 'On Track' },
  ];

  const chiefScout = staff.find((s) => s.role === 'Chief Scout');
  const assistant = staff.find((s) => s.role === 'Assistant Manager');

  const nowIso = new Date().toISOString();
  const nextFix = fixtures.find((f) => f.homeClubId === userClubId || f.awayClubId === userClubId);
  const oppName = nextFix ? clubs[nextFix.homeClubId === userClubId ? nextFix.awayClubId : nextFix.homeClubId]?.name : 'opening opposition';

  return {
    id: `career_${seed}_${Date.now()}`,
    slotIndex,
    createdAt: nowIso,
    updatedAt: nowIso,
    seasonNumber: 1,
    seasonLabel: settings.startingSeason,
    currentDate,
    userClubId,
    userNationalTeamId,
    manager: {
      ...manager,
      reputation: clamp(Math.round(userClub.reputation * 0.65), 42, 72),
      approval: 74,
      salary: Math.round(userClub.reputation * 850),
    },
    settings,
    clubs,
    players,
    competitions,
    standings,
    fixtures,
    shortlistIds: [],
    scoutedPlayerIds: [],
    transferOffers: [],
    completedTransfers: [],
    scoutMissions: chiefScout
      ? [{
          id: 'sm_1',
          scoutId: chiefScout.id,
          scoutName: chiefScout.name,
          region: 'Europe',
          focus: 'Young Talent',
          positionFilter: 'ANY',
          daysRemaining: 6,
          totalDays: 10,
          active: true,
          discoveredPlayerIds: [],
        }]
      : [],
    youthAcademy,
    staff,
    availableStaff,
    trainingSchedule: ['Tactical', 'Attacking', 'Physical', 'Passing', 'Shooting', 'Recovery', 'Rest'],
    trainingCompletedToday: false,
    objectives,
    inbox: [
      {
        id: 'msg_welcome',
        sender: `${userClub.name} Board`,
        senderRole: 'Board',
        subject: `Welcome to ${userClub.name}, ${manager.name}`,
        body: `The board is pleased to confirm your appointment as First Team Manager for the ${settings.startingSeason} season. Your primary mandate is to ${leagueTarget.toLowerCase()} while maintaining disciplined squad finances.`,
        date: currentDate,
        read: false,
        urgent: false,
      },
      {
        id: 'msg_asst',
        sender: assistant?.name ?? 'Assistant Manager',
        senderRole: 'Assistant Manager',
        subject: `Pre-season dossier ahead of ${oppName}`,
        body: `The squad reported back in strong condition. Your opening fixture is against ${oppName}. Review our starting XI, tweak your tactical sliders, and run a training session before kickoff.`,
        date: currentDate,
        read: false,
        urgent: false,
      },
    ],
    news: [
      {
        id: 'nw_1',
        category: 'Board',
        headline: `${userClub.name} appoint ${manager.name} on multi-year deal`,
        summary: `Supporters gathered outside ${userClub.stadiumName} as the club unveiled its new manager ahead of the ${settings.startingSeason} campaign, promising ${manager.philosophy.toLowerCase()} football.`,
        date: currentDate,
        featured: true,
      },
      {
        id: 'nw_2',
        category: 'Competition',
        headline: `${competitions[0].name} curtain-raiser set for next week`,
        summary: `All five major domestic divisions kick off alongside the FA Trophy and Continental Champions Cup knockout rounds.`,
        date: currentDate,
      },
      {
        id: 'nw_3',
        category: 'Transfer',
        headline: `Summer market open as clubs eye headline reinforcements`,
        summary: `Scouting networks across Europe, South America, and Africa are active with clubs holding substantial budgets for late-window moves.`,
        date: currentDate,
      },
    ],
    ledger: [
      {
        id: 'led_1',
        date: currentDate,
        category: 'Sponsorship',
        description: 'Annual principal shirt & stadium partner installment',
        amount: Math.round(userClub.sponsorRevenue * 0.25),
      },
      {
        id: 'led_2',
        date: currentDate,
        category: 'Season Tickets',
        description: `${userClub.stadiumName} season ticket allocations`,
        amount: Math.round(userClub.stadiumCapacity * 320),
      },
    ],
    jobOffers: [],
    budgetSplitRatio: 0.65,
    seed: seed + 97,
  };
}

export function createQuickDemoCareer(slotIndex = 0): CareerState {
  const manager: ManagerProfile = {
    firstName: 'Elena',
    lastName: 'Vance',
    name: 'Elena Vance',
    nationality: 'England',
    age: 38,
    philosophy: 'Possession',
    appearance: {
      skinTone: '#EAC096',
      hairStyle: 'slick',
      hairColor: '#2E221A',
      facialHair: 'none',
      outfit: 'suit',
      outfitColor: '#1E293B',
    },
    reputation: 60,
    approval: 76,
    salary: 75000,
    matchesManaged: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    trophies: [],
    awards: [],
    clubHistory: [],
  };
  return createNewCareer(
    manager,
    'epl_arsenal',
    {
      difficulty: 'Professional',
      financialStrictness: 'Balanced',
      transferWindow: 'Open',
      startingSeason: '2026/27',
      poolCategory: 'league',
    },
    slotIndex,
    20260801
  );
}
