export type Position =
  | 'GK'
  | 'RB'
  | 'CB'
  | 'LB'
  | 'RWB'
  | 'LWB'
  | 'CDM'
  | 'CM'
  | 'CAM'
  | 'RM'
  | 'LM'
  | 'RW'
  | 'LW'
  | 'CF'
  | 'ST';

export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export type Difficulty = 'Beginner' | 'Professional' | 'World Class' | 'Legendary';

export type FinancialStrictness = 'Strict' | 'Balanced' | 'Lenient';

export type TransferWindowSetting = 'Open' | 'Disabled First' | 'Second Window';

export type ClubPoolCategory = 'league' | 'fictional' | 'national';

export type TacticalPhilosophy =
  | 'Possession'
  | 'Gegenpress'
  | 'Counterattack'
  | 'Wing Play'
  | 'Direct Football'
  | 'Balanced';

export type FormationId =
  | '4-3-3'
  | '4-2-3-1'
  | '4-4-2'
  | '3-5-2'
  | '3-4-3'
  | '4-1-4-1'
  | '5-3-2'
  | '4-3-2-1'
  | '4-2-2-2';

export type Mentality =
  | 'Ultra Defensive'
  | 'Defensive'
  | 'Balanced'
  | 'Attacking'
  | 'Ultra Attacking';

export type BuildUpStyle = 'Short Passing' | 'Balanced' | 'Direct' | 'Long Ball';

export type DefensiveApproach = 'Low Block' | 'Mid Block' | 'High Press' | 'Press After Loss';

export type TacticalPresetId =
  | 'Counterattack'
  | 'Possession'
  | 'Gegenpress'
  | 'Park the Bus'
  | 'Wing Play'
  | 'Direct Football'
  | 'High Press';

export type PlayerInstruction =
  | 'Balanced'
  | 'Stay back'
  | 'Join attack'
  | 'Get forward'
  | 'Cut inside'
  | 'Stay wide'
  | 'Press aggressively'
  | 'Mark opponent'
  | 'Make forward runs'
  | 'Hold position';

export type PlayerPersonality =
  | 'Leader'
  | 'Model Professional'
  | 'Ambitious'
  | 'Loyal'
  | 'Driven'
  | 'Temperamental'
  | 'Team Player'
  | 'Composed';

export type TrainingCategory =
  | 'Attacking'
  | 'Defending'
  | 'Passing'
  | 'Physical'
  | 'Tactical'
  | 'Shooting'
  | 'Goalkeeping'
  | 'Recovery'
  | 'Rest';

export type ScoutRegion =
  | 'Europe'
  | 'South America'
  | 'Africa'
  | 'Asia'
  | 'North America'
  | 'Oceania';

export type StaffRole =
  | 'Assistant Manager'
  | 'Head Coach'
  | 'Fitness Coach'
  | 'Goalkeeping Coach'
  | 'Youth Coach'
  | 'Chief Scout'
  | 'Scout'
  | 'Physiotherapist';

export type TransferType =
  | 'Permanent'
  | 'Loan'
  | 'Loan with Option'
  | 'Loan with Obligation'
  | 'Free Transfer'
  | 'Pre-Contract';

export type SquadTier = 'starter' | 'bench' | 'reserve' | 'youth';

export type CameraMode =
  | 'broadcast'
  | 'tele'
  | 'tactical'
  | 'dynamic'
  | 'sideline'
  | 'goal'
  | 'replay';

export type WeatherType = 'Clear Night' | 'Dusk' | 'Overcast' | 'Rain';

export type DashboardSection =
  | 'home'
  | 'squad'
  | 'tactics'
  | 'team'
  | 'transfers'
  | 'scouting'
  | 'academy'
  | 'training'
  | 'competitions'
  | 'calendar'
  | 'club'
  | 'finances'
  | 'manager'
  | 'news'
  | 'inbox'
  | 'settings';

export type AppScreen = 'title' | 'new_career' | 'dashboard' | 'match';

