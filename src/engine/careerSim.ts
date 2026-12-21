import {
  autoPickLineup,
  computeMarketValue,
  computeWeeklyWage,
  createSeasonFixtures,
  createStandings,
  generateYouthPlayer,
  recalcClubRatings,
} from '../data/database';
import { quickSimulateFixture } from './matchSim';
import { clamp, createPRNG } from './prng';
import { addDays, formatMoney } from './storage';
import type {
  CareerState,
  Fixture,
  MatchResult,
  Player,
  PlayerAttributes,
  ScoutMission,
  ScoutRegion,
  StandingRow,
  TrainingCategory,
  TransferOffer,
  TransferType,
  YouthPlayer,
} from '../types/game';

export function getNextUserFixture(state: CareerState): Fixture | undefined {
  return state.fixtures.find(
    (f) =>
      !f.played &&
      (f.homeClubId === state.userClubId ||
        f.awayClubId === state.userClubId ||
        (state.userNationalTeamId &&
          (f.homeClubId === state.userNationalTeamId || f.awayClubId === state.userNationalTeamId)))
  );
}

export function isTransferWindowOpen(state: CareerState): boolean {
  const month = Number(state.currentDate.split('-')[1]);
  if (state.settings.transferWindow === 'Disabled First' && state.seasonNumber === 1 && month >= 6 && month <= 9) {
    return false;
  }
  return month === 7 || month === 8 || month === 1 || month === 6;
}

export function sortStandings(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.clubId.localeCompare(b.clubId));
}

/**
 * Resolve a level knockout tie with a deterministic penalty shoot-out.
 * The fixture ID seeds the shoot-out so the same saved match always has
 * the same winner when a career is loaded or replayed.
 */
