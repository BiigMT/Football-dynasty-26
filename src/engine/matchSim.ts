import { FORMATIONS, POSITION_GROUP } from '../data/formations';
import { clamp, createPRNG, type PRNG } from './prng';
import type {
  Club,
  Difficulty,
  MatchEvent,
  MatchPlayerRating,
  MatchResult,
  Player,
  PlayerInstruction,
  TeamMatchStats,
  TeamTactics,
  WeatherType,
} from '../types/game';

export const PITCH_LENGTH = 105; // x: -52.5 .. +52.5
export const PITCH_WIDTH = 68; // z: -34 .. +34
export const HALF_L = PITCH_LENGTH / 2;
export const HALF_W = PITCH_WIDTH / 2;
export const GOAL_WIDTH = 7.32;
export const GOAL_HALF_W = GOAL_WIDTH / 2;
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2.6;
export const BALL_RADIUS = 0.24;

export type MatchPhase =
  | 'prematch'
  | 'kickoff'
  | 'playing'
  | 'goal_celebration'
  | 'halftime'
  | 'fulltime';

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'dribble'
  | 'pass'
  | 'shoot'
  | 'tackle'
  | 'jump'
  | 'celebrate'
  | 'injured'
  | 'gk_ready'
  | 'gk_dive_l'
  | 'gk_dive_r';

export interface SimBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  ownerId: string | null;
  lastTouchSide: 'home' | 'away' | null;
  lastTouchPlayerId: string | null;
  prevTouchPlayerId: string | null;
  prevTouchSide: 'home' | 'away' | null;
  isShot: boolean;
  shotXg: number;
  shotShooterId: string | null;
  shotSide: 'home' | 'away' | null;
}

export interface SimPlayer {
  id: string;
  player: Player;
  side: 'home' | 'away';
  slotIndex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number; // radians, 0 = +Z, PI/2 = +X
  stamina: number; // 0-100
  anim: PlayerAnimState;
  animTimer: number;
  gaitPhase: number;
  decisionCooldown: number;
  tackleCooldown: number;
  stunTimer: number;
  yellowCards: number;
  sentOff: boolean;
  injured: boolean;
  distanceM: number;
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  tackles: number;
  saves: number;
  rating: number;
  minutesIn: number;
  minutesOut: number | null;
  subbedOn: boolean;
  isGK: boolean;
}

export const PLAYER_ANIM_STATES: PlayerAnimState[] = [
  'idle',
  'walk',
  'run',
  'sprint',
  'dribble',
  'pass',
  'shoot',
  'tackle',
  'jump',
  'celebrate',
  'injured',
  'gk_ready',
  'gk_dive_l',
  'gk_dive_r',
];

export interface ReplayFrame {
  t: number;
  bx: number;
  by: number;
  bz: number;
  players: Float32Array; // 22 * 4 (x, y, z, facing)
  anims: Uint8Array; // 22 anim state indices
  gaits: Float32Array; // 22 gait phases
}

export interface SimSfxSignal {
  type: 'kick' | 'whistle_short' | 'whistle_double' | 'whistle_full' | 'goal' | 'post' | 'save' | 'tackle';
  power: number;
  x: number;
  z: number;
}

export interface MatchSnapshotHUD {
  phase: MatchPhase;
  half: 1 | 2;
  minute: number;
  addedTime: number;
  homeScore: number;
  awayScore: number;
  homePossession: number;
  awayPossession: number;
  ballOwnerName: string;
  ballOwnerSide: 'home' | 'away' | null;
  lastEvent: MatchEvent | null;
  events: MatchEvent[];
  goalBanner: { scorer: string; assist?: string; minute: number; side: 'home' | 'away'; xg: number } | null;
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  homeSubsUsed: number;
  awaySubsUsed: number;
  homePlayers: { id: string; name: string; position: string; number: number; stamina: number; rating: number; yellowCards: number; sentOff: boolean; injured: boolean; goals: number }[];
  awayPlayers: { id: string; name: string; position: string; number: number; stamina: number; rating: number; yellowCards: number; sentOff: boolean; injured: boolean; goals: number }[];
  homeBench: Player[];
  awayBench: Player[];
  weather: WeatherType;
}

const MENTALITY_SHIFT: Record<TeamTactics['mentality'], number> = {
  'Ultra Defensive': -0.13,
  Defensive: -0.06,
  Balanced: 0,
  Attacking: 0.065,
  'Ultra Attacking': 0.13,
};

function emptyStats(): TeamMatchStats {
  return {
    goals: 0,
    possessionPct: 50,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    passAccuracy: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    xg: 0,
    tackles: 0,
    interceptions: 0,
    saves: 0,
    distanceKm: 0,
  };
}

export class MatchSimulation {
  readonly homeClub: Club;
  readonly awayClub: Club;
  readonly userSide: 'home' | 'away' | null;
  readonly weather: WeatherType;
  readonly attendance: number;
  readonly difficulty: Difficulty;
  readonly knockout: boolean;

  homeTactics: TeamTactics;
  awayTactics: TeamTactics;

  phase: MatchPhase = 'prematch';
  half: 1 | 2 = 1;
  /** Match clock in match minutes (0..90+) */
  matchMinute = 0;
  addedTime = 2;
  /** ~2.6 real seconds per match minute at 1x -> ~4 min crisp full match, ~1 min at 4x */
  readonly secondsPerMatchMinute = 2.4;
  phaseTimer = 0;
  elapsedSimTime = 0;
  kickoffSide: 'home' | 'away' = 'home';
  hitstopTimer = 0;

  ball: SimBall;
  players: SimPlayer[] = [];
  homeBench: Player[] = [];
  awayBench: Player[] = [];
  subbedOffPlayers: SimPlayer[] = [];
  homeSubsUsed = 0;
  awaySubsUsed = 0;
  readonly maxSubs = 5;

  homeStats: TeamMatchStats = emptyStats();
  awayStats: TeamMatchStats = emptyStats();
  homePossTicks = 1;
  awayPossTicks = 1;

  events: MatchEvent[] = [];
  sfxQueue: SimSfxSignal[] = [];
  goalBanner: MatchSnapshotHUD['goalBanner'] = null;
  lastGoalScorerId: string | null = null;
  cameraTraumaRequest = 0;
  rosterRevision = 0;

  // Ring buffer for 5-second goal replay
  replayBuffer: ReplayFrame[] = [];
  lastGoalReplay: ReplayFrame[] = [];
  private replaySampleAccum = 0;

  private rng: PRNG;
  private eventSeq = 1;

  constructor(params: {
    homeClub: Club;
    awayClub: Club;
    allPlayers: Record<string, Player>;
    userSide: 'home' | 'away' | null;
    difficulty?: Difficulty;
    seed?: number;
    knockout?: boolean;
  }) {
    this.homeClub = params.homeClub;
    this.awayClub = params.awayClub;
    this.userSide = params.userSide;
    this.difficulty = params.difficulty ?? 'Professional';
    this.knockout = !!params.knockout;
    this.rng = createPRNG(params.seed ?? 1337);

    this.homeTactics = JSON.parse(JSON.stringify(params.homeClub.tactics));
    this.awayTactics = JSON.parse(JSON.stringify(params.awayClub.tactics));

    const weathers: WeatherType[] = ['Clear Night', 'Clear Night', 'Dusk', 'Overcast', 'Rain'];
    this.weather = this.rng.pick(weathers);
    this.attendance = Math.round(params.homeClub.stadiumCapacity * this.rng.float(0.78, 0.99));
    this.addedTime = this.rng.int(1, 3);

    this.ball = {
      x: 0, y: BALL_RADIUS, z: 0,
      vx: 0, vy: 0, vz: 0,
      spinX: 0, spinY: 0,
      ownerId: null,
      lastTouchSide: null,
      lastTouchPlayerId: null,
      prevTouchPlayerId: null,
      prevTouchSide: null,
      isShot: false,
      shotXg: 0,
      shotShooterId: null,
      shotSide: null,
    };

    const spawnSide = (club: Club, side: 'home' | 'away') => {
      const lineup = club.lineupIds.map((id) => params.allPlayers[id]).filter(Boolean);
      const starters = lineup.slice(0, 11);
      const bench = lineup.slice(11, 18);
      if (side === 'home') this.homeBench = bench;
      else this.awayBench = bench;

      const slots = FORMATIONS[club.tactics.formation];
      starters.forEach((p, idx) => {
        const slot = slots[idx] ?? slots[slots.length - 1];
        const anchor = this.slotToWorld(slot.x, slot.y, side, false);
        this.players.push({
          id: p.id,
          player: p,
          side,
          slotIndex: idx,
          x: anchor.x,
          y: 0,
          z: anchor.z,
          vx: 0,
          vz: 0,
          facing: side === 'home' ? Math.PI / 2 : -Math.PI / 2,
          stamina: clamp(p.fitness, 62, 100),
          anim: idx === 0 ? 'gk_ready' : 'idle',
          animTimer: 0,
          gaitPhase: this.rng.float(0, Math.PI * 2),
          decisionCooldown: this.rng.float(0.05, 0.35),
          tackleCooldown: 0,
          stunTimer: 0,
          yellowCards: 0,
          sentOff: false,
          injured: false,
          distanceM: 0,
          goals: 0,
          assists: 0,
          shots: 0,
          passes: 0,
          tackles: 0,
          saves: 0,
          rating: 6.4,
          minutesIn: 0,
          minutesOut: null,
          subbedOn: false,
          isGK: idx === 0 || p.position === 'GK',
        });
      });
    };

    spawnSide(params.homeClub, 'home');
    spawnSide(params.awayClub, 'away');
    this.positionForKickoff('home');
  }