export interface PlayerAttributes {
  // Attack
  finishing: number;
  shotPower: number;
  longShots: number;
  positioning: number;
  volleys: number;
  penalties: number;
  // Passing
  shortPassing: number;
  longPassing: number;
  vision: number;
  crossing: number;
  curve: number;
  // Defending
  tackling: number;
  marking: number;
  interceptions: number;
  defensiveAwareness: number;
  heading: number;
  // Physical
  pace: number;
  acceleration: number;
  strength: number;
  stamina: number;
  jumping: number;
  agility: number;
  // Technical
  ballControl: number;
  dribbling: number;
  firstTouch: number;
  balance: number;
  weakFoot: number; // 1-5
  // Goalkeeping
  reflexes: number;
  diving: number;
  handling: number;
  gkPositioning: number;
  kicking: number;
  aerialAbility: number;
}

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  avgRating: number;
  ratingSum: number;
  minutes: number;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  age: number;
  nationality: string;
  position: Position;
  secondaryPosition?: Position;
  role: string;
  overall: number;
  potential: number;
  marketValue: number; // euros
  wage: number; // weekly euros
  contractYears: number;
  jerseyNumber: number;
  fitness: number; // 0-100
  sharpness: number; // 0-100
  morale: number; // 0-100
  form: number; // 1-10
  injuryDays: number;
  injuryType?: string;
  personality: PlayerPersonality;
  skinTone: string;
  hairColor: string;
  heightCm: number;
  attributes: PlayerAttributes;
  developmentPlan: TrainingCategory;
  targetPosition?: Position;
  developmentXp: number; // 0-100 -> +1 OVR
  transferListed: boolean;
  loanListed: boolean;
  registered: boolean;
  stats: PlayerSeasonStats;
  clubId: string | null; // null = free agent
}

export interface YouthPlayer {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  age: number; // 15-18
  nationality: string;
  region: ScoutRegion;
  position: Position;
  overall: number;
  potentialMin: number;
  potentialMax: number;
  truePotential: number;
  personality: PlayerPersonality;
  skinTone: string;
  hairColor: string;
  trainingFocus: TrainingCategory;
  progress: number; // 0-100
  contractSigned: boolean;
  wage: number;
}

export interface FormationSlot {
  index: number;
  label: Position;
  role: string;
  /** 0 = own goal, 1 = opponent goal */
  x: number;
  /** 0 = left touchline, 1 = right touchline */
  y: number;
}

export interface TeamTactics {
  formation: FormationId;
  mentality: Mentality;
  defensiveLine: number; // 1-100
  width: number; // 1-100
  attackingWidth: number; // 1-100
  pressing: number; // 1-100
  tempo: number; // 1-100
  buildUp: BuildUpStyle;
  defensiveApproach: DefensiveApproach;
  /** playerId -> instruction */
  instructions: Record<string, PlayerInstruction>;
  /** slotIndex -> custom offset (-0.08..0.08) */
  customOffsets?: Record<number, { dx: number; dy: number }>;
}

export interface SetPieceRoles {
  captainId: string;
  penaltyId: string;
  freeKickId: string;
  leftCornerId: string;
  rightCornerId: string;
}

export type CrestPattern = 'stripes' | 'sash' | 'halves' | 'chevron' | 'cross' | 'solid';

export interface Club {
  id: string;
  name: string;
  shortName: string; // 3 letters
  country: string;
  city: string;
  stadiumName: string;
  stadiumCapacity: number;
  leagueId: string;
  category: ClubPoolCategory;
  reputation: number; // 1-100
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  crestPattern: CrestPattern;
  transferBudget: number;
  wageBudget: number;
  balance: number;
  debt: number;
  matchdayRevenue: number;
  sponsorRevenue: number;
  stadiumUpkeep: number;
  rivals: string[];
  /** Ordered IDs: 0-10 starters, 11-17 bench, 18+ reserves */
  lineupIds: string[];
  tactics: TeamTactics;
  roles: SetPieceRoles;
  attackRating: number;
  midfieldRating: number;
  defenseRating: number;
  overallRating: number;
}

