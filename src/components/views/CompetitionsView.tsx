import { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { ASSETS } from '../../data/assets';
import { sortStandings } from '../../engine/careerSim';
import { formatDateShort, formatMoney } from '../../engine/storage';
import type { CareerState } from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { CountryFlag } from '../CountryFlag';
import { EditorialImage } from '../EditorialImage';
import { PlayerPortrait } from '../PlayerPortrait';

interface CompetitionsViewProps {
  career: CareerState;
}

export function CompetitionsView({ career }: CompetitionsViewProps) {
  const userClub = career.clubs[career.userClubId];
  const [compId, setCompId] = useState(userClub?.leagueId ?? career.competitions[0]?.id ?? '');
  const [subTab, setSubTab] = useState<'standings' | 'fixtures' | 'leaders'>('standings');

  const comp = career.competitions.find((c) => c.id === compId) ?? career.competitions[0];
  const table = useMemo(() => {
    if (!comp || !career.standings[comp.id]) return [];
    return sortStandings(career.standings[comp.id]);
  }, [comp, career.standings]);

  const compFixtures = useMemo(() => {
    if (!comp) return [];
    return career.fixtures.filter((f) => f.competitionId === comp.id);
  }, [comp, career.fixtures]);

  const knockoutRounds = useMemo(() => {
    const groups: Record<string, typeof compFixtures> = {};
    for (const fx of compFixtures) {
      const key = fx.round || `Matchday ${fx.matchday}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(fx);
    }
    return Object.entries(groups);
  }, [compFixtures]);

  const leaders = useMemo(() => {
    if (!comp) return { scorers: [], assisters: [] };
    const clubSet = new Set(comp.teamIds);
    const eligible = Object.values(career.players).filter((p) => p.clubId && clubSet.has(p.clubId));
    const scorers = [...eligible]
      .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.avgRating - a.stats.avgRating || b.overall - a.overall)
      .slice(0, 12);
    const assisters = [...eligible]
      .sort((a, b) => b.stats.assists - a.stats.assists || b.stats.avgRating - a.stats.avgRating || b.overall - a.overall)
      .slice(0, 12);
    return { scorers, assisters };
  }, [comp, career.players]);

  const isLeague = comp?.type === 'league';

  const statusLabel = (rank: number, total: number): { text: string; tone: string } => {
    if (rank === 1) return { text: 'Champion · UCL', tone: 'text-[#E5C158]' };
    if (rank === 2) return { text: 'Champions Cup', tone: 'text-[#14D392]' };
    if (rank === 3) return { text: 'Europa Shield', tone: 'text-sky-400' };
    if (rank === total) return { text: 'Relegation Zone', tone: 'text-red-400' };
    return { text: 'Mid-Table', tone: 'text-slate-500' };
  };

  return (
    <div className="space-y-2.5 max-w-[1400px] mx-auto">
      {/* Trophy Hero Banner */}
      <section className="relative overflow-hidden rounded-[2px] border border-white/12 bg-[#0C1017] min-h-[100px] flex items-end">
        <EditorialImage
          src={ASSETS.trophySpotlight}
          alt="Championship silver trophy under dark spotlight"
          className="absolute inset-0 w-full h-full object-center opacity-55"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(95deg, rgba(7,9,13,0.97) 0%, rgba(7,9,13,0.82) 52%, rgba(7,9,13,0.42) 100%)',
          }}
        />
        <div className="relative z-10 w-full px-6 py-5 flex flex-col md:flex-row md:items-end justify-between gap-2.5">
          <div>
            <div className="text-[11px] text-[#E5C158] uppercase tracking-[0.2em] font-bold flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{comp?.country} · {comp?.type}</span>
            </div>
            <h1 className="font-display italic text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-wide mt-1 leading-none">
              {comp?.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              {career.seasonLabel} Season
              <span aria-hidden="true" className="mx-2 text-white/25">·</span>
              {comp?.teamIds.length ?? 0} Teams
              <span aria-hidden="true" className="mx-2 text-white/25">·</span>
              Prize Pool <span className="font-mono-num text-[#14D392] font-semibold">{formatMoney(comp?.prizePool ?? 0)}</span>
            </p>
          </div>

          <select
            aria-label="Select competition"
            value={comp?.id ?? ''}
            onChange={(e) => {
              setCompId(e.target.value);
              setSubTab('standings');
            }}
            className="fd-input px-3.5 py-2 text-sm"
          >
            {career.competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.country})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Switcher Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0C1017] border border-white/10 rounded-[2px] overflow-x-auto">
          {[
            { id: 'standings', label: isLeague ? 'League Table' : 'Knockout Bracket' },
            { id: 'fixtures', label: 'Fixtures & Results' },
            { id: 'leaders', label: 'Top Scorers & Assists' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'standings' | 'fixtures' | 'leaders')}
              className={`px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-[2px] transition-colors whitespace-nowrap ${
                subTab === t.id ? 'bg-[#10B981] text-[#04130C]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="text-xs font-mono-num text-slate-400">
          Played {compFixtures.filter((f) => f.played).length} / {compFixtures.length} fixtures
        </div>
      </div>

      {/* Standings */}
      {subTab === 'standings' && isLeague && (
        <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#121722] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2.5 px-4 font-semibold w-10">#</th>
                  <th className="py-1.5 px-2.5 font-semibold">Club</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">P</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">W</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">D</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">L</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">GF</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">GA</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">GD</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">PTS</th>
                  <th className="py-1.5 px-2.5 font-semibold">Form</th>
                  <th className="py-2.5 px-4 font-semibold">Qualification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {table.map((row, idx) => {
                  const club = career.clubs[row.clubId];
                  if (!club) return null;
                  const isUser = club.id === career.userClubId;
                  const qual = statusLabel(idx + 1, table.length);
                  return (
                    <tr key={row.clubId} className={isUser ? 'bg-[#10B981]/12' : 'hover:bg-white/[0.02]'}>
                      <td className={`py-2.5 px-4 font-mono-num font-bold ${idx === 0 ? 'text-[#E5C158]' : 'text-slate-300'}`}>
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-2.5">
                        <div className="flex items-center gap-2.5">
                          <ClubCrest
                            primary={club.primaryColor}
                            secondary={club.secondaryColor}
                            accent={club.accentColor}
                            pattern={club.crestPattern}
                            shortName={club.shortName}
                            size={24}
                          />
                          <span className={`font-semibold whitespace-nowrap ${isUser ? 'text-white' : 'text-slate-200'}`}>
                            {club.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.played}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.won}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.drawn}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.lost}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.gf}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300">{row.ga}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-200">
                        {row.gd > 0 ? `+${row.gd}` : row.gd}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono-num font-bold text-white">{row.points}</td>
                      <td className="py-1.5 px-2.5 whitespace-nowrap">
                        {row.form.length === 0 ? (
                          <span className="text-slate-600 font-mono-num text-xs">—</span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            {row.form.map((f, fi) => (
                              <span
                                key={fi}
                                className={`w-[18px] h-[18px] inline-flex items-center justify-center rounded-[1px] font-mono-num text-[10px] font-bold ${
                                  f === 'W'
                                    ? 'bg-[#10B981]/20 text-[#14D392]'
                                    : f === 'D'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-red-500/20 text-red-400'
                                }`}
                              >
                                {f}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className={`py-2.5 px-4 text-xs whitespace-nowrap font-medium ${qual.tone}`}>{qual.text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-white/10 bg-[#121722] text-[11px] text-slate-400 flex flex-wrap gap-x-5 gap-y-1">
            <span><strong className="text-[#E5C158]">1st</strong> Champion &amp; Champions Cup</span>
            <span><strong className="text-[#14D392]">2nd</strong> Champions Cup</span>
            <span><strong className="text-sky-400">3rd</strong> Europa Shield</span>
            <span><strong className="text-red-400">8th</strong> Relegation Zone</span>
          </div>
        </section>
      )}

      {/* Knockout Bracket */}
      {subTab === 'standings' && !isLeague && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {knockoutRounds.map(([roundName, fixtures]) => (
            <div key={roundName} className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#121722] border-b border-white/10">
                <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                  {roundName}
                </h3>
              </div>
              <div className="p-3 space-y-2.5">
                {fixtures.map((fx) => {
                  const hc = career.clubs[fx.homeClubId];
                  const ac = career.clubs[fx.awayClubId];
                  if (!hc || !ac) return null;
                  const isUserTie =
                    hc.id === career.userClubId ||
                    ac.id === career.userClubId ||
                    hc.id === career.userNationalTeamId ||
                    ac.id === career.userNationalTeamId;
                  return (
                    <div
                      key={fx.id}
                      className={`p-3 rounded-[2px] border text-xs space-y-1.5 ${
                        isUserTie ? 'bg-[#10B981]/12 border-[#10B981]/55' : 'bg-[#121722] border-white/10'
                      }`}
                    >
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 flex justify-between font-mono-num">
                        <span>{formatDateShort(fx.date)}</span>
                        <span>{fx.played ? 'FT' : 'Scheduled'}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-100 font-semibold truncate">
                          <ClubCrest primary={hc.primaryColor} secondary={hc.secondaryColor} shortName={hc.shortName} size={20} />
                          <span className="truncate">{hc.name}</span>
                        </span>
                        <span className="font-mono-num font-bold text-white">
                          {fx.played && fx.result ? fx.result.homeGoals : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-100 font-semibold truncate">
                          <ClubCrest primary={ac.primaryColor} secondary={ac.secondaryColor} shortName={ac.shortName} size={20} />
                          <span className="truncate">{ac.name}</span>
                        </span>
                        <span className="font-mono-num font-bold text-white">
                          {fx.played && fx.result ? fx.result.awayGoals : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {knockoutRounds.length < 3 && (
            <div className="bg-[#0C1017] border border-dashed border-white/10 rounded-[2px] p-3 flex items-center justify-center text-xs text-slate-500 text-center">
              Subsequent knockout rounds draw automatically once all ties in the current round conclude.
            </div>
          )}
        </section>
      )}

      {/* Fixtures List */}
      {subTab === 'fixtures' && (
        <section className="space-y-4">
          {knockoutRounds.map(([roundName, fixtures]) => (
            <div key={roundName} className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
              <div className="px-4 py-2 bg-[#121722] border-b border-white/10 flex items-center justify-between text-xs">
                <span className="font-display italic text-base font-bold uppercase tracking-wider text-white">
                  {roundName}
                </span>
                <span className="font-mono-num text-slate-400">{formatDateShort(fixtures[0].date)}</span>
              </div>
              <div className="divide-y divide-white/[0.05]">
                {fixtures.map((fx) => {
                  const hc = career.clubs[fx.homeClubId];
                  const ac = career.clubs[fx.awayClubId];
                  if (!hc || !ac) return null;
                  const isUser =
                    hc.id === career.userClubId ||
                    ac.id === career.userClubId ||
                    hc.id === career.userNationalTeamId ||
                    ac.id === career.userNationalTeamId;
                  return (
                    <div
                      key={fx.id}
                      className={`grid grid-cols-12 items-center px-4 py-2.5 text-xs sm:text-sm ${
                        isUser ? 'bg-[#10B981]/12' : ''
                      }`}
                    >
                      <div className="col-span-5 flex items-center justify-end gap-2 text-right min-w-0">
                        <span className="truncate text-slate-100 font-medium">{hc.name}</span>
                        <ClubCrest primary={hc.primaryColor} secondary={hc.secondaryColor} shortName={hc.shortName} size={22} />
                      </div>
                      <div className="col-span-2 text-center font-mono-num font-bold text-white">
                        {fx.played && fx.result ? `${fx.result.homeGoals} - ${fx.result.awayGoals}` : 'vs'}
                      </div>
                      <div className="col-span-5 flex items-center gap-2 min-w-0">
                        <ClubCrest primary={ac.primaryColor} secondary={ac.secondaryColor} shortName={ac.shortName} size={22} />
                        <span className="truncate text-slate-100 font-medium">{ac.name}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Top Scorers & Assists */}
      {subTab === 'leaders' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
          {[
            { title: 'Top Scorers', rows: leaders.scorers, statKey: 'goals' as const, label: 'Goals' },
            { title: 'Top Assists', rows: leaders.assisters, statKey: 'assists' as const, label: 'Assists' },
          ].map((board) => (
            <div key={board.title} className="overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 bg-[#121722]">
                <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                  {board.title}
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2 px-4 w-8">#</th>
                      <th className="py-2 px-3">Player</th>
                      <th className="py-2 px-3">Club</th>
                      <th className="py-2 px-3 text-right">Apps</th>
                      <th className="py-2 px-4 text-right">{board.label}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {board.rows.map((p, i) => {
                      const club = p.clubId ? career.clubs[p.clubId] : null;
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02]">
                          <td className={`py-2 px-4 font-mono-num ${i === 0 ? 'text-[#E5C158] font-bold' : 'text-slate-400'}`}>
                            {i + 1}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="flex items-center gap-2">
                              <PlayerPortrait
                                id={p.id}
                                name={p.name}
                                skinTone={p.skinTone}
                                hairColor={p.hairColor}
                                jerseyPrimary={club?.primaryColor}
                                jerseySecondary={club?.secondaryColor}
                                jerseyAccent={club?.accentColor}
                                pattern={club?.crestPattern}
                                isGK={p.position === 'GK'}
                                size={28}
                              />
                              <span>
                                <span className="font-semibold text-white">{p.name}</span>
                                <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                  <CountryFlag country={p.nationality} size={13} />
                                  <span className="font-mono-num">{p.position}</span>
                                </span>
                              </span>
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-300 whitespace-nowrap">
                            {club ? (
                              <span className="flex items-center gap-1.5 text-xs">
                                <ClubCrest primary={club.primaryColor} secondary={club.secondaryColor} shortName={club.shortName} size={18} />
                                <span>{club.shortName}</span>
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num text-slate-400">{p.stats.appearances}</td>
                          <td className="py-2 px-4 text-right font-mono-num font-bold text-[#E5C158]">
                            {p.stats[board.statKey]}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