export function resolveKnockoutWinner(fixture: Fixture, result: MatchResult): string {
  if (result.homeGoals !== result.awayGoals) {
    return result.homeGoals > result.awayGoals ? fixture.homeClubId : fixture.awayClubId;
  }

  let seed = 2166136261;
  for (const char of fixture.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  let home = 0;
  let away = 0;
  for (let kick = 0; kick < 5; kick++) {
    if (random() < 0.76) home++;
    if (random() < 0.76) away++;
  }
  for (let suddenDeath = 0; home === away && suddenDeath < 20; suddenDeath++) {
    const homeScores = random() < 0.76;
    const awayScores = random() < 0.76;
    if (homeScores) home++;
    if (awayScores) away++;
    if (homeScores !== awayScores) break;
  }
  if (home === away) return (seed & 1) === 0 ? fixture.homeClubId : fixture.awayClubId;
  return home > away ? fixture.homeClubId : fixture.awayClubId;
}

export function getUserLeaguePosition(state: CareerState): number {
  const club = state.clubs[state.userClubId];
  if (!club) return 1;
  const rows = sortStandings(state.standings[club.leagueId] ?? []);
  const idx = rows.findIndex((r) => r.clubId === club.id);
  return idx >= 0 ? idx + 1 : 1;
}

export function getClubTotalWeeklyWages(state: CareerState, clubId: string): number {
  const playerWages = Object.values(state.players)
    .filter((p) => p.clubId === clubId)
    .reduce((s, p) => s + p.wage, 0);
  const staffWages = clubId === state.userClubId ? state.staff.reduce((s, st) => s + st.weeklyWage, 0) : 0;
  return playerWages + staffWages;
}

export function applyMatchResult(state: CareerState, fixtureId: string, result: MatchResult): CareerState {
  const idx = state.fixtures.findIndex((f) => f.id === fixtureId);
  if (idx === -1) return state;
  const fixture = state.fixtures[idx];
  if (fixture.played) return state;

  const next: CareerState = {
    ...state,
    fixtures: state.fixtures.map((f, i) => (i === idx ? { ...f, played: true, result } : f)),
    players: { ...state.players },
    clubs: { ...state.clubs },
    standings: { ...state.standings },
    manager: { ...state.manager, trophies: [...state.manager.trophies], awards: [...state.manager.awards] },
    news: [...state.news],
    inbox: [...state.inbox],
    ledger: [...state.ledger],
    seed: state.seed + 13,
  };

  // Update player season stats & stamina
  for (const r of result.ratings) {
    const p = next.players[r.playerId];
    if (!p) continue;
    const isHome = r.side === 'home';
    const cleanSheet = isHome ? result.awayGoals === 0 : result.homeGoals === 0;
    const apps = p.stats.appearances + 1;
    const ratingSum = p.stats.ratingSum + r.rating;
    const won = isHome ? result.homeGoals > result.awayGoals : result.awayGoals > result.homeGoals;
    const lost = isHome ? result.homeGoals < result.awayGoals : result.awayGoals < result.homeGoals;
    const yellow = result.events.filter((e) => e.type === 'yellow' && e.playerId === p.id).length;
    const red = result.events.filter((e) => e.type === 'red' && e.playerId === p.id).length;
    const injured = result.events.some((e) => e.type === 'injury' && e.playerId === p.id);

    next.players[p.id] = {
      ...p,
      fitness: clamp(p.fitness - Math.round((r.minutesPlayed / 90) * 14), 48, 100),
      sharpness: clamp(p.sharpness + 4, 40, 100),
      morale: clamp(p.morale + (won ? 4 : lost ? -4 : 1) + r.goals * 3, 25, 100),
      form: Number(clamp(p.form * 0.65 + r.rating * 0.35, 4.0, 9.8).toFixed(1)),
      injuryDays: injured && p.injuryDays === 0 ? 10 + (next.seed % 14) : p.injuryDays,
      injuryType: injured && p.injuryDays === 0 ? 'Hamstring Strain' : p.injuryType,
      developmentXp: clamp(p.developmentXp + (p.age <= 24 && p.overall < p.potential ? Math.round(r.rating * 1.4) : 0), 0, 100),
      stats: {
        appearances: apps,
        goals: p.stats.goals + r.goals,
        assists: p.stats.assists + r.assists,
        cleanSheets: p.stats.cleanSheets + (cleanSheet && p.position === 'GK' ? 1 : 0),
        yellowCards: p.stats.yellowCards + yellow,
        redCards: p.stats.redCards + red,
        ratingSum,
        avgRating: Number((ratingSum / apps).toFixed(1)),
        minutes: p.stats.minutes + r.minutesPlayed,
      },
    };
  }

  // Update league standings
  const table = next.standings[fixture.competitionId];
  if (table) {
    const updated = table.map((row) => {
      if (row.clubId !== fixture.homeClubId && row.clubId !== fixture.awayClubId) return row;
      const isHome = row.clubId === fixture.homeClubId;
      const gf = isHome ? result.homeGoals : result.awayGoals;
      const ga = isHome ? result.awayGoals : result.homeGoals;
      const w = gf > ga ? 1 : 0;
      const d = gf === ga ? 1 : 0;
      const l = gf < ga ? 1 : 0;
      const tag: 'W' | 'D' | 'L' = w ? 'W' : d ? 'D' : 'L';
      return {
        ...row,
        played: row.played + 1,
        won: row.won + w,
        drawn: row.drawn + d,
        lost: row.lost + l,
        gf: row.gf + gf,
        ga: row.ga + ga,
        gd: row.gd + (gf - ga),
        points: row.points + w * 3 + d,
        form: [...row.form, tag].slice(-5),
      };
    });
    next.standings[fixture.competitionId] = sortStandings(updated);
  }

  // Advance knockout cup bracket if all ties in current round finished
  if (fixture.knockout) {
    advanceKnockoutBracket(next, fixture.competitionId, fixture.round);
  }

  // User match consequences (manager record, approval, matchday gate revenue, headline)
  const isUserHome = fixture.homeClubId === next.userClubId;
  const isUserAway = fixture.awayClubId === next.userClubId;
  const isUserNat =
    next.userNationalTeamId &&
    (fixture.homeClubId === next.userNationalTeamId || fixture.awayClubId === next.userNationalTeamId);

  if (isUserHome || isUserAway || isUserNat) {
    const userGoals = isUserHome || fixture.homeClubId === next.userNationalTeamId ? result.homeGoals : result.awayGoals;
    const oppGoals = isUserHome || fixture.homeClubId === next.userNationalTeamId ? result.awayGoals : result.homeGoals;
    const isUserOnHomeSide = isUserHome || fixture.homeClubId === next.userNationalTeamId;
    const levelScore = userGoals === oppGoals;
    const homeWon = fixture.knockout
      ? resolveKnockoutWinner(fixture, result) === fixture.homeClubId
      : result.homeGoals > result.awayGoals;
    const won = isUserOnHomeSide ? homeWon : fixture.knockout ? !homeWon : result.awayGoals > result.homeGoals;
    const draw = levelScore && !fixture.knockout;
    const homeClub = next.clubs[fixture.homeClubId];
    const awayClub = next.clubs[fixture.awayClubId];

    next.manager.matchesManaged++;
    if (won) next.manager.wins++;
    else if (draw) next.manager.draws++;
    else next.manager.losses++;
    next.manager.goalsFor += userGoals;
    next.manager.goalsAgainst += oppGoals;
    next.manager.approval = clamp(next.manager.approval + (won ? 4 : draw ? 0 : -5), 10, 100);
    next.manager.reputation = clamp(next.manager.reputation + (won ? 1 : 0), 20, 99);

    if (isUserHome) {
      const gate = Math.round(result.attendance * 54);
      const uClub = next.clubs[next.userClubId];
      next.clubs[next.userClubId] = { ...uClub, balance: uClub.balance + gate };
      next.ledger.unshift({
        id: `led_md_${fixture.id}`,
        date: next.currentDate,
        category: 'Matchday',
        description: `Gate receipts vs ${awayClub.name} (${result.attendance.toLocaleString()} fans)`,
        amount: gate,
      });
    }

    // Headline news
    const winnerName = homeWon ? homeClub.name : awayClub.name;
    next.news.unshift({
      id: `nw_res_${fixture.id}`,
      category: 'Result',
      headline: draw
        ? `${homeClub.name} and ${awayClub.name} share spoils in ${result.homeGoals}-${result.awayGoals} draw`
        : fixture.knockout && levelScore
          ? `${winnerName} advance on penalties after a ${result.homeGoals}-${result.awayGoals} draw in ${fixture.competitionName}`
          : `${winnerName} claim ${Math.max(result.homeGoals, result.awayGoals)}-${Math.min(result.homeGoals, result.awayGoals)} victory in ${fixture.competitionName}`,
      summary: `Man of the Match: ${result.motmName ?? 'Standout performer'}. ${homeClub.shortName} recorded ${result.homeStats.xg} xG to ${awayClub.shortName}'s ${result.awayStats.xg} xG with ${result.homeStats.possessionPct}% possession.`,
      date: next.currentDate,
      featured: true,
    });
    if (next.news.length > 40) next.news.pop();

    // Update board objectives
    updateBoardObjectives(next);

    // Check trophy win on Final
    if (fixture.knockout && fixture.round === 'Final' && won) {
      const trophyClub = isUserNat && next.userNationalTeamId ? next.clubs[next.userNationalTeamId] : next.clubs[next.userClubId];
      next.manager.trophies.push({
        season: next.seasonLabel,
        competitionName: fixture.competitionName,
        clubName: trophyClub.name,
      });
      next.manager.approval = clamp(next.manager.approval + 15, 0, 100);
      next.manager.reputation = clamp(next.manager.reputation + 6, 0, 99);
      const comp = next.competitions.find((c) => c.id === fixture.competitionId);
      if (comp && !isUserNat) {
        const uClub = next.clubs[next.userClubId];
        next.clubs[next.userClubId] = {
          ...uClub,
          balance: uClub.balance + comp.prizePool,
          transferBudget: uClub.transferBudget + Math.round(comp.prizePool * 0.45),
        };
        next.ledger.unshift({
          id: `led_prz_${fixture.id}`,
          date: next.currentDate,
          category: 'Prize Money',
          description: `${fixture.competitionName} champions bonus`,
          amount: comp.prizePool,
        });
      }
      next.inbox.unshift({
        id: `msg_trp_${fixture.id}`,
        sender: `${trophyClub.name} Board`,
        senderRole: 'Board',
        subject: `Champions! ${fixture.competitionName} secured`,
        body: `Congratulations on lifting the ${fixture.competitionName}! The club and supporters celebrate a historic triumph under your leadership.`,
        date: next.currentDate,
        read: false,
        urgent: true,
      });
    }

    // Board warning / dismissal if approval tanks
    if (next.manager.approval <= 28 && !next.manager.sacked) {
      next.manager.sacked = true;
      generateJobOffers(next, true);
      next.inbox.unshift({
        id: `msg_sack_${next.seed}`,
        sender: `${next.clubs[next.userClubId].name} Board`,
        senderRole: 'Board',
        subject: 'Statement regarding your position',
        body: `Following a sustained run of disappointing results, the board has decided to terminate your contract. Review incoming job offers in Manager Career to continue your legacy.`,
        date: next.currentDate,
        read: false,
        urgent: true,
      });
    }
  }

  return next;
}

function advanceKnockoutBracket(state: CareerState, compId: string, round: string): void {
  const roundFixtures = state.fixtures.filter((f) => f.competitionId === compId && f.round === round);
  if (roundFixtures.length === 0 || roundFixtures.some((f) => !f.played || !f.result)) return;
  const nextRound = round === 'Quarter-Final' ? 'Semi-Final' : round === 'Semi-Final' ? 'Final' : null;
  if (!nextRound) return;
  if (state.fixtures.some((f) => f.competitionId === compId && f.round === nextRound)) return;

  const winners = roundFixtures.map((f) => resolveKnockoutWinner(f, f.result!));
  const comp = state.competitions.find((c) => c.id === compId);
  const lastDate = roundFixtures[roundFixtures.length - 1].date;
  const nextDate = addDays(lastDate, 21);
  for (let i = 0; i < winners.length - 1; i += 2) {
    state.fixtures.push({
      id: `${compId}_${nextRound.replace(/\s+/g, '')}_${i / 2 + 1}_${state.seasonNumber}`,
      competitionId: compId,
      competitionName: comp?.name ?? 'Cup',
      round: nextRound,
      matchday: nextRound === 'Semi-Final' ? 2 : 3,
      date: nextDate,
      homeClubId: winners[i],
      awayClubId: winners[i + 1],
      played: false,
      knockout: true,
    });
  }
  state.fixtures.sort((a, b) => a.date.localeCompare(b.date));
}

function updateBoardObjectives(state: CareerState): void {
  const pos = getUserLeaguePosition(state);
  const club = state.clubs[state.userClubId];
  const wages = getClubTotalWeeklyWages(state, club.id);
  state.objectives = state.objectives.map((obj) => {
    if (obj.category === 'League') {
      const targetPos = obj.title.includes('Title') ? 1 : obj.title.includes('Top 3') ? 3 : obj.title.includes('Top 5') ? 5 : 6;
      const ok = pos <= targetPos;
      return { ...obj, progress: clamp(Math.round(((9 - pos) / 8) * 100), 10, 100), status: ok ? 'On Track' : 'At Risk' };
    }
    if (obj.category === 'Financial') {
      const ok = wages <= club.wageBudget;
      return { ...obj, progress: ok ? 90 : 40, status: ok ? 'On Track' : 'At Risk' };
    }
    return obj;
  });
}

export function advanceOneDay(state: CareerState): { state: CareerState; pausedForMatch?: Fixture; pausedReason?: string } {
  const nextDate = addDays(state.currentDate, 1);
  const rng = createPRNG(state.seed + nextDate.charCodeAt(nextDate.length - 1) * 31);
  let next: CareerState = {
    ...state,
    currentDate: nextDate,
    trainingCompletedToday: false,
    players: { ...state.players },
    clubs: { ...state.clubs },
    scoutMissions: state.scoutMissions.map((m) => ({ ...m })),
    youthAcademy: state.youthAcademy.map((y) => ({ ...y })),
    inbox: [...state.inbox],
    news: [...state.news],
    ledger: [...state.ledger],
    jobOffers: [...state.jobOffers],
    seed: state.seed + 7,
  };

  // Physio recovery boost
  const physio = next.staff.find((s) => s.role === 'Physiotherapist');
  const fitCoach = next.staff.find((s) => s.role === 'Fitness Coach');
  const recBonus = (physio?.rating ?? 60) > 78 ? 1 : 0;
  const fitGain = 4 + ((fitCoach?.rating ?? 60) > 75 ? 2 : 0);

  for (const id of Object.keys(next.players)) {
    const p = next.players[id];
    if (p.clubId === next.userClubId || p.injuryDays > 0 || p.fitness < 98) {
      const newInj = Math.max(0, p.injuryDays - (1 + recBonus));
      next.players[id] = {
        ...p,
        fitness: clamp(p.fitness + fitGain, 45, 100),
        injuryDays: newInj,
        injuryType: newInj === 0 ? undefined : p.injuryType,
      };
    }
  }

  // Simulate background AI matches scheduled on nextDate
  const todaysFixtures = next.fixtures.filter((f) => !f.played && f.date === nextDate);
  let userMatchToday: Fixture | undefined;
  for (const fx of todaysFixtures) {
    const involvesUser =
      fx.homeClubId === next.userClubId ||
      fx.awayClubId === next.userClubId ||
      (next.userNationalTeamId &&
        (fx.homeClubId === next.userNationalTeamId || fx.awayClubId === next.userNationalTeamId));
    if (involvesUser) {
      userMatchToday = fx;
      continue;
    }
    const hc = next.clubs[fx.homeClubId];
    const ac = next.clubs[fx.awayClubId];
    if (hc && ac) {
      const res = quickSimulateFixture(hc, ac, next.players, next.seed + fx.id.length * 19, fx.knockout);
      next = applyMatchResult(next, fx.id, res);
    }
  }

  // Tick scouting missions
  for (const mission of next.scoutMissions) {
    if (!mission.active) continue;
    mission.daysRemaining--;
    if (mission.daysRemaining <= 0) {
      mission.daysRemaining = mission.totalDays;
      discoverScoutReport(next, mission, rng);
    }
  }

  // Weekly payroll, youth growth, AI transfers, & dynamic events (every Monday)
  const dayOfWeek = new Date(`${nextDate}T00:00:00Z`).getUTCDay();
  if (dayOfWeek === 1) {
    const uClub = next.clubs[next.userClubId];
    const wages = getClubTotalWeeklyWages(next, uClub.id);
    const upkeep = uClub.stadiumUpkeep;
    next.clubs[uClub.id] = { ...uClub, balance: uClub.balance - wages - upkeep };
    next.ledger.unshift({
      id: `led_wk_${nextDate}`,
      date: nextDate,
      category: 'Payroll & Stadium',
      description: 'Weekly squad/staff wages & facility upkeep',
      amount: -(wages + upkeep),
    });
    if (next.ledger.length > 50) next.ledger.length = 50;

    // Youth academy progress
    const youthCoach = next.staff.find((s) => s.role === 'Youth Coach');
    const yGain = 6 + Math.round(((youthCoach?.rating ?? 65) - 60) * 0.15);
    next.youthAcademy = next.youthAcademy.map((y) => {
      let prog = y.progress + yGain;
      let ovr = y.overall;
      if (prog >= 100 && ovr < y.truePotential) {
        prog -= 100;
        ovr++;
      }
      return { ...y, progress: prog, overall: ovr };
    });

    // AI-to-AI transfers when window open
    if (isTransferWindowOpen(next) && rng.chance(0.55)) {
      simulateAITransfer(next, rng);
    }

    // Dynamic player interaction event (~28% each Monday)
    if (rng.chance(0.28)) {
      generateDynamicEvent(next, rng);
    }

    // Occasional job offers after 6+ matches managed
    if (next.manager.matchesManaged >= 6 && rng.chance(0.18)) {
      generateJobOffers(next, false);
    }
  }

  // Check if entire season finished (all league + cup fixtures played)
  const remainingUser = getNextUserFixture(next);
  if (!remainingUser && !userMatchToday) {
    next = rolloverSeason(next);
    return { state: next, pausedReason: `Season ${next.seasonLabel} has begun!` };
  }

  if (userMatchToday) {
    return { state: next, pausedForMatch: userMatchToday, pausedReason: `Matchday: ${userMatchToday.competitionName}` };
  }

  return { state: next };
}

export function advanceToNextFixture(state: CareerState, maxDays = 14): { state: CareerState; pausedForMatch?: Fixture; pausedReason?: string } {
  let cur = state;
  for (let i = 0; i < maxDays; i++) {
    const res = advanceOneDay(cur);
    cur = res.state;
    if (res.pausedForMatch || res.pausedReason) return res;
  }
  return { state: cur };
}

function discoverScoutReport(state: CareerState, mission: ScoutMission, rng: ReturnType<typeof createPRNG>): void {
  const scout = state.staff.find((s) => s.id === mission.scoutId);
  const bonus = scout?.rating ?? 68;
  if (mission.focus === 'Youth Academy') {
    if (state.youthAcademy.length < 14) {
      const yp = generateYouthPlayer(`yp_${state.seed}_${rng.int(100, 999)}`, mission.region, rng, bonus - 60);
      state.youthAcademy.push(yp);
      state.inbox.unshift({
        id: `msg_ysc_${state.seed}`,
        sender: mission.scoutName,
        senderRole: 'Scout',
        subject: `Youth prospect discovered in ${mission.region}`,
        body: `${yp.name} (${yp.age}, ${yp.position}) has joined the Academy intake. Rated ${yp.overall} OVR with potential ${yp.potentialMin}–${yp.potentialMax}.`,
        date: state.currentDate,
        read: false,
        urgent: false,
      });
    }
    return;
  }

  const candidates = Object.values(state.players).filter((p) => {
    if (p.clubId === state.userClubId) return false;
    if (state.scoutedPlayerIds.includes(p.id)) return false;
    if (mission.focus === 'Young Talent' && p.age > 22) return false;
    if (mission.focus === 'First Team' && p.overall < 76) return false;
    if (mission.focus === 'Hidden Gem' && p.potential - p.overall < 7) return false;
    return true;
  });
  const picked = rng.shuffle(candidates).slice(0, 3);
  if (picked.length > 0) {
    picked.forEach((p) => {
      state.scoutedPlayerIds.push(p.id);
      mission.discoveredPlayerIds.push(p.id);
    });
    state.inbox.unshift({
      id: `msg_sc_${state.seed}`,
      sender: mission.scoutName,
      senderRole: 'Scout',
      subject: `Scouting report ready: ${mission.region} (${picked.length} players)`,
      body: `New reports filed for ${picked.map((p) => `${p.name} (${p.position}, ${p.overall} OVR)`).join(', ')}. Inspect them in the Scouting hub.`,
      date: state.currentDate,
      read: false,
      urgent: false,
    });
  }
}

function simulateAITransfer(state: CareerState, rng: ReturnType<typeof createPRNG>): void {
  const aiClubs = Object.values(state.clubs).filter((c) => c.category !== 'national' && c.id !== state.userClubId);
  if (aiClubs.length < 2) return;
  const buyer = rng.pick(aiClubs.filter((c) => c.transferBudget > 8_000_000));
  if (!buyer) return;
  const target = rng.pick(
    Object.values(state.players).filter(
      (p) =>
        p.clubId &&
        p.clubId !== buyer.id &&
        p.clubId !== state.userClubId &&
        state.clubs[p.clubId]?.category !== 'national' &&
        p.marketValue <= buyer.transferBudget * 0.72 &&
        p.overall >= buyer.overallRating - 4
    )
  );
  if (!target || !target.clubId) return;
  const seller = state.clubs[target.clubId];
  if (seller.lineupIds.length <= 16) return;

  const fee = Math.round(target.marketValue * rng.float(0.95, 1.28) / 100_000) * 100_000;
  state.players[target.id] = { ...target, clubId: buyer.id, contractYears: rng.int(3, 5) };
  state.clubs[seller.id] = recalcClubRatings(
    {
      ...seller,
      transferBudget: seller.transferBudget + Math.round(fee * 0.7),
      lineupIds: autoPickLineup(Object.values(state.players).filter((p) => p.clubId === seller.id), seller.tactics.formation),
    },
    state.players
  );
  state.clubs[buyer.id] = recalcClubRatings(
    {
      ...buyer,
      transferBudget: Math.max(0, buyer.transferBudget - fee),
      lineupIds: autoPickLineup(Object.values(state.players).filter((p) => p.clubId === buyer.id), buyer.tactics.formation),
    },
    state.players
  );
  state.completedTransfers.unshift({
    id: `ct_${state.seed}`,
    playerId: target.id,
    playerName: target.name,
    position: target.position,
    overall: target.overall,
    fromClubName: seller.name,
    toClubName: buyer.name,
    fee,
    type: 'Permanent',
    date: state.currentDate,
  });
  state.news.unshift({
    id: `nw_tr_${state.seed}`,
    category: 'Transfer',
    headline: `${buyer.name} complete ${formatMoney(fee)} signing of ${target.name}`,
    summary: `${seller.name} have sanctioned the departure of the ${target.age}-year-old ${target.position} (${target.overall} OVR) on a permanent deal.`,
    date: state.currentDate,
  });
}

function generateDynamicEvent(state: CareerState, rng: ReturnType<typeof createPRNG>): void {
  const club = state.clubs[state.userClubId];
  const squad = club.lineupIds.map((id) => state.players[id]).filter(Boolean);
  if (squad.length < 14) return;
  const kind = rng.int(0, 3);
  if (kind === 0) {
    const benchPlayer = rng.pick(squad.slice(11));
    state.inbox.unshift({
      id: `msg_ev_${state.seed}`,
      sender: benchPlayer.name,
      senderRole: 'Player',
      subject: 'Requesting more first-team minutes',
      body: `Boss, I feel sharp in training and believe I deserve more minutes in the starting XI. Can I count on a chance in our upcoming fixtures?`,
      date: state.currentDate,
      read: false,
      urgent: false,
      relatedPlayerId: benchPlayer.id,
      choices: [
        { id: 'promise', label: 'Promise upcoming start (+Morale)', effect: 'positive' },
        { id: 'earn', label: 'Tell him to earn his place in training', effect: 'firm' },
      ],
    });
  } else if (kind === 1) {
    const star = squad[rng.int(1, 10)];
    state.inbox.unshift({
      id: `msg_ev_${state.seed}`,
      sender: `${star.lastName}'s Agent`,
      senderRole: 'Agent',
      subject: `Contract review for ${star.name}`,
      body: `${star.name} has attracted interest from rival clubs and would like his weekly wage updated to ${formatMoney(Math.round(star.wage * 1.18))}.`,
      date: state.currentDate,
      read: false,
      urgent: false,
      relatedPlayerId: star.id,
      choices: [
        { id: 'renew', label: `Approve +18% raise & +2 yrs`, effect: 'renew' },
        { id: 'decline', label: 'Defer talks until summer', effect: 'decline' },
      ],
    });
  } else if (kind === 2) {
    const leader = state.players[club.roles.captainId] ?? squad[1];
    state.inbox.unshift({
      id: `msg_ev_${state.seed}`,
      sender: leader.name,
      senderRole: 'Player',
      subject: 'Dressing room spirit',
      body: `The lads are really enjoying your ${club.tactics.mentality.toLowerCase()} approach and training intensity. Atmosphere in the camp is upbeat.`,
      date: state.currentDate,
      read: false,
      urgent: false,
      relatedPlayerId: leader.id,
      choices: [{ id: 'praise', label: 'Thank the squad (+Morale)', effect: 'positive' }],
    });
  } else {
    // Incoming transfer offer for a user player
    const candidate = rng.pick(squad.slice(5, 16));
    const buyers = Object.values(state.clubs).filter((c) => c.category !== 'national' && c.id !== club.id && c.transferBudget > candidate.marketValue);
    const buyer = buyers.length ? rng.pick(buyers) : null;
    if (buyer && isTransferWindowOpen(state)) {
      const fee = Math.round((candidate.marketValue * rng.float(1.05, 1.32)) / 100_000) * 100_000;
      const offerId = `off_in_${state.seed}`;
      state.transferOffers.unshift({
        id: offerId,
        playerId: candidate.id,
        fromClubId: buyer.id,
        toClubId: club.id,
        type: 'Permanent',
        fee,
        bonus: Math.round(fee * 0.1),
        sellOnPct: 10,
        wageOffer: Math.round(candidate.wage * 1.2),
        contractYears: 4,
        signingBonus: 0,
        status: 'club_review',
        note: `${buyer.name} have tabled an official bid of ${formatMoney(fee)}.`,
        createdDate: state.currentDate,
        isIncoming: true,
      });
      state.inbox.unshift({
        id: `msg_off_${state.seed}`,
        sender: buyer.name,
        senderRole: 'Club',
        subject: `Transfer bid: ${formatMoney(fee)} for ${candidate.name}`,
        body: `We would like to submit a formal permanent offer of ${formatMoney(fee)} for ${candidate.name} (${candidate.position}, ${candidate.overall} OVR).`,
        date: state.currentDate,
        read: false,
        urgent: true,
        relatedPlayerId: candidate.id,
        relatedOfferId: offerId,
        choices: [
          { id: 'acc', label: `Accept ${formatMoney(fee)}`, effect: 'accept' },
          { id: 'dec', label: 'Reject Offer', effect: 'decline' },
        ],
      });
    }
  }
}

export function resolveInboxChoice(state: CareerState, messageId: string, choiceId: string): CareerState {
  const msg = state.inbox.find((m) => m.id === messageId);
  if (!msg || msg.resolved || !msg.choices) return state;
  const choice = msg.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  let next: CareerState = {
    ...state,
    players: { ...state.players },
    clubs: { ...state.clubs },
    transferOffers: [...state.transferOffers],
    completedTransfers: [...state.completedTransfers],
    inbox: state.inbox.map((m) =>
      m.id === messageId ? { ...m, resolved: true, read: true, resolutionText: `Decision: ${choice.label}` } : m
    ),
  };

  if (msg.relatedPlayerId && next.players[msg.relatedPlayerId]) {
    const p = next.players[msg.relatedPlayerId];
    if (choice.effect === 'positive') {
      next.players[p.id] = { ...p, morale: clamp(p.morale + 10, 20, 100) };
    } else if (choice.effect === 'firm') {
      next.players[p.id] = { ...p, morale: clamp(p.morale + (p.personality === 'Model Professional' ? 4 : -5), 20, 100) };
    } else if (choice.effect === 'renew') {
      next.players[p.id] = {
        ...p,
        wage: Math.round(p.wage * 1.18),
        contractYears: Math.min(5, p.contractYears + 2),
        morale: clamp(p.morale + 14, 20, 100),
      };
    } else if (choice.effect === 'decline' && !msg.relatedOfferId) {
      next.players[p.id] = { ...p, morale: clamp(p.morale - 9, 20, 100) };
    }
  }

  if (msg.relatedOfferId) {
    const offer = next.transferOffers.find((o) => o.id === msg.relatedOfferId);
    if (offer && offer.isIncoming) {
      if (choice.effect === 'accept') {
        next = completeTransfer(next, offer);
      } else {
        next.transferOffers = next.transferOffers.map((o) =>
          o.id === offer.id ? { ...o, status: 'rejected' } : o
        );
      }
    }
  }

  return next;
}

export function runTrainingSession(state: CareerState, category: TrainingCategory): { state: CareerState; summary: string } {
  const club = state.clubs[state.userClubId];
  const headCoach = state.staff.find((s) => s.role === 'Head Coach');
  const coachMult = 0.85 + ((headCoach?.rating ?? 68) / 100) * 0.45;
  const nextPlayers = { ...state.players };
  let upgraded = 0;

  for (const pid of club.lineupIds) {
    const p = nextPlayers[pid];
    if (!p || p.injuryDays > 0) continue;
    if (category === 'Rest') {
      nextPlayers[pid] = { ...p, fitness: clamp(p.fitness + 11, 50, 100), morale: clamp(p.morale + 2, 20, 100) };
      continue;
    }
    if (category === 'Recovery') {
      nextPlayers[pid] = { ...p, fitness: clamp(p.fitness + 8, 50, 100), sharpness: clamp(p.sharpness + 2, 40, 100) };
      continue;
    }
    const ageMult = p.age <= 20 ? 1.65 : p.age <= 24 ? 1.25 : p.age <= 28 ? 0.75 : 0.3;
    const xpGain = p.overall < p.potential ? Math.round(14 * coachMult * ageMult * (p.developmentPlan === category ? 1.3 : 1)) : 0;
    let xp = p.developmentXp + xpGain;
    let ovr = p.overall;
    const attrs: PlayerAttributes = { ...p.attributes };
    if (xp >= 100 && ovr < p.potential) {
      xp -= 100;
      ovr++;
      upgraded++;
      boostCategoryAttributes(attrs, category);
    }
    nextPlayers[pid] = {
      ...p,
      overall: ovr,
      developmentXp: xp,
      attributes: attrs,
      marketValue: computeMarketValue(ovr, p.potential, p.age),
      sharpness: clamp(p.sharpness + 6, 40, 100),
      fitness: clamp(p.fitness - (category === 'Physical' ? 6 : 3), 45, 100),
    };
  }

  const nextClubs = { ...state.clubs, [club.id]: recalcClubRatings(club, nextPlayers) };
  return {
    state: { ...state, players: nextPlayers, clubs: nextClubs, trainingCompletedToday: true },
    summary:
      category === 'Rest' || category === 'Recovery'
        ? `${category} session completed. Squad fitness restored.`
        : `${category} session completed. Sharpness increased${upgraded > 0 ? ` and ${upgraded} player${upgraded > 1 ? 's' : ''} grew +1 OVR` : ''}.`,
  };
}

function boostCategoryAttributes(attrs: PlayerAttributes, cat: TrainingCategory): void {
  const inc = (k: keyof PlayerAttributes) => {
    attrs[k] = clamp(attrs[k] + 2, 20, 99);
  };
  if (cat === 'Attacking' || cat === 'Shooting') {
    inc('finishing'); inc('shotPower'); inc('positioning'); inc('longShots');
  } else if (cat === 'Defending') {
    inc('tackling'); inc('marking'); inc('interceptions'); inc('defensiveAwareness');
  } else if (cat === 'Passing' || cat === 'Tactical') {
    inc('shortPassing'); inc('longPassing'); inc('vision'); inc('ballControl');
  } else if (cat === 'Physical') {
    inc('pace'); inc('acceleration'); inc('stamina'); inc('strength');
  } else if (cat === 'Goalkeeping') {
    inc('reflexes'); inc('diving'); inc('handling'); inc('gkPositioning');
  }
}

export function evaluateTransferOffer(
  state: CareerState,
  draft: {
    playerId: string;
    type: TransferType;
    fee: number;
    bonus: number;
    sellOnPct: number;
    exchangePlayerId?: string;
    wageOffer: number;
    contractYears: number;
    signingBonus: number;
  }
): { accepted: boolean; counterFee?: number; counterWage?: number; message: string } {
  const player = state.players[draft.playerId];
  const userClub = state.clubs[state.userClubId];
  if (!player || !userClub) return { accepted: false, message: 'Player unavailable.' };

  if (!player.clubId || draft.type === 'Free Transfer' || (draft.type === 'Pre-Contract' && player.contractYears <= 1)) {
    const desiredWage = Math.round(player.wage * 1.08);
    if (draft.wageOffer >= desiredWage * 0.94) {
      return { accepted: true, message: `${player.name} agreed to personal terms!` };
    }
    return {
      accepted: false,
      counterWage: desiredWage,
      message: `${player.name}'s camp asked for ${formatMoney(desiredWage)}/wk.`,
    };
  }

  const exchangeVal = draft.exchangePlayerId ? (state.players[draft.exchangePlayerId]?.marketValue ?? 0) * 0.85 : 0;
  const loanMult = draft.type === 'Loan' ? 0.16 : draft.type === 'Loan with Option' ? 0.2 : draft.type === 'Loan with Obligation' ? 0.25 : 1.0;
  const contractMult = player.contractYears <= 1 ? 0.72 : player.contractYears >= 4 ? 1.18 : 1.0;
  const asking = Math.round((player.marketValue * loanMult * contractMult) / 100_000) * 100_000;
  const effectiveOffer = draft.fee + draft.bonus * 0.55 + exchangeVal + draft.sellOnPct * (player.marketValue * 0.008);

  if (effectiveOffer < asking * 0.68) {
    return {
      accepted: false,
      counterFee: Math.round(asking * 1.08 / 100_000) * 100_000,
      message: `Offer rejected as too low. Club values ${player.lastName} near ${formatMoney(Math.round(asking * 1.08))}.`,
    };
  }
  if (effectiveOffer < asking * 0.96) {
    const counter = Math.round(asking / 100_000) * 100_000;
    return {
      accepted: false,
      counterFee: counter,
      message: `Selling club countered with ${formatMoney(counter)} plus agreed add-ons.`,
    };
  }
  const desiredWage = Math.round(player.wage * (userClub.reputation >= 84 ? 1.02 : 1.12));
  if (draft.wageOffer < desiredWage * 0.88) {
    return {
      accepted: false,
      counterWage: desiredWage,
      message: `Club fee accepted! However, ${player.lastName} wants ${formatMoney(desiredWage)}/wk.`,
    };
  }
  return { accepted: true, message: `Deal agreed! ${player.name} is ready to join ${userClub.name}.` };
}

export function completeTransfer(state: CareerState, offer: TransferOffer): CareerState {
  const player = state.players[offer.playerId];
  const buyer = state.clubs[offer.fromClubId];
  const seller = offer.toClubId ? state.clubs[offer.toClubId] : null;
  if (!player || !buyer) return state;

  const nextPlayers = { ...state.players };
  const nextClubs = { ...state.clubs };
  const usedNums = new Set(buyer.lineupIds.map((id) => nextPlayers[id]?.jerseyNumber).filter(Boolean));
  let num = player.jerseyNumber;
  while (usedNums.has(num)) num = (num % 99) + 1;

  nextPlayers[player.id] = {
    ...player,
    clubId: buyer.id,
    wage: offer.wageOffer,
    contractYears: offer.type === 'Loan' ? 1 : offer.contractYears,
    jerseyNumber: num,
    morale: clamp(player.morale + 8, 40, 100),
    transferListed: false,
    loanListed: false,
  };

  if (offer.exchangePlayerId && nextPlayers[offer.exchangePlayerId] && seller) {
    nextPlayers[offer.exchangePlayerId] = { ...nextPlayers[offer.exchangePlayerId], clubId: seller.id };
  }

  const totalOut = offer.fee + offer.signingBonus;
  nextClubs[buyer.id] = recalcClubRatings(
    {
      ...buyer,
      transferBudget: Math.max(0, buyer.transferBudget - totalOut),
      balance: buyer.balance - totalOut,
      lineupIds: autoPickLineup(Object.values(nextPlayers).filter((p) => p.clubId === buyer.id), buyer.tactics.formation),
    },
    nextPlayers
  );

  if (seller) {
    nextClubs[seller.id] = recalcClubRatings(
      {
        ...seller,
        transferBudget: seller.transferBudget + Math.round(offer.fee * 0.8),
        balance: seller.balance + offer.fee,
        lineupIds: autoPickLineup(Object.values(nextPlayers).filter((p) => p.clubId === seller.id), seller.tactics.formation),
      },
      nextPlayers
    );
  }

  const ledger = [...state.ledger];
  if (buyer.id === state.userClubId) {
    ledger.unshift({
      id: `led_buy_${offer.id}`,
      date: state.currentDate,
      category: 'Transfer',
      description: `Signed ${player.name} from ${seller?.name ?? 'Free Agency'} (${offer.type})`,
      amount: -totalOut,
    });
  } else if (seller?.id === state.userClubId) {
    ledger.unshift({
      id: `led_sell_${offer.id}`,
      date: state.currentDate,
      category: 'Player Sale',
      description: `Sold ${player.name} to ${buyer.name}`,
      amount: offer.fee,
    });
  }

  return {
    ...state,
    players: nextPlayers,
    clubs: nextClubs,
    ledger,
    transferOffers: state.transferOffers.map((o) => (o.id === offer.id ? { ...o, status: 'completed' } : o)),
    completedTransfers: [
      {
        id: `ct_${offer.id}`,
        playerId: player.id,
        playerName: player.name,
        position: player.position,
        overall: player.overall,
        fromClubName: seller?.name ?? 'Free Agent',
        toClubName: buyer.name,
        fee: offer.fee,
        type: offer.type,
        date: state.currentDate,
      },
      ...state.completedTransfers,
    ],
    news: [
      {
        id: `nw_ct_${offer.id}`,
        category: 'Transfer' as const,
        headline: `${buyer.name} unveil ${player.name} in ${offer.fee > 0 ? formatMoney(offer.fee) : 'free'} move`,
        summary: `The ${player.age}-year-old ${player.position} (${player.overall} OVR) signed a ${offer.contractYears}-year contract on ${offer.type.toLowerCase()} terms.`,
        date: state.currentDate,
      },
      ...state.news,
    ].slice(0, 40),
  };
}

export function promoteYouthPlayer(state: CareerState, youthId: string): CareerState {
  const yp = state.youthAcademy.find((y) => y.id === youthId);
  if (!yp) return state;
  const club = state.clubs[state.userClubId];
  const rng = createPRNG(state.seed + youthId.length * 41);
  const newId = `p_grad_${state.seed}_${rng.int(10, 999)}`;
  const usedNums = new Set(club.lineupIds.map((id) => state.players[id]?.jerseyNumber));
  let num = 32;
  while (usedNums.has(num)) num = (num % 99) + 1;

  const promoted: Player = {
    id: newId,
    firstName: yp.firstName,
    lastName: yp.lastName,
    name: yp.name,
    age: Math.max(16, yp.age),
    nationality: yp.nationality,
    position: yp.position,
    role: 'Academy Graduate',
    overall: yp.overall,
    potential: yp.truePotential,
    marketValue: computeMarketValue(yp.overall, yp.truePotential, Math.max(16, yp.age)),
    wage: yp.wage,
    contractYears: 3,
    jerseyNumber: num,
    fitness: 96,
    sharpness: 78,
    morale: 88,
    form: 6.8,
    injuryDays: 0,
    personality: yp.personality,
    skinTone: yp.skinTone,
    hairColor: yp.hairColor,
    heightCm: rng.int(172, 189),
    attributes: Object.values(state.players)[0].attributes, // replaced cleanly below
    developmentPlan: yp.trainingFocus,
    developmentXp: 15,
    transferListed: false,
    loanListed: false,
    registered: true,
    stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, ratingSum: 0, minutes: 0 },
    clubId: club.id,
  };
  // Scale attributes from overall
  const attrs = { ...promoted.attributes };
  (Object.keys(attrs) as (keyof PlayerAttributes)[]).forEach((k) => {
    if (k === 'weakFoot') attrs[k] = rng.int(2, 5);
    else attrs[k] = clamp(yp.overall + rng.int(-10, 8), 32, 92);
  });
  promoted.attributes = attrs;

  const nextPlayers = { ...state.players, [newId]: promoted };
  const nextClubs = { ...state.clubs, [club.id]: { ...club, lineupIds: [...club.lineupIds, newId] } };
  const nextObjectives = state.objectives.map((o) =>
    o.category === 'Youth' ? { ...o, progress: 100, status: 'Completed' as const } : o
  );

  return {
    ...state,
    players: nextPlayers,
    clubs: nextClubs,
    youthAcademy: state.youthAcademy.filter((y) => y.id !== youthId),
    objectives: nextObjectives,
    seed: state.seed + 5,
    news: [
      {
        id: `nw_pro_${newId}`,
        category: 'Board' as const,
        headline: `${club.name} promote teenage prospect ${yp.name}`,
        summary: `The ${yp.age}-year-old ${yp.position} steps up to the first-team squad after impressing academy coaches.`,
        date: state.currentDate,
      },
      ...state.news,
    ].slice(0, 40),
  };
}