  private slotToWorld(nx: number, ny: number, side: 'home' | 'away', flipped = false): { x: number; z: number } {
    const attackRight = (side === 'home') !== flipped;
    const x = attackRight ? (nx - 0.5) * PITCH_LENGTH : (0.5 - nx) * PITCH_LENGTH;
    const z = attackRight ? (ny - 0.5) * PITCH_WIDTH : (0.5 - ny) * PITCH_WIDTH;
    return { x, z };
  }

  private attacksRight(side: 'home' | 'away'): boolean {
    return (side === 'home') === (this.half === 1);
  }

  private tacticsFor(side: 'home' | 'away'): TeamTactics {
    return side === 'home' ? this.homeTactics : this.awayTactics;
  }

  private difficultyScale(side: 'home' | 'away'): number {
    if (!this.userSide || side === this.userSide) return 1.0;
    if (this.difficulty === 'Beginner') return 0.84;
    if (this.difficulty === 'Professional') return 0.97;
    if (this.difficulty === 'World Class') return 1.06;
    return 1.14;
  }

  startMatch(): void {
    if (this.phase !== 'prematch') return;
    this.half = 1;
    this.matchMinute = 0;
    this.addedTime = this.rng.int(1, 3);
    this.kickoffSide = 'home';
    this.positionForKickoff('home');
    this.phase = 'kickoff';
    this.phaseTimer = 0.85;
    this.pushEvent({ type: 'kickoff', side: 'neutral', text: `Kickoff at ${this.homeClub.stadiumName}.` });
    this.sfxQueue.push({ type: 'whistle_short', power: 0.9, x: 0, z: 0 });
  }

  startSecondHalf(): void {
    if (this.phase !== 'halftime') return;
    this.half = 2;
    this.matchMinute = 45;
    this.addedTime = this.rng.int(2, 5);
    this.kickoffSide = 'away';
    // Half-time slight stamina recovery
    for (const p of this.players) {
      if (!p.sentOff) p.stamina = Math.min(96, p.stamina + 9);
    }
    this.positionForKickoff('away');
    this.phase = 'kickoff';
    this.phaseTimer = 0.85;
    this.pushEvent({ type: 'kickoff', side: 'neutral', text: 'Second half underway.' });
    this.sfxQueue.push({ type: 'whistle_short', power: 0.9, x: 0, z: 0 });
  }

  updateTactics(side: 'home' | 'away', tactics: TeamTactics): void {
    if (side === 'home') this.homeTactics = JSON.parse(JSON.stringify(tactics));
    else this.awayTactics = JSON.parse(JSON.stringify(tactics));
  }

  makeSubstitution(side: 'home' | 'away', outPlayerId: string, inPlayerId: string): boolean {
    const used = side === 'home' ? this.homeSubsUsed : this.awaySubsUsed;
    if (used >= this.maxSubs) return false;
    const bench = side === 'home' ? this.homeBench : this.awayBench;
    const benchIdx = bench.findIndex((b) => b.id === inPlayerId);
    const activeIdx = this.players.findIndex((p) => p.id === outPlayerId && p.side === side);
    if (benchIdx === -1 || activeIdx === -1) return false;

    const outgoing = this.players[activeIdx];
    const incoming = bench[benchIdx];
    if (outgoing.sentOff) return false;

    outgoing.minutesOut = Math.round(this.matchMinute);
    this.subbedOffPlayers.push(outgoing);

    if (this.ball.ownerId === outgoing.id) {
      this.ball.ownerId = incoming.id;
    }

    const replacement: SimPlayer = {
      id: incoming.id,
      player: incoming,
      side,
      slotIndex: outgoing.slotIndex,
      x: clamp(outgoing.x, -HALF_L + 4, HALF_L - 4),
      y: 0,
      z: clamp(outgoing.z, -HALF_W + 4, HALF_W - 4),
      vx: 0,
      vz: 0,
      facing: outgoing.facing,
      stamina: clamp(incoming.fitness, 88, 100),
      anim: outgoing.isGK ? 'gk_ready' : 'idle',
      animTimer: 0,
      gaitPhase: 0,
      decisionCooldown: 0.25,
      tackleCooldown: 0,
      stunTimer: 0,
      yellowCards: 0,
      sentOff: false,
      injured: false,
      distanceM: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      passes: 0,
      tackles: 0,
      saves: 0,
      rating: 6.3,
      minutesIn: Math.round(this.matchMinute),
      minutesOut: null,
      subbedOn: true,
      isGK: outgoing.isGK,
    };

    this.players[activeIdx] = replacement;
    bench.splice(benchIdx, 1);
    if (side === 'home') this.homeSubsUsed++;
    else this.awaySubsUsed++;
    this.rosterRevision++;

    const teamName = side === 'home' ? this.homeClub.shortName : this.awayClub.shortName;
    this.pushEvent({
      type: 'sub',
      side,
      playerId: incoming.id,
      playerName: incoming.name,
      secondaryPlayerId: outgoing.id,
      secondaryPlayerName: outgoing.player.name,
      text: `${teamName} sub: ${incoming.lastName} replaces ${outgoing.player.lastName}.`,
    });
    return true;
  }

  private positionForKickoff(side: 'home' | 'away'): void {
    this.ball.x = 0;
    this.ball.y = BALL_RADIUS;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.spinX = 0;
    this.ball.spinY = 0;
    this.ball.ownerId = null;
    this.ball.isShot = false;
    this.ball.shotXg = 0;

    let strikerAssigned = false;
    for (const p of this.players) {
      if (p.sentOff) {
        p.x = 0;
        p.z = HALF_W + 12;
        p.vx = 0;
        p.vz = 0;
        continue;
      }
      const tactics = this.tacticsFor(p.side);
      const slots = FORMATIONS[tactics.formation];
      const slot = slots[p.slotIndex] ?? slots[slots.length - 1];
      const ar = this.attacksRight(p.side);
      const nx = Math.min(slot.x * 0.56, 0.44);
      const pos = this.slotToWorld(nx, slot.y, p.side, this.half === 2);
      p.x = pos.x;
      p.z = pos.z;
      p.y = 0;
      p.vx = 0;
      p.vz = 0;
      p.facing = ar ? Math.PI / 2 : -Math.PI / 2;
      p.anim = p.isGK ? 'gk_ready' : 'idle';
      p.animTimer = 0;
      p.stunTimer = 0;

      if (p.side === side && p.slotIndex === 9 && !strikerAssigned) {
        p.x = ar ? -0.9 : 0.9;
        p.z = 0;
        this.ball.ownerId = p.id;
        strikerAssigned = true;
      }
      // Keep non-kickoff team outside center circle
      if (p.side !== side) {
        const dist = Math.hypot(p.x, p.z);
        if (dist < 10.2) {
          p.x = ar ? -10.5 : 10.5;
        }
      }
    }
    if (!strikerAssigned) {
      const fallback = this.players.find((p) => p.side === side && !p.sentOff && !p.isGK);
      if (fallback) {
        fallback.x = this.attacksRight(side) ? -0.9 : 0.9;
        fallback.z = 0;
        this.ball.ownerId = fallback.id;
      }
    }
  }

  private pushEvent(partial: Omit<MatchEvent, 'id' | 'minute'>): void {
    const baseMin = this.half === 1 ? Math.min(45, Math.ceil(this.matchMinute)) : Math.min(90, Math.ceil(this.matchMinute));
    const over = this.half === 1 ? Math.max(0, Math.ceil(this.matchMinute) - 45) : Math.max(0, Math.ceil(this.matchMinute) - 90);
    const ev: MatchEvent = {
      ...partial,
      id: `ev_${this.eventSeq++}`,
      minute: Math.max(1, baseMin),
      addedMinute: over > 0 ? over : undefined,
    };
    this.events.unshift(ev);
    if (this.events.length > 80) this.events.pop();
  }