export interface CompetitionGroup {
  name: string;
  teamIds: string[];
  legs: 1 | 2;
  columns?: string[][];
}

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  type: 'league' | 'cup' | 'continental' | 'international';
  country: string;
  teamIds: string[];
  groups?: CompetitionGroup[];
  prizePool: number;
  tier: number;
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface MatchEvent {
  id: string;
  minute: number;
  addedMinute?: number;
  type:
    | 'goal'
    | 'assist'
    | 'save'
    | 'miss'
    | 'yellow'
    | 'red'
    | 'injury'
    | 'sub'
    | 'corner'
    | 'foul'
    | 'error'
    | 'kickoff'
    | 'halftime'
    | 'fulltime';
  side: 'home' | 'away' | 'neutral';
  playerId?: string;
  playerName?: string;
  secondaryPlayerId?: string;
  secondaryPlayerName?: string;
  text: string;
  xg?: number;
  isHighlight?: boolean;
}

export interface TeamMatchStats {
  goals: number;
  possessionPct: number;
  shots: number;
  shotsOnTarget: number;
  passesAttempted: number;
  passesCompleted: number;
  passAccuracy: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  xg: number;
  tackles: number;
  interceptions: number;
  saves: number;
  distanceKm: number;
}

export interface MatchPlayerRating {
  playerId: string;
  name: string;
  position: Position;
  side: 'home' | 'away';
  rating: number;
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  tackles: number;
  saves: number;
  minutesPlayed: number;
  subbedOff?: boolean;
  subbedOn?: boolean;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  events: MatchEvent[];
  ratings: MatchPlayerRating[];
  motmPlayerId?: string;
  motmName?: string;
  weather: WeatherType;
  attendance: number;
}

export interface Fixture {
  id: string;
  competitionId: string;
  competitionName: string;
  round: string;
  matchday: number;
  date: string; // YYYY-MM-DD
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  result?: MatchResult;
  knockout?: boolean;
}

export interface TransferOffer {
  id: string;
  playerId: string;
  fromClubId: string; // buyer
  toClubId: string | null; // seller (null = free agent)
  type: TransferType;
  fee: number;
  bonus: number;
  sellOnPct: number;
  exchangePlayerId?: string;
  wageOffer: number;
  contractYears: number;
  signingBonus: number;
  status: 'club_review' | 'counter' | 'player_talks' | 'accepted' | 'rejected' | 'completed';
  counterFee?: number;
  counterWage?: number;
  note: string;
  createdDate: string;
  isIncoming?: boolean;
}

export interface CompletedTransfer {
  id: string;
  playerId: string;
  playerName: string;
  position: Position;
  overall: number;
  fromClubName: string;
  toClubName: string;
  fee: number;
  type: TransferType;
  date: string;
}

export interface ScoutMission {
  id: string;
  scoutId: string;
  scoutName: string;
  region: ScoutRegion;
  focus: 'Any' | 'First Team' | 'Young Talent' | 'Hidden Gem' | 'Youth Academy';
  positionFilter: PositionGroup | 'ANY';
  daysRemaining: number;
  totalDays: number;
  active: boolean;
  discoveredPlayerIds: string[];
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  nationality: string;
  age: number;
  rating: number; // 1-100
  specialty: string;
  weeklyWage: number;
  hired: boolean;
}

export interface BoardObjective {
  id: string;
  category: 'League' | 'Cup' | 'Financial' | 'Youth' | 'Continental';
  title: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  progress: number; // 0-100
  status: 'On Track' | 'At Risk' | 'Completed' | 'Failed';
}

export interface InboxChoice {
  id: string;
  label: string;
  effect: 'positive' | 'firm' | 'accept' | 'decline' | 'renew' | 'dismiss';
}

export interface InboxMessage {
  id: string;
  sender: string;
  senderRole: 'Board' | 'Player' | 'Agent' | 'Scout' | 'Club' | 'Assistant Manager';
  subject: string;
  body: string;
  date: string;
  read: boolean;
  urgent: boolean;
  relatedPlayerId?: string;
  relatedOfferId?: string;
  choices?: InboxChoice[];
  resolved?: boolean;
  resolutionText?: string;
}

