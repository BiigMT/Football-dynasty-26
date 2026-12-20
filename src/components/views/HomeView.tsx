import { useState } from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { ASSETS } from '../../data/assets';
import {
  getClubTotalWeeklyWages,
  getNextUserFixture,
  getUserLeaguePosition,
  sortStandings,
} from '../../engine/careerSim';
import { formatDateShort, formatMoney } from '../../engine/storage';
import type { CareerState, DashboardSection } from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { EditorialImage } from '../EditorialImage';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface HomeViewProps {
  career: CareerState;
  onNavigate: (s: DashboardSection) => void;
  onPlayMatchday: () => void;
  onAdvanceToMatch: () => void;
}

export function HomeView({ career, onNavigate, onPlayMatchday, onAdvanceToMatch }: HomeViewProps) {
  const [hubTab, setHubTab] = useState<'fixtures' | 'club' | 'news'>('fixtures');
  const club = career.clubs[career.userClubId];
  const nextFixture = getNextUserFixture(career);
  const leaguePos = getUserLeaguePosition(career);
  const leagueComp = career.competitions.find((c) => c.id === club.leagueId);
  const sortedTable = sortStandings(career.standings[club.leagueId] ?? []);
  const myRow = sortedTable.find((r) => r.clubId === club.id);
  const squad = club.lineupIds.map((id) => career.players[id]).filter(Boolean);
  const avgMorale = squad.length ? Math.round(squad.reduce((s, p) => s + p.morale, 0) / squad.length) : 75;
  const injured = squad.filter((p) => p.injuryDays > 0);
  const weeklyWages = getClubTotalWeeklyWages(career, club.id);

  // Top 5 plus user club row if ranked 6th or lower
  const miniTable = sortedTable.slice(0, 5);
  const userInTop5 = miniTable.some((r) => r.clubId === club.id);
  const miniRows = !userInTop5 && myRow ? [...miniTable, myRow] : miniTable;

  const recentResults = career.fixtures
    .filter((f) => f.played && (f.homeClubId === club.id || f.awayClubId === club.id))
    .slice(-5)
    .reverse();

  const upcoming = career.fixtures
    .filter((f) => !f.played && (f.homeClubId === club.id || f.awayClubId === club.id))
    .slice(0, 4);

  const nextHome = nextFixture ? career.clubs[nextFixture.homeClubId] : null;
  const nextAway = nextFixture ? career.clubs[nextFixture.awayClubId] : null;
  const isToday = nextFixture?.date === career.currentDate;
  const leadNews = career.news[0];
  const wireNews = career.news.slice(1, 5);

  return (
    <div className="fd-home-view max-w-[1400px] mx-auto space-y-3">
      {/* Matchday Showcase Hero */}
      <section className="fd-command-hero relative overflow-hidden rounded-[2px] border border-white/12 bg-[#0C1017] min-h-[150px] flex items-center">
        <EditorialImage
          src={ASSETS.matchdayTunnel}
          alt="Stadium players tunnel leading onto floodlit pitch"
          className="absolute inset-0 w-full h-full object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: nextHome && nextAway
              ? `linear-gradient(96deg, rgba(7,9,13,0.97) 0%, ${nextHome.primaryColor}2E 28%, rgba(7,9,13,0.82) 56%, ${nextAway.primaryColor}26 84%, rgba(7,9,13,0.72) 100%)`
              : 'linear-gradient(92deg, rgba(7,9,13,0.96) 0%, rgba(7,9,13,0.78) 60%, rgba(7,9,13,0.48) 100%)',
          }}
        />
        <div className="relative z-10 w-full px-4 sm:px-6 py-3 flex flex-row items-center justify-between gap-3">
          {nextFixture && nextHome && nextAway ? (
            <>
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-bold">
                  <span className="inline-block w-5 h-[2px] bg-[#10B981]" aria-hidden="true" />
                  <span className="text-[#14D392]">{nextFixture.competitionName}</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="text-slate-300">{nextFixture.round}</span>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="font-mono-num text-[#E5C158]">{formatDateShort(nextFixture.date)}</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest
                      primary={nextHome.primaryColor}
                      secondary={nextHome.secondaryColor}
                      accent={nextHome.accentColor}
                      pattern={nextHome.crestPattern}
                      shortName={nextHome.shortName}
                      size={46}
                    />
                    <div className="min-w-0">
                      <div className="font-display italic text-xl xl:text-[27px] font-extrabold uppercase text-white leading-none tracking-wide truncate">
                        {nextHome.name}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-300 mt-1">
                        <RatingBadge value={nextHome.overallRating} size="xs" />
                        <span className="uppercase tracking-wider text-[10px] text-slate-400">Home</span>
                      </div>
                    </div>
                  </div>

                  <span className="font-display italic text-lg xl:text-2xl font-extrabold text-[#D4AF37] px-1 shrink-0 self-start sm:self-center pl-14 sm:pl-1">
                    VS
                  </span>

                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest
                      primary={nextAway.primaryColor}
                      secondary={nextAway.secondaryColor}
                      accent={nextAway.accentColor}
                      pattern={nextAway.crestPattern}
                      shortName={nextAway.shortName}
                      size={46}
                    />
                    <div className="min-w-0">
                      <div className="font-display italic text-2xl xl:text-[32px] font-extrabold uppercase text-white leading-none tracking-wide truncate">
                        {nextAway.name}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-300 mt-1">
                        <RatingBadge value={nextAway.overallRating} size="xs" />
                        <span className="uppercase tracking-wider text-[10px] text-slate-400">Away</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-300">
                  {nextHome.stadiumName}, {nextHome.city}
                  <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                  Setup <span className="font-mono-num text-white">{club.tactics.formation}</span> ({club.tactics.mentality})
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
                {!isToday && (
                  <button
                    type="button"
                    onClick={onAdvanceToMatch}
                    className="fd-btn-secondary flex-1 sm:flex-initial px-4 py-2.5 text-xs uppercase tracking-wider whitespace-nowrap text-center"
                  >
                    Sim to Matchday
                  </button>
                )}
                <button
                  type="button"
                  onClick={onPlayMatchday}
                  className="fd-btn-primary fd-cut-r flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 font-display italic uppercase text-xl tracking-wider whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" strokeWidth={1.75} />
                  <span>{isToday ? 'Play 3D Matchday' : 'Jump to Matchday'}</span>
                </button>
              </div>
            </>
          ) : (
            <div>
              <h2 className="font-display italic text-3xl font-extrabold uppercase text-white">Season Complete</h2>
              <p className="text-sm text-slate-300 mt-1">Advance the calendar to begin the next campaign.</p>
            </div>
          )}
        </div>
      </section>

      {/* Hairline-Divided Broadcast KPI Strip */}
      <section className="fd-command-metrics grid grid-cols-2 lg:grid-cols-4 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 divide-x divide-white/10">
        <div className="px-3 sm:px-4 py-2.5">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">League Position</div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-display italic text-4xl font-extrabold text-white tabular-nums leading-none">
              #{leaguePos}
            </span>
            <span className="text-xs text-slate-400 font-mono-num">
              {myRow ? `${myRow.points} pts · ${myRow.won}-${myRow.drawn}-${myRow.lost}` : '0 pts'}
            </span>
          </div>
        </div>
        <div className="px-4 sm:px-5 py-3.5">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Transfer Budget</div>
          <div className="mt-1 font-display italic text-4xl font-extrabold text-[#14D392] tabular-nums leading-none">
            {formatMoney(club.transferBudget)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-num mt-1">
            Wages {formatMoney(weeklyWages)} / {formatMoney(club.wageBudget)}
          </div>
        </div>
        <div className="px-4 sm:px-5 py-3.5">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Board Approval</div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-display italic text-4xl font-extrabold text-[#E5C158] tabular-nums leading-none">
              {career.manager.approval}
            </span>
            <span className="text-xs text-slate-400 font-mono-num">/ 100 · Rep {career.manager.reputation}</span>
          </div>
        </div>
        <div className="px-4 sm:px-5 py-3.5">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Squad Morale</div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-display italic text-4xl font-extrabold text-white tabular-nums leading-none">
              {avgMorale}%
            </span>
            <span className={`text-xs ${injured.length > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
              {injured.length === 0 ? 'Full squad fit' : `${injured.length} injured`}
            </span>
          </div>
        </div>
      </section>

      {/* Compact hub tabs keep the home screen inside the landscape viewport. */}
      <div className="fd-command-tabs flex items-center gap-1 bg-[#0C1017] border border-white/10 p-1">
        {([
          ['fixtures', 'Fixtures & Table'],
          ['club', 'Club & Medical'],
          ['news', 'News Wire'],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={hubTab === id} onClick={() => setHubTab(id)}
            className={`flex-1 px-3 py-2 text-[10px] sm:text-xs uppercase tracking-wider font-bold transition-colors ${
              hubTab === id ? 'bg-[#10B981]/15 text-[#14D392] border-b-2 border-[#10B981]' : 'text-slate-400 hover:text-white'
            }`}>
            {label}
          </button>
        ))}
      </div>
      <div className="fd-command-hub grid grid-cols-1 bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        {/* Left (5 cols): Fixtures, Recent Results & Mini Standings */}
        {hubTab === 'fixtures' && <section className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
                Upcoming Fixtures
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-[11px] uppercase tracking-wider font-semibold text-[#14D392] hover:text-emerald-200 flex items-center gap-1"
              >
                <span>Calendar</span>
                <ArrowRight className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
            <div className="mt-1.5 divide-y divide-white/[0.06] text-xs sm:text-sm">
              {upcoming.map((f) => {
                const isHome = f.homeClubId === club.id;
                const opp = career.clubs[isHome ? f.awayClubId : f.homeClubId];
                if (!opp) return null;
                return (
                  <div key={f.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubCrest
                        primary={opp.primaryColor}
                        secondary={opp.secondaryColor}
                        shortName={opp.shortName}
                        size={22}
                      />
                      <div className="min-w-0">
                        <div className="text-slate-100 truncate font-medium">
                          <span className="font-mono-num text-[11px] text-slate-400 mr-1.5">{isHome ? 'H' : 'A'}</span>
                          {opp.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{f.competitionName}</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono-num text-slate-400 shrink-0">
                      {formatDateShort(f.date).slice(0, 6)}
                    </span>
                  </div>
                );
              })}
              {upcoming.length === 0 && (
                <p className="py-3 text-xs text-slate-500">No upcoming fixtures scheduled.</p>
              )}
            </div>
          </div>

          {/* Mini League Standings */}
          {miniRows.length > 0 && (
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white truncate">
                  {leagueComp?.name ?? 'League Standings'}
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('competitions')}
                  className="text-[11px] uppercase tracking-wider font-semibold text-[#14D392] hover:text-emerald-200 flex items-center gap-1 shrink-0"
                >
                  <span>Full Table</span>
                  <ArrowRight className="w-3 h-3" strokeWidth={2} />
                </button>
              </div>
              <table className="w-full text-left text-xs mt-1.5">
                <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-1 w-6">#</th>
                    <th className="py-1">Club</th>
                    <th className="py-1 text-right w-7">P</th>
                    <th className="py-1 text-right w-9">GD</th>
                    <th className="py-1 text-right w-9">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {miniRows.map((row) => {
                    const rank = sortedTable.findIndex((r) => r.clubId === row.clubId) + 1;
                    const rc = career.clubs[row.clubId];
                    if (!rc) return null;
                    const isUser = rc.id === club.id;
                    return (
                      <tr key={row.clubId} className={isUser ? 'bg-[#10B981]/12' : ''}>
                        <td className={`py-1.5 font-mono-num ${rank === 1 ? 'text-[#E5C158] font-bold' : 'text-slate-400'}`}>
                          {rank}
                        </td>
                        <td className="py-1.5">
                          <span className="flex items-center gap-2 min-w-0">
                            <ClubCrest primary={rc.primaryColor} secondary={rc.secondaryColor} shortName={rc.shortName} size={18} />
                            <span className={`truncate ${isUser ? 'text-white font-semibold' : 'text-slate-300'}`}>
                              {rc.name}
                            </span>
                          </span>
                        </td>
                        <td className="py-1.5 text-right font-mono-num text-slate-400">{row.played}</td>
                        <td className="py-1.5 text-right font-mono-num text-slate-300">
                          {row.gd > 0 ? `+${row.gd}` : row.gd}
                        </td>
                        <td className="py-1.5 text-right font-mono-num font-bold text-white">{row.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Recent Results Strip */}
          <div>
            <div className="pb-2 border-b border-white/10">
              <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                Recent Results
              </h3>
            </div>
            <div className="mt-2 divide-y divide-white/[0.05] text-xs">
              {recentResults.length === 0 ? (
                <p className="py-2 text-slate-500">No matches played yet this season.</p>
              ) : (
                recentResults.map((f) => {
                  const isHome = f.homeClubId === club.id;
                  const opp = career.clubs[isHome ? f.awayClubId : f.homeClubId];
                  if (!opp) return null;
                  const ug = isHome ? f.result!.homeGoals : f.result!.awayGoals;
                  const og = isHome ? f.result!.awayGoals : f.result!.homeGoals;
                  const outcome = ug > og ? 'W' : ug === og ? 'D' : 'L';
                  const tone =
                    outcome === 'W'
                      ? 'bg-[#10B981]/20 text-[#14D392]'
                      : outcome === 'D'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-red-500/20 text-red-400';
                  return (
                    <div key={f.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-300 truncate">
                        {isHome ? 'vs' : '@'} {opp.name}
                      </span>
                      <span className="flex items-center gap-2 shrink-0 font-mono-num">
                        <span className="text-white font-semibold">
                          {ug}–{og}
                        </span>
                        <span className={`w-5 h-5 inline-flex items-center justify-center rounded-[1px] text-[10px] font-bold ${tone}`}>
                          {outcome}
                        </span>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>}
        
        {/* Club status */}
        {hubTab === 'club' && <section className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
                Board Expectations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('club')}
                className="text-[11px] uppercase tracking-wider font-semibold text-[#14D392] hover:text-emerald-200 flex items-center gap-1"
              >
                <span>Club</span>
                <ArrowRight className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
            <div className="mt-3 space-y-4">
              {career.objectives.map((obj) => (
                <div key={obj.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-100 font-medium">{obj.title}</span>
                    <span
                      className={`shrink-0 text-[11px] font-semibold ${
                        obj.status === 'Completed'
                          ? 'text-[#14D392]'
                          : obj.status === 'At Risk' || obj.status === 'Failed'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {obj.status}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#1B2230] overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-300 ${
                        obj.status === 'At Risk' || obj.status === 'Failed' ? 'bg-amber-500' : 'bg-[#10B981]'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, obj.progress))}%` }}
                    />
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    {obj.category} · {obj.priority} priority
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                Medical &amp; Availability
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('squad')}
                className="text-[11px] uppercase tracking-wider font-semibold text-[#14D392] hover:text-emerald-200 flex items-center gap-1"
              >
                <span>Squad</span>
                <ArrowRight className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
            <div className="mt-2 text-xs">
              {injured.length === 0 ? (
                <p className="py-3 text-slate-400">All registered players are fit for selection.</p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {injured.map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5 min-w-0">
                        <PlayerPortrait
                          id={p.id}
                          name={p.name}
                          skinTone={p.skinTone}
                          hairColor={p.hairColor}
                          jerseyPrimary={club.primaryColor}
                          jerseySecondary={club.secondaryColor}
                          jerseyAccent={club.accentColor}
                          pattern={club.crestPattern}
                          isGK={p.position === 'GK'}
                          size={30}
                        />
                        <span className="min-w-0">
                          <span className="block text-slate-100 font-medium truncate">{p.name}</span>
                          <span className="text-[10px] text-slate-500 font-mono-num">{p.position}</span>
                        </span>
                      </span>
                      <span className="text-red-400 font-mono-num shrink-0">
                        {p.injuryType ?? 'Injury'} · {p.injuryDays}d
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>}
        
        {/* News wire */}
        {hubTab === 'news' && <section className="p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
              News Wire
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="text-[11px] uppercase tracking-wider font-semibold text-[#14D392] hover:text-emerald-200 flex items-center gap-1"
            >
              <span>All</span>
              <ArrowRight className="w-3 h-3" strokeWidth={2} />
            </button>
          </div>

          {leadNews && (
            <article className="mt-3 pb-3 border-b border-white/10">
              <div className="relative h-24 w-full overflow-hidden rounded-[2px] mb-2.5">
                <EditorialImage
                  src={ASSETS.stadiumDusk}
                  alt={leadNews.headline}
                  className="w-full h-full object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07090D]/80 to-transparent" />
                <div className="absolute bottom-1.5 left-2 text-[10px] uppercase tracking-wider font-bold text-[#14D392]">
                  {leadNews.category} · {formatDateShort(leadNews.date)}
                </div>
              </div>
              <h3 className="font-display italic text-xl font-bold text-white leading-tight">
                {leadNews.headline}
              </h3>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{leadNews.summary}</p>
            </article>
          )}

          <div className="divide-y divide-white/[0.06] flex-1">
            {wireNews.map((item) => (
              <article key={item.id} className="py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  {item.category} · {formatDateShort(item.date)}
                </div>
                <h3 className="text-xs font-semibold text-slate-100 mt-0.5 leading-snug">{item.headline}</h3>
              </article>
            ))}
          </div>
        </section>}
      </div>
    </div>
  );
}