  private computeAnchor(sp: SimPlayer, teamHasBall: boolean, oppHasBall: boolean): { x: number; z: number } {
    const tactics = this.tacticsFor(sp.side);
    const slots = FORMATIONS[tactics.formation];
    const slot = slots[sp.slotIndex] ?? slots[slots.length - 1];
    const ar = this.attacksRight(sp.side);
    const custom = tactics.customOffsets?.[sp.slotIndex];
    const baseNx = clamp(slot.x + (custom?.dx ?? 0), 0.04, 0.94);
    const baseNy = clamp(slot.y + (custom?.dy ?? 0), 0.06, 0.94);

    if (sp.isGK) {
      const goalX = ar ? -HALF_L + 1.8 : HALF_L - 1.8;
      const ballDistFromGoal = Math.abs(this.ball.x - (ar ? -HALF_L : HALF_L));
      const sweep = clamp((ballDistFromGoal - 18) * 0.08, 0, 5.5);
      const targetX = ar ? goalX + sweep : goalX - sweep;
      const targetZ = clamp(this.ball.z * 0.16, -GOAL_HALF_W * 0.82, GOAL_HALF_W * 0.82);
      return { x: targetX, z: targetZ };
    }

    const ballNormX = ar ? (this.ball.x + HALF_L) / PITCH_LENGTH : (HALF_L - this.ball.x) / PITCH_LENGTH;
    const ballNormY = ar ? (this.ball.z + HALF_W) / PITCH_WIDTH : (HALF_W - this.ball.z) / PITCH_WIDTH;

    const mentality = MENTALITY_SHIFT[tactics.mentality];
    const lineShift = ((tactics.defensiveLine - 50) / 100) * 0.14;
    const widthFactor = ((teamHasBall ? tactics.attackingWidth : tactics.width) - 50) / 100;

    let nx = baseNx + mentality + (oppHasBall ? lineShift * 0.9 - 0.07 : teamHasBall ? lineShift * 0.4 + 0.08 : 0);
    // Pull formation smoothly toward ball x
    nx = nx * 0.62 + ballNormX * 0.38;

    let ny = 0.5 + (baseNy - 0.5) * (1 + widthFactor * 0.42);
    ny = ny * 0.78 + ballNormY * 0.22;

    // Individual player instruction
    const instr: PlayerInstruction = tactics.instructions[sp.id] ?? 'Balanced';
    if (instr === 'Stay back') nx -= 0.11;
    else if (instr === 'Join attack' || instr === 'Get forward') nx += teamHasBall ? 0.13 : 0.02;
    else if (instr === 'Make forward runs') nx += teamHasBall ? 0.16 : 0;
    else if (instr === 'Cut inside') ny = 0.5 + (ny - 0.5) * 0.65;
    else if (instr === 'Stay wide') ny = ny < 0.5 ? Math.max(0.06, ny - 0.12) : Math.min(0.94, ny + 0.12);
    else if (instr === 'Hold position') nx = nx * 0.7 + baseNx * 0.3;

    // Gentle vertical wave for organic movement
    const wave = Math.sin(this.elapsedSimTime * 0.75 + sp.slotIndex * 1.7) * 0.02;
    nx = clamp(nx + wave, 0.11, 0.94);
    ny = clamp(ny, 0.05, 0.95);

    const w = this.slotToWorld(nx, ny, sp.side, this.half === 2);
    return { x: clamp(w.x, -HALF_L + 3, HALF_L - 3), z: clamp(w.z, -HALF_W + 2.5, HALF_W - 2.5) };
  }

  step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    if (dt <= 0) return;

    if (this.phase === 'prematch' || this.phase === 'halftime' || this.phase === 'fulltime') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.elapsedSimTime += dt;