export interface NewsItem {
  id: string;
  category: 'Result' | 'Transfer' | 'Injury' | 'Board' | 'Award' | 'Competition' | 'Drama';
  headline: string;
  summary: string;
  date: string;
  featured?: boolean;
}

export interface FinancialEntry {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number; // positive = income, negative = expense
}

export interface TrophyRecord {
  season: string;
  competitionName: string;
  clubName: string;
}

export interface JobOffer {
  id: string;
  clubId: string;
  clubName: string;
  leagueName: string;
  isNationalTeam: boolean;
  reputation: number;
  transferBudget: number;
  weeklySalary: number;
  expectation: string;
  date: string;
}

export interface ManagerAppearance {
  skinTone: string;
  hairStyle: 'short' | 'fade' | 'slick' | 'curly' | 'long' | 'bald';
  hairColor: string;
  facialHair: 'none' | 'stubble' | 'beard';
  outfit: 'suit' | 'blazer' | 'tracksuit' | 'overcoat';
  outfitColor: string;
}

export interface ManagerProfile {
  firstName: string;
  lastName: string;
  name: string;
  nationality: string;
  age: number;
  philosophy: TacticalPhilosophy;
  appearance: ManagerAppearance;
  reputation: number; // 1-100
  approval: number; // 0-100
  salary: number;
  matchesManaged: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  trophies: TrophyRecord[];
  awards: string[];
  clubHistory: { clubName: string; seasons: string; record: string }[];
  sacked?: boolean;
}

export interface CareerSettings {
  difficulty: Difficulty;
  financialStrictness: FinancialStrictness;
  transferWindow: TransferWindowSetting;
  startingSeason: string;
  poolCategory: ClubPoolCategory;
}

export interface CareerState {
  id: string;
  slotIndex: number;
  createdAt: string;
  updatedAt: string;
  seasonNumber: number;
  seasonLabel: string; // e.g. 2026/27
  currentDate: string; // YYYY-MM-DD
  userClubId: string;
  userNationalTeamId?: string;
  manager: ManagerProfile;
  settings: CareerSettings;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  competitions: Competition[];
  standings: Record<string, StandingRow[]>;
  fixtures: Fixture[];
  shortlistIds: string[];
  scoutedPlayerIds: string[];
  transferOffers: TransferOffer[];
  completedTransfers: CompletedTransfer[];
  scoutMissions: ScoutMission[];
  youthAcademy: YouthPlayer[];
  staff: StaffMember[];
  availableStaff: StaffMember[];
  trainingSchedule: TrainingCategory[]; // 7 days Mon-Sun
  trainingCompletedToday: boolean;
  objectives: BoardObjective[];
  inbox: InboxMessage[];
  news: NewsItem[];
  ledger: FinancialEntry[];
  jobOffers: JobOffer[];
  budgetSplitRatio: number; // 0.2..0.8 share toward transfer vs wage
  seed: number;
}

export interface SaveSlotMeta {
  slotIndex: number;
  careerId: string;
  managerName: string;
  clubName: string;
  clubPrimaryColor: string;
  clubSecondaryColor: string;
  clubShortName: string;
  seasonLabel: string;
  currentDate: string;
  leaguePosition: number;
  updatedAt: string;
}

export interface GraphicsSettings {
  preset: 'Low' | 'Medium' | 'High' | 'Ultra';
  resolutionScale: number; // 0.75 - 1.5
  crowdQuality: 'Low' | 'Medium' | 'High';
  shadowQuality: 'Off' | 'Low' | 'Medium' | 'High';
  grassQuality: 'Standard' | 'High';
  animationQuality: 'Standard' | 'High';
  stadiumDetail: 'Standard' | 'High';
  targetFps: 30 | 60;
  muted: boolean;
  masterVolume: number; // 0-1
  defaultCamera: CameraMode;
  autosave: boolean;
}