export function generateJobOffers(state: CareerState, forced: boolean): void {
  const rep = state.manager.reputation;
  const rng = createPRNG(state.seed + 503);
  const candidates = Object.values(state.clubs).filter(
    (c) => c.id !== state.userClubId && (forced ? c.reputation <= rep + 16 : Math.abs(c.reputation - rep - 10) <= 10)
  );
  const picks = rng.shuffle(candidates).slice(0, forced ? 3 : 1);
  for (const c of picks) {
    if (state.jobOffers.some((j) => j.clubId === c.id)) continue;
    const comp = state.competitions.find((k) => k.id === c.leagueId);
    state.jobOffers.unshift({
      id: `job_${c.id}_${state.seed}`,
      clubId: c.id,
      clubName: c.name,
      leagueName: comp?.name ?? c.country,
      isNationalTeam: c.category === 'national',
      reputation: c.reputation,
      transferBudget: c.transferBudget,
      weeklySalary: Math.round(c.reputation * 950),
      expectation: c.reputation >= 85 ? 'Challenge for trophies' : 'Secure top-half finish',
      date: state.currentDate,
    });
  }
  if (state.jobOffers.length > 5) state.jobOffers.length = 5;
}

export function acceptJobOffer(state: CareerState, offerId: string): CareerState {
  const offer = state.jobOffers.find((j) => j.id === offerId);
  if (!offer) return state;
  const oldClub = state.clubs[state.userClubId];
  if (offer.isNationalTeam) {
    return {
      ...state,
      userNationalTeamId: offer.clubId,
      jobOffers: state.jobOffers.filter((j) => j.id !== offerId),
      inbox: [
        {
          id: `msg_nat_${offer.id}`,
          sender: `${offer.clubName} FA`,
          senderRole: 'Board',
          subject: `Appointed Head Coach of ${offer.clubName}`,
          body: `You will now lead ${offer.clubName} in the World Nations Cup alongside your club duties.`,
          date: state.currentDate,
          read: false,
          urgent: true,
        },
        ...state.inbox,
      ],
    };
  }
  return {
    ...state,
    userClubId: offer.clubId,
    jobOffers: state.jobOffers.filter((j) => j.id !== offerId),
    manager: {
      ...state.manager,
      sacked: false,
      approval: 74,
      salary: offer.weeklySalary,
      clubHistory: [
        ...state.manager.clubHistory,
        { clubName: oldClub.name, seasons: state.seasonLabel, record: `${state.manager.wins}W-${state.manager.draws}D-${state.manager.losses}L` },
      ],
    },
    news: [
      {
        id: `nw_job_${offer.id}`,
        category: 'Board',
        headline: `${state.manager.name} appointed manager of ${offer.clubName}`,
        summary: `Departing ${oldClub.name}, the manager takes over at ${state.clubs[offer.clubId].stadiumName} with a ${formatMoney(offer.transferBudget)} transfer budget.`,
        date: state.currentDate,
        featured: true,
      },
      ...state.news,
    ],
  };
}