    if (this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        // Immediately initiate crisp kickoff pass
        const owner = this.players.find((p) => p.id === this.ball.ownerId);
        if (owner) {
          const mate = this.players.find((p) => p.side === owner.side && !p.sentOff && !p.isGK && p.id !== owner.id);
          if (mate) this.executePass(owner, mate, 0.55);
        }
      }
      return;
    }

    if (this.phase === 'goal_celebration') {
      this.phaseTimer -= dt;
      for (const p of this.players) {
        if (p.id === this.lastGoalScorerId) {
          p.anim = 'celebrate';
          const cornerX = this.ball.x > 0 ? HALF_L - 8 : -HALF_L + 8;
          const cornerZ = p.z >= 0 ? HALF_W - 6 : -HALF_W + 6;
          this.steerPlayerToward(p, cornerX, cornerZ, 6.2, dt);
        } else if (!p.sentOff) {
          p.vx *= 0.9;
          p.vz *= 0.9;
          p.anim = p.isGK ? 'gk_ready' : 'idle';
        }
      }
      this.stepBallFree(dt);
      if (this.phaseTimer <= 0) {
        this.goalBanner = null;
        this.lastGoalScorerId = null;
        this.positionForKickoff(this.kickoffSide);
        this.phase = 'kickoff';
        this.phaseTimer = 0.7;
        this.sfxQueue.push({ type: 'whistle_short', power: 0.85, x: 0, z: 0 });
      }
      return;
    }

    // Advance match clock
    this.matchMinute += dt / this.secondsPerMatchMinute;

    // AI auto-substitutions in second half
    if (this.matchMinute > 62 && Math.floor(this.elapsedSimTime * 2) % 25 === 0) {
      this.maybeAutoSub('home');
      this.maybeAutoSub('away');
    }

    // Track possession
    if (this.ball.ownerId) {
      const own = this.players.find((p) => p.id === this.ball.ownerId);
      if (own) {
        if (own.side === 'home') this.homePossTicks++;
        else this.awayPossTicks++;
      }
    }

    this.updatePlayers(dt);
    this.updateBall(dt);
    this.syncDerivedStats();

    // Sample replay ring buffer (~14Hz, ~5.2s window)
    this.replaySampleAccum += dt;
    if (this.replaySampleAccum >= 0.07) {
      this.replaySampleAccum = 0;
      const arr = new Float32Array(22 * 4);
      const anims = new Uint8Array(22);
      const gaits = new Float32Array(22);
      for (let i = 0; i < Math.min(22, this.players.length); i++) {
        const p = this.players[i];
        arr[i * 4] = p.x;
        arr[i * 4 + 1] = p.y;
        arr[i * 4 + 2] = p.z;
        arr[i * 4 + 3] = p.facing;
        const ai = PLAYER_ANIM_STATES.indexOf(p.anim);
        anims[i] = ai >= 0 ? ai : 0;
        gaits[i] = p.gaitPhase;
      }
      this.replayBuffer.push({ t: this.elapsedSimTime, bx: this.ball.x, by: this.ball.y, bz: this.ball.z, players: arr, anims, gaits });
      if (this.replayBuffer.length > 75) this.replayBuffer.shift();
    }

    // Check half-time / full-time
    if (this.half === 1 && this.matchMinute >= 45 + this.addedTime) {
      this.phase = 'halftime';
      this.ball.vx = 0;
      this.ball.vz = 0;
      this.pushEvent({
        type: 'halftime',
        side: 'neutral',
        text: `Half-time: ${this.homeClub.shortName} ${this.homeStats.goals} - ${this.awayStats.goals} ${this.awayClub.shortName}.`,
      });
      this.sfxQueue.push({ type: 'whistle_double', power: 0.95, x: 0, z: 0 });
    } else if (this.half === 2 && this.matchMinute >= 90 + this.addedTime) {
      // Knockout tie-breaker penalty shootout if level
      if (this.knockout && this.homeStats.goals === this.awayStats.goals) {
        const homeWins = this.rng.chance(0.5 + (this.homeClub.overallRating - this.awayClub.overallRating) * 0.012);
        const side = homeWins ? 'home' : 'away';
        if (homeWins) this.homeStats.goals++;
        else this.awayStats.goals++;
        const taker = this.players.find((p) => p.side === side && !p.isGK) ?? this.players[0];
        this.pushEvent({
          type: 'goal',
          side,
          playerId: taker.id,
          playerName: taker.player.name,
          text: `Penalty shootout winner! ${side === 'home' ? this.homeClub.name : this.awayClub.name} clinch the tie via ${taker.player.lastName}.`,
          isHighlight: true,
        });
      }
      this.phase = 'fulltime';
      this.syncDerivedStats();
      this.pushEvent({
        type: 'fulltime',
        side: 'neutral',
        text: `Full-time: ${this.homeClub.name} ${this.homeStats.goals} - ${this.awayStats.goals} ${this.awayClub.name}.`,
      });
      this.sfxQueue.push({ type: 'whistle_full', power: 1.0, x: 0, z: 0 });
    }
  }

  private maybeAutoSub(side: 'home' | 'away'): void {
    if (side === this.userSide) return;
    const used = side === 'home' ? this.homeSubsUsed : this.awaySubsUsed;
    const bench = side === 'home' ? this.homeBench : this.awayBench;
    if (used >= 3 || bench.length === 0) return;
    const tired = [...this.players]
      .filter((p) => p.side === side && !p.sentOff && !p.isGK && (p.stamina < 62 || p.injured))
      .sort((a, b) => a.stamina - b.stamina)[0];
    if (!tired) return;
    const sub = bench.find((b) => POSITION_GROUP[b.position] === POSITION_GROUP[tired.player.position]) ?? bench[0];
    if (sub) this.makeSubstitution(side, tired.id, sub.id);
  }

  private updatePlayers(dt: number): void {
    const owner = this.ball.ownerId ? this.players.find((p) => p.id === this.ball.ownerId) ?? null : null;
    const homeHasBall = owner?.side === 'home';
    const awayHasBall = owner?.side === 'away';

    // Identify closest 2 pressers per defending side (prevents bee-swarm)
    const getPressers = (side: 'home' | 'away') => {
      const tactics = this.tacticsFor(side);
      const count = tactics.pressing > 76 ? 2 : 1;
      return this.players
        .filter((p) => p.side === side && !p.sentOff && !p.isGK && p.stunTimer <= 0)
        .sort((a, b) => Math.hypot(a.x - this.ball.x, a.z - this.ball.z) - Math.hypot(b.x - this.ball.x, b.z - this.ball.z))
        .slice(0, count)
        .map((p) => p.id);
    };
    const homePressers = homeHasBall ? [] : getPressers('home');
    const awayPressers = awayHasBall ? [] : getPressers('away');

    for (const sp of this.players) {
      if (sp.sentOff) continue;
      if (sp.animTimer > 0) sp.animTimer = Math.max(0, sp.animTimer - dt);
      if (sp.tackleCooldown > 0) sp.tackleCooldown = Math.max(0, sp.tackleCooldown - dt);
      if (sp.decisionCooldown > 0) sp.decisionCooldown = Math.max(0, sp.decisionCooldown - dt);

      if (sp.y > 0) {
        sp.y = Math.max(0, sp.y - 3.8 * dt);
      }

      if (sp.stunTimer > 0) {
        sp.stunTimer = Math.max(0, sp.stunTimer - dt);
        sp.vx *= 0.85;
        sp.vz *= 0.85;
        sp.anim = sp.injured ? 'injured' : 'tackle';
        continue;
      }

      const paceFactor = (sp.player.attributes.pace * 0.55 + sp.player.attributes.acceleration * 0.45) / 100;
      const staminaFactor = 0.72 + (sp.stamina / 100) * 0.28;
      const diffFactor = this.difficultyScale(sp.side);
      const injFactor = sp.injured ? 0.62 : 1.0;
      const maxSpeed = (6.1 + paceFactor * 3.1) * staminaFactor * Math.sqrt(diffFactor) * injFactor;

      const teamHasBall = sp.side === 'home' ? homeHasBall : awayHasBall;
      const oppHasBall = sp.side === 'home' ? awayHasBall : homeHasBall;

      if (sp.isGK) {
        this.updateGoalkeeper(sp, maxSpeed * 0.9, dt);
        continue;
      }

      if (owner?.id === sp.id) {
        // Ball carrier AI
        this.updateBallCarrier(sp, maxSpeed * 0.9, dt);
        continue;
      }

      const pressers = sp.side === 'home' ? homePressers : awayPressers;
      const instr = this.tacticsFor(sp.side).instructions[sp.id];
      const isAggressive = instr === 'Press aggressively' && Math.hypot(sp.x - this.ball.x, sp.z - this.ball.z) < 20;

      if (!teamHasBall && (pressers.includes(sp.id) || isAggressive)) {
        // Predict ball intercept point slightly
        const leadT = owner ? 0.22 : 0.35;
        const tx = clamp(this.ball.x + this.ball.vx * leadT, -HALF_L + 1, HALF_L - 1);
        const tz = clamp(this.ball.z + this.ball.vz * leadT, -HALF_W + 1, HALF_W - 1);
        const dist = Math.hypot(tx - sp.x, tz - sp.z);
        this.steerPlayerToward(sp, tx, tz, dist > 3 ? maxSpeed : maxSpeed * 0.85, dt);

        // Attempt tackle on ball carrier
        if (owner && owner.side !== sp.side && sp.tackleCooldown <= 0 && dist < 1.35) {
          this.attemptTackle(sp, owner);
        }
      } else {
        // Move to tactical anchor with soft teammate spacing
        const anchor = this.computeAnchor(sp, teamHasBall, oppHasBall);
        let ax = anchor.x;
        let az = anchor.z;
        for (const other of this.players) {
          if (other.id === sp.id || other.sentOff || other.side !== sp.side) continue;
          const dx = sp.x - other.x;
          const dz = sp.z - other.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.01 && d < 5.2) {
            const push = (5.2 - d) * 0.45;
            ax += (dx / d) * push;
            az += (dz / d) * push;
          }
        }
        const dist = Math.hypot(ax - sp.x, az - sp.z);
        const targetSpeed = dist > 12 ? maxSpeed * 0.92 : dist > 4 ? maxSpeed * 0.68 : maxSpeed * 0.38;
        this.steerPlayerToward(sp, ax, az, targetSpeed, dt);
        if (dist < 1.5 && sp.animTimer <= 0) {
          sp.facing = Math.atan2(this.ball.x - sp.x, this.ball.z - sp.z);
        }
      }
    }
  }

  private updateGoalkeeper(gk: SimPlayer, maxSpeed: number, dt: number): void {
    const ar = this.attacksRight(gk.side);
    const goalX = ar ? -HALF_L : HALF_L;
    const owner = this.ball.ownerId ? this.players.find((p) => p.id === this.ball.ownerId) : null;

    if (owner?.id === gk.id) {
      gk.facing = ar ? Math.PI / 2 : -Math.PI / 2;
      gk.vx *= 0.8;
      gk.vz *= 0.8;
      if (gk.decisionCooldown <= 0) {
        const targets = this.players.filter((p) => p.side === gk.side && !p.sentOff && !p.isGK);
        const buildUp = this.tacticsFor(gk.side).buildUp;
        targets.sort((a, b) => {
          const da = Math.abs(a.x - gk.x);
          const db = Math.abs(b.x - gk.x);
          return buildUp === 'Short Passing' ? da - db : db - da;
        });
        const chosen = targets[this.rng.int(0, Math.min(3, targets.length - 1))];
        if (chosen) {
          this.executePass(gk, chosen, buildUp === 'Short Passing' ? 0.65 : 0.95, buildUp !== 'Short Passing');
          gk.decisionCooldown = 0.9;
        }
      }
      return;
    }

    // Intercept loose/incoming shot
    const movingTowardGoal = ar ? this.ball.vx < -4 : this.ball.vx > 4;
    const distToGoal = Math.abs(this.ball.x - goalX);
    if (!owner && movingTowardGoal && distToGoal < 26) {
      const tHit = (goalX + (ar ? 1.4 : -1.4) - this.ball.x) / this.ball.vx;
      if (tHit > 0 && tHit < 1.8) {
        const predZ = clamp(this.ball.z + this.ball.vz * tHit, -GOAL_HALF_W, GOAL_HALF_W);
        const predY = Math.max(BALL_RADIUS, this.ball.y + this.ball.vy * tHit - 0.5 * 14.2 * tHit * tHit);
        this.steerPlayerToward(gk, goalX + (ar ? 1.4 : -1.4), predZ, maxSpeed * 1.15, dt);

        if (Math.hypot(this.ball.x - gk.x, this.ball.z - gk.z) < 2.25 && predY < 2.55) {
          const skill = (gk.player.attributes.reflexes + gk.player.attributes.diving + gk.player.attributes.handling) / 300;
          const speedPenalty = clamp((Math.hypot(this.ball.vx, this.ball.vz) - 20) * 0.02, 0, 0.28);
          const saveProb = clamp(0.46 + skill * 0.42 * this.difficultyScale(gk.side) - speedPenalty - (this.ball.shotXg * 0.28), 0.16, 0.88);
          if (this.ball.isShot) {
            const shotStats = this.ball.shotSide === 'home' ? this.homeStats : this.awayStats;
            shotStats.shotsOnTarget++;
            this.ball.isShot = false;
            if (this.rng.chance(saveProb)) {
              const gkStats = gk.side === 'home' ? this.homeStats : this.awayStats;
              gkStats.saves++;
              gk.saves++;
              gk.rating = clamp(gk.rating + 0.35, 4.0, 10.0);
              const diveLeft = this.ball.z - gk.z < 0;
              gk.anim = diveLeft ? 'gk_dive_l' : 'gk_dive_r';
              gk.animTimer = 0.65;
              this.sfxQueue.push({ type: 'save', power: 0.8, x: gk.x, z: gk.z });
              this.cameraTraumaRequest = Math.max(this.cameraTraumaRequest, 0.25);
              if (this.rng.chance(0.55)) {
                // Clean catch
                this.ball.ownerId = gk.id;
                this.ball.vx = 0;
                this.ball.vy = 0;
                this.ball.vz = 0;
                gk.decisionCooldown = 0.9;
              } else {
                // Parry wide
                this.ball.vx = (ar ? 1 : -1) * this.rng.float(7, 13);
                this.ball.vy = this.rng.float(2.5, 5.5);
                this.ball.vz = (diveLeft ? -1 : 1) * this.rng.float(5, 11);
                this.ball.lastTouchSide = gk.side;
                this.ball.lastTouchPlayerId = gk.id;
              }
              this.pushEvent({
                type: 'save',
                side: gk.side,
                playerId: gk.id,
                playerName: gk.player.name,
                text: `Brilliant save by ${gk.player.lastName} to deny a close effort!`,
                isHighlight: true,
              });
              return;
            }
          }
        }
        return;
      }
    }

    const anchor = this.computeAnchor(gk, false, true);
    this.steerPlayerToward(gk, anchor.x, anchor.z, maxSpeed * 0.72, dt);
    if (gk.animTimer <= 0) {
      gk.facing = Math.atan2(this.ball.x - gk.x, this.ball.z - gk.z);
      if (Math.hypot(gk.vx, gk.vz) < 0.8) gk.anim = 'gk_ready';
    }
  }

  private updateBallCarrier(sp: SimPlayer, maxSpeed: number, dt: number): void {
    const ar = this.attacksRight(sp.side);
    const targetGoalX = ar ? HALF_L : -HALF_L;
    const distToGoal = Math.hypot(targetGoalX - sp.x, 0 - sp.z);
    const tactics = this.tacticsFor(sp.side);

    // Find nearest opponent pressure
    let nearestOppDist = 99;
    let nearestOpp: SimPlayer | null = null;
    for (const o of this.players) {
      if (o.side === sp.side || o.sentOff) continue;
      const d = Math.hypot(o.x - sp.x, o.z - sp.z);
      if (d < nearestOppDist) {
        nearestOppDist = d;
        nearestOpp = o;
      }
    }

    // Dribble vector: toward goal, steering slightly away from immediate defender
    let tx = targetGoalX - (ar ? 8 : -8);
    let tz = clamp(sp.z * 0.72, -HALF_W + 6, HALF_W - 6);
    if (nearestOpp && nearestOppDist < 6.5) {
      const avoidZ = sp.z >= nearestOpp.z ? 6.5 : -6.5;
      tz = clamp(sp.z + avoidZ, -HALF_W + 4, HALF_W - 4);
    }
    this.steerPlayerToward(sp, tx, tz, maxSpeed, dt);
    if (sp.animTimer <= 0) sp.anim = 'dribble';

    if (sp.decisionCooldown > 0) return;

    const tempoDelay = clamp(1.15 - (tactics.tempo / 100) * 0.65, 0.35, 1.05);
    sp.decisionCooldown = tempoDelay * this.rng.float(0.65, 1.3);

    // 1. Evaluate shooting
    const anglePenalty = Math.abs(sp.z) / 28;
    const shootRange = 26 + (sp.player.attributes.longShots - 60) * 0.28 + (tactics.mentality === 'Ultra Attacking' ? 4 : 0);
    if (distToGoal < shootRange && anglePenalty < 0.86) {
      const shotChance = clamp((shootRange - distToGoal) / shootRange * 0.78 + (nearestOppDist < 3 ? 0.22 : 0.16) - anglePenalty * 0.34, 0.14, 0.88);
      if (this.rng.chance(shotChance)) {
        this.executeShot(sp);
        return;
      }
    }

    // 2. Evaluate wing cross
    const inCrossingZone = (ar ? sp.x > HALF_L - 22 : sp.x < -HALF_L + 22) && Math.abs(sp.z) > 19;
    if (inCrossingZone && this.rng.chance(0.68)) {
      const boxMates = this.players.filter(
        (m) => m.side === sp.side && !m.sentOff && !m.isGK && m.id !== sp.id && Math.abs(m.x - targetGoalX) < 20 && Math.abs(m.z) < 13
      );
      if (boxMates.length > 0) {
        const target = this.rng.pick(boxMates);
        this.executePass(sp, target, 0.85, true);
        return;
      }
    }

    // 3. Evaluate passing options
    const mates = this.players.filter((m) => m.side === sp.side && !m.sentOff && m.id !== sp.id);
    let bestMate: SimPlayer | null = null;
    let bestScore = -999;
    for (const m of mates) {
      const d = Math.hypot(m.x - sp.x, m.z - sp.z);
      if (d < 5 || d > 44) continue;
      if (m.isGK && (ar ? sp.x > -10 : sp.x < 10)) continue;
      const forwardGain = ar ? m.x - sp.x : sp.x - m.x;
      // Check how open receiver is
      let minDef = 20;
      for (const o of this.players) {
        if (o.side === sp.side || o.sentOff) continue;
        minDef = Math.min(minDef, Math.hypot(o.x - m.x, o.z - m.z));
      }
      const distPref = tactics.buildUp === 'Short Passing' ? -Math.abs(d - 14) * 0.7 : tactics.buildUp === 'Long Ball' ? (d > 22 ? 8 : -2) : -Math.abs(d - 20) * 0.4;
      const score = forwardGain * (tactics.buildUp === 'Short Passing' ? 0.55 : 0.95) + minDef * 1.9 + distPref + this.rng.float(-5, 5);
      if (score > bestScore) {
        bestScore = score;
        bestMate = m;
      }
    }

    const passDesire = nearestOppDist < 4.5 ? 0.88 : tactics.buildUp === 'Short Passing' ? 0.78 : 0.62;
    if (bestMate && bestScore > -4 && this.rng.chance(passDesire)) {
      const d = Math.hypot(bestMate.x - sp.x, bestMate.z - sp.z);
      const lofted = d > 28 && this.rng.chance(0.55);
      this.executePass(sp, bestMate, clamp(d / 34, 0.35, 0.98), lofted);
    }
  }

  private executePass(from: SimPlayer, to: SimPlayer, power: number, lofted = false): void {
    const stats = from.side === 'home' ? this.homeStats : this.awayStats;
    stats.passesAttempted++;
    from.passes++;

    const dx = to.x + to.vx * 0.35 - from.x;
    const dz = to.z + to.vz * 0.35 - from.z;
    const dist = Math.max(1, Math.hypot(dx, dz));
    const speed = (17.5 + power * 14.5) * (lofted ? 0.92 : 1.0);
    const skill = ((lofted ? from.player.attributes.longPassing : from.player.attributes.shortPassing) + from.player.attributes.vision) / 200;
    const spread = (1.0 - skill * 0.88) * 0.08;
    const angle = Math.atan2(dx, dz) + this.rng.float(-spread, spread);

    this.ball.ownerId = null;
    this.ball.isShot = false;
    this.ball.prevTouchPlayerId = this.ball.lastTouchPlayerId;
    this.ball.prevTouchSide = this.ball.lastTouchSide;
    this.ball.lastTouchPlayerId = from.id;
    this.ball.lastTouchSide = from.side;

    this.ball.x = from.x + Math.sin(angle) * 0.65;
    this.ball.z = from.z + Math.cos(angle) * 0.65;
    this.ball.y = BALL_RADIUS + (lofted ? 0.2 : 0);
    this.ball.vx = Math.sin(angle) * speed;
    this.ball.vz = Math.cos(angle) * speed;
    this.ball.vy = lofted ? clamp(dist * 0.22, 4.5, 9.2) : this.rng.float(0.2, 1.1);
    this.ball.spinY = this.rng.float(-3, 3);
    this.ball.spinX = speed * 1.4;

    from.facing = angle;
    from.anim = 'pass';
    from.animTimer = 0.32;
    this.sfxQueue.push({ type: 'kick', power: power * 0.7, x: from.x, z: from.z });
  }

  private executeShot(sp: SimPlayer): void {
    const ar = this.attacksRight(sp.side);
    const goalX = ar ? HALF_L : -HALF_L;
    const dist = Math.max(2, Math.hypot(goalX - sp.x, sp.z));
    const stats = sp.side === 'home' ? this.homeStats : this.awayStats;
    stats.shots++;
    sp.shots++;

    const angleQuality = clamp(1 - Math.abs(sp.z) / 24, 0.2, 1);
    const xg = clamp(Number((Math.pow(clamp(1 - dist / 34, 0.08, 0.95), 2.1) * angleQuality * 0.82 + 0.03).toFixed(2)), 0.02, 0.78);
    stats.xg = Number((stats.xg + xg).toFixed(2));

    const finishSkill = (sp.player.attributes.finishing * 0.6 + sp.player.attributes.shotPower * 0.2 + sp.player.attributes.longShots * 0.2) / 100;
    const aimCorner = this.rng.chance(0.5) ? -1 : 1;
    const idealZ = aimCorner * this.rng.float(1.4, GOAL_HALF_W - 0.55);
    const err = (1 - finishSkill * 0.76 * Math.sqrt(this.difficultyScale(sp.side))) * (dist * 0.22 + 1.1);
    const targetZ = idealZ + this.rng.float(-err, err);
    const targetY = this.rng.float(0.45, GOAL_HEIGHT + (err > 1.8 ? 1.6 : 0.35));

    const speed = clamp(24 + (sp.player.attributes.shotPower / 100) * 11, 23, 36);
    const dx = goalX - sp.x;
    const dz = targetZ - sp.z;
    const horiz = Math.max(1, Math.hypot(dx, dz));
    const flightT = horiz / speed;

    this.ball.ownerId = null;
    this.ball.prevTouchPlayerId = this.ball.lastTouchPlayerId;
    this.ball.prevTouchSide = this.ball.lastTouchSide;
    this.ball.lastTouchPlayerId = sp.id;
    this.ball.lastTouchSide = sp.side;
    this.ball.isShot = true;
    this.ball.shotXg = xg;
    this.ball.shotShooterId = sp.id;
    this.ball.shotSide = sp.side;

    this.ball.x = sp.x + (dx / horiz) * 0.7;
    this.ball.z = sp.z + (dz / horiz) * 0.7;
    this.ball.y = BALL_RADIUS + 0.15;
    this.ball.vx = (dx / horiz) * speed;
    this.ball.vz = (dz / horiz) * speed;
    this.ball.vy = clamp((targetY + 0.5 * 14.2 * flightT * flightT) / flightT, 1.5, 11.5);
    this.ball.spinY = aimCorner * (sp.player.attributes.curve / 100) * 8;
    this.ball.spinX = speed * 2.2;

    sp.facing = Math.atan2(dx, dz);
    sp.anim = 'shoot';
    sp.animTimer = 0.42;
    this.cameraTraumaRequest = Math.max(this.cameraTraumaRequest, 0.18);
    this.sfxQueue.push({ type: 'kick', power: 1.0, x: sp.x, z: sp.z });
  }

  private attemptTackle(def: SimPlayer, att: SimPlayer): void {
    def.tackleCooldown = 1.6;
    def.anim = 'tackle';
    def.animTimer = 0.38;
    const defSkill = (def.player.attributes.tackling * 0.5 + def.player.attributes.interceptions * 0.3 + def.player.attributes.strength * 0.2) / 100;
    const attSkill = (att.player.attributes.dribbling * 0.5 + att.player.attributes.balance * 0.3 + att.player.attributes.agility * 0.2) / 100;
    const winProb = clamp(0.42 + (defSkill - attSkill) * 0.55 * this.difficultyScale(def.side), 0.18, 0.78);
    const defStats = def.side === 'home' ? this.homeStats : this.awayStats;

    if (this.rng.chance(winProb)) {
      defStats.tackles++;
      def.tackles++;
      def.rating = clamp(def.rating + 0.06, 4.0, 9.8);
      this.ball.ownerId = def.id;
      this.ball.isShot = false;
      this.ball.lastTouchPlayerId = def.id;
      this.ball.lastTouchSide = def.side;
      att.stunTimer = 0.45;
      def.decisionCooldown = 0.4;
      this.sfxQueue.push({ type: 'tackle', power: 0.7, x: def.x, z: def.z });
    } else if (this.rng.chance(0.14)) {
      // Foul!
      defStats.fouls++;
      def.rating = clamp(def.rating - 0.15, 4.0, 10.0);
      att.stunTimer = 0.7;
      this.sfxQueue.push({ type: 'whistle_short', power: 0.65, x: def.x, z: def.z });
      if (this.rng.chance(0.28)) {
        def.yellowCards++;
        defStats.yellowCards++;
        if (def.yellowCards >= 2) {
          def.sentOff = true;
          defStats.redCards++;
          this.pushEvent({
            type: 'red',
            side: def.side,
            playerId: def.id,
            playerName: def.player.name,
            text: `RED CARD! ${def.player.lastName} is sent off after a second booking.`,
            isHighlight: true,
          });
        } else {
          this.pushEvent({
            type: 'yellow',
            side: def.side,
            playerId: def.id,
            playerName: def.player.name,
            text: `Yellow card shown to ${def.player.lastName} for a late challenge.`,
          });
        }
      }
      // Rare minor injury knock
      if (this.rng.chance(0.06) && !att.injured) {
        att.injured = true;
        this.pushEvent({
          type: 'injury',
          side: att.side,
          playerId: att.id,
          playerName: att.player.name,
          text: `${att.player.lastName} is carrying a knock and may need substitution.`,
          isHighlight: true,
        });
      }
      // Keep ball with fouled team
      this.ball.ownerId = att.id;
    } else {
      def.stunTimer = 0.35;
    }
  }

  private steerPlayerToward(sp: SimPlayer, tx: number, tz: number, maxSpeed: number, dt: number): void {
    const dx = tx - sp.x;
    const dz = tz - sp.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) {
      sp.vx *= Math.exp(-8 * dt);
      sp.vz *= Math.exp(-8 * dt);
    } else {
      const desiredSpeed = Math.min(maxSpeed, dist * 3.8);
      const dvx = (dx / dist) * desiredSpeed;
      const dvz = (dz / dist) * desiredSpeed;
      const accel = 1 - Math.exp(-7.5 * dt);
      sp.vx += (dvx - sp.vx) * accel;
      sp.vz += (dvz - sp.vz) * accel;
    }

    const oldX = sp.x;
    const oldZ = sp.z;
    sp.x = clamp(sp.x + sp.vx * dt, -HALF_L - 1.5, HALF_L + 1.5);
    sp.z = clamp(sp.z + sp.vz * dt, -HALF_W - 1.5, HALF_W + 1.5);
    const moved = Math.hypot(sp.x - oldX, sp.z - oldZ);
    sp.distanceM += moved;

    const speed = Math.hypot(sp.vx, sp.vz);
    if (speed > 0.35 && sp.animTimer <= 0) {
      sp.facing = Math.atan2(sp.vx, sp.vz);
    }

    // Distance-synced gait phase (never skates!)
    sp.gaitPhase += moved * 2.55;

    // Stamina drain
    const stamResist = 0.65 + ((100 - sp.player.attributes.stamina) / 100) * 0.7;
    const drain = (speed > 6.6 ? 0.24 : speed > 3.2 ? 0.08 : -0.04) * stamResist;
    sp.stamina = clamp(sp.stamina - drain * dt, 18, 100);

    if (sp.animTimer <= 0) {
      if (speed > 6.8) sp.anim = 'sprint';
      else if (speed > 3.2) sp.anim = 'run';
      else if (speed > 0.6) sp.anim = 'walk';
      else sp.anim = sp.isGK ? 'gk_ready' : 'idle';
    }
  }

  private updateBall(dt: number): void {
    if (this.ball.ownerId) {
      const owner = this.players.find((p) => p.id === this.ball.ownerId);
      if (owner && !owner.sentOff) {
        const dribbleOffset = 0.62 + Math.sin(owner.gaitPhase) * 0.14;
        this.ball.x = owner.x + Math.sin(owner.facing) * dribbleOffset;
        this.ball.z = owner.z + Math.cos(owner.facing) * dribbleOffset;
        this.ball.y = BALL_RADIUS;
        this.ball.vx = owner.vx;
        this.ball.vz = owner.vz;
        this.ball.vy = 0;
        this.ball.spinX = Math.hypot(owner.vx, owner.vz) * 1.6;
        return;
      }
      this.ball.ownerId = null;
    }

    this.stepBallFree(dt);

    // Check goal line & post collisions
    if (Math.abs(this.ball.x) >= HALF_L - BALL_RADIUS) {
      const rightGoal = this.ball.x > 0;
      const inPosts = Math.abs(this.ball.z) < GOAL_HALF_W - BALL_RADIUS * 0.6;
      const underBar = this.ball.y < GOAL_HEIGHT - BALL_RADIUS * 0.5;
      const hitPost = Math.abs(Math.abs(this.ball.z) - GOAL_HALF_W) < 0.28 && this.ball.y <= GOAL_HEIGHT + 0.22;
      const hitBar = inPosts && Math.abs(this.ball.y - GOAL_HEIGHT) < 0.28;

      if (hitPost || hitBar) {
        this.ball.vx *= -0.62;
        this.ball.vy = Math.abs(this.ball.vy) * 0.4 + 2.2;
        this.ball.vz += this.rng.float(-3, 3);
        this.ball.x = rightGoal ? HALF_L - 0.45 : -HALF_L + 0.45;
        this.ball.isShot = false;
        this.cameraTraumaRequest = Math.max(this.cameraTraumaRequest, 0.35);
        this.hitstopTimer = 0.04;
        this.sfxQueue.push({ type: 'post', power: 0.9, x: this.ball.x, z: this.ball.z });
        return;
      }

      if (inPosts && underBar && Math.abs(this.ball.x) > HALF_L + BALL_RADIUS * 0.5) {
        const scoringSide: 'home' | 'away' =
          (rightGoal && this.attacksRight('home')) || (!rightGoal && !this.attacksRight('home')) ? 'home' : 'away';
        this.handleGoal(scoringSide);
        return;
      }

      if (Math.abs(this.ball.x) > HALF_L + 0.6) {
        // Missed shot -> corner or goal kick
        if (this.ball.isShot && this.ball.shotXg >= 0.2) {
          const shooter = this.players.find((p) => p.id === this.ball.shotShooterId);
          this.pushEvent({
            type: 'miss',
            side: this.ball.shotSide ?? 'neutral',
            playerId: shooter?.id,
            playerName: shooter?.player.name,
            text: `${shooter?.player.lastName ?? 'Forward'} fires narrowly wide of the post.`,
          });
        }
        const defendingSide: 'home' | 'away' = rightGoal === this.attacksRight('home') ? 'away' : 'home';
        const isCorner = this.ball.lastTouchSide === defendingSide;
        this.ball.isShot = false;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.vz = 0;
        if (isCorner) {
          const atkSide = defendingSide === 'home' ? 'away' : 'home';
          if (atkSide === 'home') this.homeStats.corners++;
          else this.awayStats.corners++;
          const taker = this.players.find((p) => p.side === atkSide && !p.sentOff && !p.isGK) ?? this.players[0];
          const cz = this.ball.z >= 0 ? HALF_W - 1.2 : -HALF_W + 1.2;
          const cx = rightGoal ? HALF_L - 1.2 : -HALF_L + 1.2;
          taker.x = cx;
          taker.z = cz;
          this.ball.x = cx;
          this.ball.z = cz;
          this.ball.y = BALL_RADIUS;
          this.ball.ownerId = taker.id;
          taker.decisionCooldown = 0.25;
        } else {
          const gk = this.players.find((p) => p.side === defendingSide && p.isGK) ?? this.players[0];
          gk.x = rightGoal ? HALF_L - 5.5 : -HALF_L + 5.5;
          gk.z = 0;
          this.ball.x = gk.x;
          this.ball.z = 0;
          this.ball.y = BALL_RADIUS;
          this.ball.ownerId = gk.id;
          gk.decisionCooldown = 0.45;
        }
        return;
      }
    }

    // Touchline throw-in
    if (Math.abs(this.ball.z) > HALF_W + 0.5) {
      const throwSide: 'home' | 'away' = this.ball.lastTouchSide === 'home' ? 'away' : 'home';
      const tz = this.ball.z > 0 ? HALF_W - 0.8 : -HALF_W + 0.8;
      const tx = clamp(this.ball.x, -HALF_L + 4, HALF_L - 4);
      const taker = [...this.players]
        .filter((p) => p.side === throwSide && !p.sentOff && !p.isGK)
        .sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz))[0];
      this.ball.isShot = false;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.x = tx;
      this.ball.z = tz;
      this.ball.y = BALL_RADIUS;
      if (taker) {
        taker.x = tx;
        taker.z = tz;
        this.ball.ownerId = taker.id;
        taker.decisionCooldown = 0.3;
      }
      return;
    }

    // Check player pickup / interception / header
    if (this.ball.y < 2.25) {
      for (const sp of this.players) {
        if (sp.sentOff || sp.stunTimer > 0) continue;
        // Avoid instant re-pickup by passer
        if (sp.id === this.ball.lastTouchPlayerId && sp.animTimer > 0.16) continue;
        const d = Math.hypot(sp.x - this.ball.x, sp.z - this.ball.z);
        const isTeammate = this.ball.lastTouchSide === sp.side;
        const ballSpeed = Math.hypot(this.ball.vx, this.ball.vz);
        // Teammates control passes cleanly; opponents need tight positioning to intercept crisp passes/shots
        const reach = isTeammate ? 1.38 : this.ball.isShot ? 0.48 : ballSpeed > 18 ? 0.58 : 0.76;
        if (d < reach && this.ball.y < (sp.isGK ? 2.2 : 1.75)) {
          if (this.ball.y > 1.25 && !sp.isGK) {
            sp.anim = 'jump';
            sp.animTimer = 0.4;
            sp.y = 0.65;
          }
          if (this.ball.lastTouchSide && isTeammate) {
            const st = sp.side === 'home' ? this.homeStats : this.awayStats;
            st.passesCompleted++;
            sp.rating = clamp(sp.rating + 0.01, 4.0, 9.8);
          } else if (this.ball.lastTouchSide && !isTeammate) {
            const st = sp.side === 'home' ? this.homeStats : this.awayStats;
            st.interceptions++;
            sp.rating = clamp(sp.rating + 0.03, 4.0, 9.8);
          }
          this.ball.ownerId = sp.id;
          this.ball.isShot = false;
          sp.decisionCooldown = Math.max(sp.decisionCooldown, 0.22);
          break;
        }
      }
    }
  }

  private stepBallFree(dt: number): void {
    const gravity = 14.2;
    this.ball.vy -= gravity * dt;

    // Magnus curve from spinY
    if (this.ball.y > BALL_RADIUS + 0.05) {
      this.ball.vx += -this.ball.vz * this.ball.spinY * 0.025 * dt;
      this.ball.vz += this.ball.vx * this.ball.spinY * 0.025 * dt;
      this.ball.spinY *= Math.exp(-0.9 * dt);
    }

    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;
    this.ball.z += this.ball.vz * dt;

    if (this.ball.y <= BALL_RADIUS) {
      this.ball.y = BALL_RADIUS;
      if (this.ball.vy < -1.8) {
        this.ball.vy = -this.ball.vy * (this.weather === 'Rain' ? 0.56 : 0.62);
      } else {
        this.ball.vy = 0;
      }
      const friction = this.weather === 'Rain' ? 1.15 : 1.55;
      const damp = Math.exp(-friction * dt);
      this.ball.vx *= damp;
      this.ball.vz *= damp;
    } else {
      const drag = Math.exp(-0.22 * dt);
      this.ball.vx *= drag;
      this.ball.vz *= drag;
    }

    // Clamp inside goal net if celebrating
    if (this.phase === 'goal_celebration') {
      if (Math.abs(this.ball.x) > HALF_L + GOAL_DEPTH - BALL_RADIUS) {
        this.ball.x = Math.sign(this.ball.x) * (HALF_L + GOAL_DEPTH - BALL_RADIUS);
        this.ball.vx *= -0.25;
      }
      if (Math.abs(this.ball.z) > GOAL_HALF_W - BALL_RADIUS && Math.abs(this.ball.x) > HALF_L) {
        this.ball.z = Math.sign(this.ball.z) * (GOAL_HALF_W - BALL_RADIUS);
        this.ball.vz *= -0.25;
      }
    }
  }

  private handleGoal(scoringSide: 'home' | 'away'): void {
    const stats = scoringSide === 'home' ? this.homeStats : this.awayStats;
    stats.goals++;
    if (this.ball.isShot) stats.shotsOnTarget++;
    const xg = this.ball.shotXg || 0.25;

    const scorer =
      this.players.find((p) => p.id === this.ball.shotShooterId && p.side === scoringSide) ??
      this.players.find((p) => p.id === this.ball.lastTouchPlayerId && p.side === scoringSide) ??
      this.players.find((p) => p.side === scoringSide && !p.isGK) ??
      this.players[0];

    const assister =
      this.ball.prevTouchSide === scoringSide && this.ball.prevTouchPlayerId && this.ball.prevTouchPlayerId !== scorer.id
        ? this.players.find((p) => p.id === this.ball.prevTouchPlayerId)
        : undefined;

    scorer.goals++;
    scorer.rating = clamp(scorer.rating + 1.15, 4.0, 10.0);
    if (assister) {
      assister.assists++;
      assister.rating = clamp(assister.rating + 0.55, 4.0, 10.0);
    }

    const oppGk = this.players.find((p) => p.side !== scoringSide && p.isGK);
    if (oppGk) oppGk.rating = clamp(oppGk.rating - 0.3, 4.0, 10.0);

    const minute = Math.max(1, Math.min(90, Math.ceil(this.matchMinute)));
    this.pushEvent({
      type: 'goal',
      side: scoringSide,
      playerId: scorer.id,
      playerName: scorer.player.name,
      secondaryPlayerId: assister?.id,
      secondaryPlayerName: assister?.player.name,
      xg,
      isHighlight: true,
      text: assister
        ? `GOAL! ${scorer.player.name} finishes from ${assister.player.lastName}'s pass (${scoringSide === 'home' ? this.homeClub.shortName : this.awayClub.shortName}).`
        : `GOAL! ${scorer.player.name} strikes for ${scoringSide === 'home' ? this.homeClub.name : this.awayClub.name}!`,
    });

    this.lastGoalReplay = this.replayBuffer.map((f) => ({
      ...f,
      players: new Float32Array(f.players),
      anims: new Uint8Array(f.anims),
      gaits: new Float32Array(f.gaits),
    }));
    this.lastGoalScorerId = scorer.id;
    this.goalBanner = { scorer: scorer.player.name, assist: assister?.player.name, minute, side: scoringSide, xg };
    this.kickoffSide = scoringSide === 'home' ? 'away' : 'home';
    this.phase = 'goal_celebration';
    this.phaseTimer = 2.6;
    this.ball.isShot = false;
    this.ball.vx *= 0.25;
    this.ball.vz *= 0.25;
    this.hitstopTimer = 0.06;
    this.cameraTraumaRequest = 0.65;
    this.sfxQueue.push({ type: 'goal', power: 1.0, x: this.ball.x, z: this.ball.z });
  }

  private syncDerivedStats(): void {
    const totalPoss = this.homePossTicks + this.awayPossTicks;
    this.homeStats.possessionPct = Math.round((this.homePossTicks / totalPoss) * 100);
    this.awayStats.possessionPct = 100 - this.homeStats.possessionPct;
    this.homeStats.passAccuracy = this.homeStats.passesAttempted
      ? Math.round((this.homeStats.passesCompleted / this.homeStats.passesAttempted) * 100)
      : 0;
    this.awayStats.passAccuracy = this.awayStats.passesAttempted
      ? Math.round((this.awayStats.passesCompleted / this.awayStats.passesAttempted) * 100)
      : 0;

    let hd = 0;
    let ad = 0;
    for (const p of [...this.players, ...this.subbedOffPlayers]) {
      if (p.side === 'home') hd += p.distanceM;
      else ad += p.distanceM;
    }
    this.homeStats.distanceKm = Number((hd / 100).toFixed(1));
    this.awayStats.distanceKm = Number((ad / 100).toFixed(1));
  }

  /** Fast-forward remaining match using the exact same tactical & rating engine */
  instantSimulateRemaining(): MatchResult {
    if (this.phase === 'prematch') this.startMatch();
    if (this.phase === 'halftime') this.startSecondHalf();
    let safety = 0;
    while (this.phase !== 'fulltime' && safety < 18000) {
      if (this.phase === 'halftime') this.startSecondHalf();
      this.step(0.05);
      safety++;
    }
    if (this.phase !== 'fulltime') {
      this.phase = 'fulltime';
      this.syncDerivedStats();
    }
    return this.buildMatchResult();
  }

  getHUDSnapshot(): MatchSnapshotHUD {
    const owner = this.ball.ownerId ? this.players.find((p) => p.id === this.ball.ownerId) : null;
    const mapPlayer = (p: SimPlayer) => ({
      id: p.id,
      name: p.player.lastName,
      position: FORMATIONS[this.tacticsFor(p.side).formation][p.slotIndex]?.label ?? p.player.position,
      number: p.player.jerseyNumber,
      stamina: Math.round(p.stamina),
      rating: Number(p.rating.toFixed(1)),
      yellowCards: p.yellowCards,
      sentOff: p.sentOff,
      injured: p.injured,
      goals: p.goals,
    });
    return {
      phase: this.phase,
      half: this.half,
      minute: Math.floor(this.matchMinute),
      addedTime: this.addedTime,
      homeScore: this.homeStats.goals,
      awayScore: this.awayStats.goals,
      homePossession: this.homeStats.possessionPct,
      awayPossession: this.awayStats.possessionPct,
      ballOwnerName: owner ? `${owner.player.jerseyNumber} ${owner.player.lastName}` : '',
      ballOwnerSide: owner?.side ?? null,
      lastEvent: this.events[0] ?? null,
      events: this.events.slice(0, 24),
      goalBanner: this.goalBanner,
      homeStats: { ...this.homeStats },
      awayStats: { ...this.awayStats },
      homeSubsUsed: this.homeSubsUsed,
      awaySubsUsed: this.awaySubsUsed,
      homePlayers: this.players.filter((p) => p.side === 'home').sort((a, b) => a.slotIndex - b.slotIndex).map(mapPlayer),
      awayPlayers: this.players.filter((p) => p.side === 'away').sort((a, b) => a.slotIndex - b.slotIndex).map(mapPlayer),
      homeBench: [...this.homeBench],
      awayBench: [...this.awayBench],
      weather: this.weather,
    };
  }

  buildMatchResult(): MatchResult {
    this.syncDerivedStats();
    const all = [...this.players, ...this.subbedOffPlayers];
    const ratings: MatchPlayerRating[] = all.map((p) => {
      const won =
        (p.side === 'home' && this.homeStats.goals > this.awayStats.goals) ||
        (p.side === 'away' && this.awayStats.goals > this.homeStats.goals);
      const cleanSheet =
        (p.side === 'home' && this.awayStats.goals === 0) ||
        (p.side === 'away' && this.homeStats.goals === 0);
      const bonus = (won ? 0.3 : 0) + (cleanSheet && (p.isGK || POSITION_GROUP[p.player.position] === 'DEF') ? 0.35 : 0);
      return {
        playerId: p.id,
        name: p.player.name,
        position: p.player.position,
        side: p.side,
        rating: Number(clamp(p.rating + bonus, 4.2, 9.9).toFixed(1)),
        goals: p.goals,
        assists: p.assists,
        shots: p.shots,
        passes: p.passes,
        tackles: p.tackles,
        saves: p.saves,
        minutesPlayed: Math.max(1, (p.minutesOut ?? 90) - p.minutesIn),
        subbedOff: p.minutesOut !== null,
        subbedOn: p.subbedOn,
      };
    });
    ratings.sort((a, b) => b.rating - a.rating);
    const motm = ratings[0];
    return {
      homeGoals: this.homeStats.goals,
      awayGoals: this.awayStats.goals,
      homeStats: { ...this.homeStats },
      awayStats: { ...this.awayStats },
      events: [...this.events],
      ratings,
      motmPlayerId: motm?.playerId,
      motmName: motm?.name,
      weather: this.weather,
      attendance: this.attendance,
    };
  }
}