export function rolloverSeason(state: CareerState): CareerState {
  // Award league title if user finished 1st
  const uClub = state.clubs[state.userClubId];
  const uTable = state.standings[uClub.leagueId] ?? [];
  const wonLeague = uTable[0]?.clubId === uClub.id;
  const nextSeasonNum = state.seasonNumber + 1;
  const startYear = (Number(state.seasonLabel.split('/')[0]) || 2026) + 1;
  const nextLabel = `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
  const nextStart = `${startYear}-08-08`;

  const trophies = [...state.manager.trophies];
  const awards = [...state.manager.awards];
  if (wonLeague) {
    const comp = state.competitions.find((c) => c.id === uClub.leagueId);
    trophies.push({ season: state.seasonLabel, competitionName: comp?.name ?? 'League', clubName: uClub.name });
    awards.push(`${state.seasonLabel} Manager of the Season`);
  }

  // Age players, grow young, decline veterans, reset season stats
  const nextPlayers: Record<string, Player> = {};
  for (const [id, p] of Object.entries(state.players)) {
    const newAge = p.age + 1;
    let delta = 0;
    if (newAge <= 22 && p.overall < p.potential) delta = Math.min(2, p.potential - p.overall);
    else if (newAge <= 25 && p.overall < p.potential) delta = 1;
    else if (newAge >= 32) delta = newAge >= 35 ? -3 : -1;
    const newOvr = clamp(p.overall + delta, 52, 95);
    const newContract = p.clubId ? Math.max(1, p.contractYears - 1) : 0;
    nextPlayers[id] = {
      ...p,
      age: newAge,
      overall: newOvr,
      marketValue: computeMarketValue(newOvr, p.potential, newAge),
      wage: computeWeeklyWage(newOvr, newAge),
      contractYears: newContract,
      fitness: 94,
      injuryDays: 0,
      stats: { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, ratingSum: 0, minutes: 0 },
    };
  }

  // Refresh club transfer budgets
  const nextClubs: Record<string, typeof uClub> = {};
  for (const [cid, c] of Object.entries(state.clubs)) {
    const bonus = cid === uClub.id && wonLeague ? 28_000_000 : 12_000_000;
    nextClubs[cid] = recalcClubRatings(
      {
        ...c,
        transferBudget: c.category === 'national' ? 0 : c.transferBudget + bonus + Math.round(c.reputation * 250_000),
      },
      nextPlayers
    );
  }

  const nextYouth: YouthPlayer[] = state.youthAcademy.map((y) => ({ ...y, age: Math.min(18, y.age + 1), overall: Math.min(y.truePotential, y.overall + 2) }));
  const nextState: CareerState = {
    ...state,
    seasonNumber: nextSeasonNum,
    seasonLabel: nextLabel,
    currentDate: nextStart,
    players: nextPlayers,
    clubs: nextClubs,
    youthAcademy: nextYouth,
    standings: createStandings(state.competitions),
    fixtures: createSeasonFixtures(state.competitions, nextStart),
    manager: {
      ...state.manager,
      age: state.manager.age + 1,
      reputation: clamp(state.manager.reputation + (wonLeague ? 5 : 1), 20, 99),
      approval: clamp(wonLeague ? 88 : state.manager.approval + 6, 40, 100),
      trophies,
      awards,
    },
    inbox: [
      {
        id: `msg_newseason_${nextSeasonNum}`,
        sender: `${uClub.name} Board`,
        senderRole: 'Board',
        subject: `Welcome to the ${nextLabel} campaign`,
        body: wonLeague
          ? `Fresh off winning the title, the board has replenished your transfer budget and expects another trophy challenge in ${nextLabel}.`
          : `The ${nextLabel} season is here. Your transfer budget has been topped up and fixtures are released.`,
        date: nextStart,
        read: false,
        urgent: true,
      },
      ...state.inbox,
    ],
    seed: state.seed + 101,
  };
  generateJobOffers(nextState, false);
  return nextState;
}

export function launchScoutMission(
  state: CareerState,
  scoutId: string,
  region: ScoutRegion,
  focus: ScoutMission['focus']
): CareerState {
  const scout = state.staff.find((s) => s.id === scoutId);
  if (!scout) return state;
  const mission: ScoutMission = {
    id: `sm_${state.seed}_${Date.now()}`,
    scoutId,
    scoutName: scout.name,
    region,
    focus,
    positionFilter: 'ANY',
    daysRemaining: 8,
    totalDays: 8,
    active: true,
    discoveredPlayerIds: [],
  };
  return {
    ...state,
    scoutMissions: [...state.scoutMissions.filter((m) => m.scoutId !== scoutId), mission],
    seed: state.seed + 3,
  };
}

export function runYouthTournament(state: CareerState): { state: CareerState; summary: string } {
  const rng = createPRNG(state.seed + 77);
  const won = rng.chance(0.58);
  const nextYouth = state.youthAcademy.map((y) => ({
    ...y,
    overall: won && y.overall < y.truePotential && rng.chance(0.55) ? y.overall + 1 : y.overall,
    progress: clamp(y.progress + (won ? 28 : 16), 0, 99),
  }));
  return {
    state: { ...state, youthAcademy: nextYouth, seed: state.seed + 11 },
    summary: won
      ? 'Your U18 Academy won the regional tournament! Several prospects jumped +1 OVR.'
      : 'Your U18 Academy reached the semi-finals. Prospects gained valuable match experience.',
  };
}