/** Fast statistical+tactical match simulator for background AI fixtures across the 40-club world */
export function quickSimulateFixture(
  homeClub: Club,
  awayClub: Club,
  allPlayers: Record<string, Player>,
  seed: number,
  knockout = false
): MatchResult {
  const rng = createPRNG(seed);
  const homeAdv = 2.6;
  const hStr = homeClub.overallRating + homeAdv + (homeClub.tactics.mentality === 'Attacking' ? 1.2 : 0);
  const aStr = awayClub.overallRating + (awayClub.tactics.mentality === 'Attacking' ? 1.0 : 0);
  const diff = (hStr - aStr) / 14;

  const hXg = clamp(1.38 + diff * 0.65 + rng.float(-0.45, 0.75), 0.25, 3.8);
  const aXg = clamp(1.08 - diff * 0.55 + rng.float(-0.4, 0.7), 0.2, 3.4);

  const poisson = (lambda: number) => {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= rng.next();
    } while (p > L && k < 8);
    return k - 1;
  };

  let homeGoals = poisson(hXg);
  let awayGoals = poisson(aXg);
  if (knockout && homeGoals === awayGoals) {
    if (rng.chance(0.5 + diff * 0.08)) homeGoals++;
    else awayGoals++;
  }

  const hPoss = clamp(Math.round(50 + diff * 6 + rng.int(-8, 8) + (homeClub.tactics.buildUp === 'Short Passing' ? 5 : 0)), 32, 68);
  const hStarters = homeClub.lineupIds.slice(0, 11).map((id) => allPlayers[id]).filter(Boolean);
  const aStarters = awayClub.lineupIds.slice(0, 11).map((id) => allPlayers[id]).filter(Boolean);

  const events: MatchEvent[] = [];
  const goalCounts: Record<string, number> = {};
  const assistCounts: Record<string, number> = {};

  const pickScorer = (list: Player[]) => {
    const weighted = list.filter((p) => p.position !== 'GK');
    const fwds = weighted.filter((p) => POSITION_GROUP[p.position] === 'FWD');
    const mids = weighted.filter((p) => POSITION_GROUP[p.position] === 'MID');
    const r = rng.next();
    if (r < 0.62 && fwds.length) return rng.pick(fwds);
    if (r < 0.9 && mids.length) return rng.pick(mids);
    return rng.pick(weighted.length ? weighted : list);
  };

  const addGoals = (count: number, side: 'home' | 'away', list: Player[], club: Club) => {
    for (let i = 0; i < count; i++) {
      const sc = pickScorer(list);
      const as = rng.chance(0.72) ? rng.pick(list.filter((p) => p.id !== sc.id && p.position !== 'GK')) : undefined;
      const min = rng.int(2, 90);
      goalCounts[sc.id] = (goalCounts[sc.id] ?? 0) + 1;
      if (as) assistCounts[as.id] = (assistCounts[as.id] ?? 0) + 1;
      events.push({
        id: `qev_${seed}_${side}_${i}`,
        minute: min,
        type: 'goal',
        side,
        playerId: sc.id,
        playerName: sc.name,
        secondaryPlayerId: as?.id,
        secondaryPlayerName: as?.name,
        text: `GOAL! ${sc.name} scores for ${club.name}.`,
        isHighlight: true,
      });
    }
  };
  addGoals(homeGoals, 'home', hStarters, homeClub);
  addGoals(awayGoals, 'away', aStarters, awayClub);
  events.sort((a, b) => b.minute - a.minute);

  const buildRatings = (list: Player[], side: 'home' | 'away', won: boolean, cs: boolean): MatchPlayerRating[] =>
    list.map((p) => ({
      playerId: p.id,
      name: p.name,
      position: p.position,
      side,
      rating: Number(clamp(6.3 + rng.float(-0.7, 0.9) + (goalCounts[p.id] ?? 0) * 1.1 + (assistCounts[p.id] ?? 0) * 0.5 + (won ? 0.35 : -0.15) + (cs && p.position === 'GK' ? 0.5 : 0), 4.8, 9.8).toFixed(1)),
      goals: goalCounts[p.id] ?? 0,
      assists: assistCounts[p.id] ?? 0,
      shots: (goalCounts[p.id] ?? 0) + rng.int(0, 2),
      passes: rng.int(18, 64),
      tackles: rng.int(0, 4),
      saves: p.position === 'GK' ? rng.int(1, 6) : 0,
      minutesPlayed: 90,
    }));

  const ratings = [
    ...buildRatings(hStarters, 'home', homeGoals > awayGoals, awayGoals === 0),
    ...buildRatings(aStarters, 'away', awayGoals > homeGoals, homeGoals === 0),
  ].sort((a, b) => b.rating - a.rating);

  const hPasses = Math.round(hPoss * 7.8 + rng.int(-30, 30));
  const aPasses = Math.round((100 - hPoss) * 7.8 + rng.int(-30, 30));
  const hAcc = rng.int(76, 90);
  const aAcc = rng.int(74, 89);

  return {
    homeGoals,
    awayGoals,
    homeStats: {
      goals: homeGoals,
      possessionPct: hPoss,
      shots: Math.max(homeGoals + 2, Math.round(hXg * 6.5 + rng.int(1, 5))),
      shotsOnTarget: Math.max(homeGoals, Math.round(hXg * 2.8 + rng.int(0, 3))),
      passesAttempted: hPasses,
      passesCompleted: Math.round((hPasses * hAcc) / 100),
      passAccuracy: hAcc,
      corners: rng.int(2, 9),
      fouls: rng.int(6, 15),
      yellowCards: rng.int(0, 3),
      redCards: rng.chance(0.04) ? 1 : 0,
      xg: Number(hXg.toFixed(2)),
      tackles: rng.int(10, 22),
      interceptions: rng.int(6, 15),
      saves: rng.int(1, 6),
      distanceKm: Number(rng.float(104, 117).toFixed(1)),
    },
    awayStats: {
      goals: awayGoals,
      possessionPct: 100 - hPoss,
      shots: Math.max(awayGoals + 2, Math.round(aXg * 6.5 + rng.int(1, 5))),
      shotsOnTarget: Math.max(awayGoals, Math.round(aXg * 2.8 + rng.int(0, 3))),
      passesAttempted: aPasses,
      passesCompleted: Math.round((aPasses * aAcc) / 100),
      passAccuracy: aAcc,
      corners: rng.int(1, 8),
      fouls: rng.int(6, 16),
      yellowCards: rng.int(0, 3),
      redCards: rng.chance(0.04) ? 1 : 0,
      xg: Number(aXg.toFixed(2)),
      tackles: rng.int(10, 22),
      interceptions: rng.int(6, 15),
      saves: rng.int(1, 6),
      distanceKm: Number(rng.float(102, 116).toFixed(1)),
    },
    events,
    ratings,
    motmPlayerId: ratings[0]?.playerId,
    motmName: ratings[0]?.name,
    weather: rng.pick(['Clear Night', 'Dusk', 'Overcast', 'Rain']),
    attendance: Math.round(homeClub.stadiumCapacity * rng.float(0.75, 0.99)),
  };
}
