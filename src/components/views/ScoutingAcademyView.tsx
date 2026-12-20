import { useState } from 'react';
import { ASSETS } from '../../data/assets';
import { formatMoney } from '../../engine/storage';
import type { CareerState, ScoutMission, ScoutRegion, TrainingCategory } from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { EditorialImage } from '../EditorialImage';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface ScoutingAcademyViewProps {
  career: CareerState;
  mode: 'scouting' | 'academy';
  onLaunchMission: (scoutId: string, region: ScoutRegion, focus: ScoutMission['focus']) => void;
  onPromoteYouth: (youthId: string) => void;
  onUpdateYouthFocus: (youthId: string, focus: TrainingCategory) => void;
  onRunYouthTournament: () => void;
  onSignYouthContract: (youthId: string) => void;
  onToggleShortlist: (playerId: string) => void;
}

const REGIONS: ScoutRegion[] = ['Europe', 'South America', 'Africa', 'Asia', 'North America', 'Oceania'];
const FOCUSES: ScoutMission['focus'][] = ['Any', 'First Team', 'Young Talent', 'Hidden Gem', 'Youth Academy'];

export function ScoutingAcademyView({
  career,
  mode,
  onLaunchMission,
  onPromoteYouth,
  onUpdateYouthFocus,
  onRunYouthTournament,
  onSignYouthContract,
  onToggleShortlist,
}: ScoutingAcademyViewProps) {
  const club = career.clubs[career.userClubId];
  const scouts = career.staff.filter((s) => s.role === 'Chief Scout' || s.role === 'Scout');
  const [scoutId, setScoutId] = useState(scouts[0]?.id ?? '');
  const [region, setRegion] = useState<ScoutRegion>('South America');
  const [focus, setFocus] = useState<ScoutMission['focus']>('Young Talent');

  if (mode === 'academy') {
    return (
      <div className="max-w-[1400px] mx-auto space-y-2.5">
        <div className="relative rounded-[2px] overflow-hidden border border-white/12 bg-[#0C1017] min-h-[104px] flex items-end">
          <EditorialImage
            src={ASSETS.trainingGround}
            alt="Club academy training pitch at sunrise"
            className="absolute inset-0 w-full h-full opacity-55"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(95deg, rgba(7,9,13,0.97) 0%, rgba(7,9,13,0.82) 55%, rgba(7,9,13,0.4) 100%)',
            }}
          />
          <div className="relative z-10 w-full px-6 py-5 flex flex-wrap items-end justify-between gap-2.5">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#14D392] font-bold">
                {club.name} Development Pathway
              </div>
              <h2 className="font-display italic text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-wide mt-1 leading-none">
                Youth Academy · U18 Squad
              </h2>
              <p className="text-xs text-slate-300 mt-1.5">
                {career.youthAcademy.length} / 14 prospects enrolled · Develop talent, host youth tournaments, and promote graduates.
              </p>
            </div>
            <button
              type="button"
              onClick={onRunYouthTournament}
              className="fd-btn-primary fd-cut-r px-5 py-2.5 text-xs uppercase tracking-wider whitespace-nowrap"
            >
              Play Youth Tournament
            </button>
          </div>
        </div>

        <div className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-[#121722] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Player</th>
                <th className="py-2.5 px-3 font-semibold">Pos</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">Age</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">OVR</th>
                <th className="py-2.5 px-3 font-semibold text-right">POT Range</th>
                <th className="py-2.5 px-3 font-semibold">Growth</th>
                <th className="py-2.5 px-3 font-semibold">Focus</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {career.youthAcademy.map((y) => (
                <tr key={y.id} className="hover:bg-white/[0.02]">
                  <td className="py-2 px-4">
                    <div className="flex items-center gap-2.5">
                      <PlayerPortrait
                        id={y.id}
                        name={y.name}
                        skinTone={y.skinTone}
                        hairColor={y.hairColor}
                        jerseyPrimary={club.primaryColor}
                        jerseySecondary={club.secondaryColor}
                        jerseyAccent={club.accentColor}
                        pattern={club.crestPattern}
                        isGK={y.position === 'GK'}
                        size={32}
                      />
                      <div>
                        <div className="font-semibold text-white">{y.name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <CountryFlag country={y.nationality} size={13} />
                          <span>{y.personality}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-xs font-mono-num font-bold text-slate-200">{y.position}</td>
                  <td className="py-2 px-2.5 text-right font-mono-num text-slate-300">{y.age}</td>
                  <td className="py-2 px-2.5 text-right">
                    <RatingBadge value={y.overall} size="xs" />
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num font-semibold text-[#14D392]">
                    {y.potentialMin}–{y.potentialMax}
                  </td>
                  <td className="py-2 px-3">
                    <div className="w-24 h-1.5 bg-[#1B2230] overflow-hidden">
                      <div className="h-full bg-[#D4AF37]" style={{ width: `${y.progress}%` }} />
                    </div>
                  </td>
                  <td className="py-2 px-3">
                    <select
                      aria-label={`Training focus for ${y.name}`}
                      value={y.trainingFocus}
                      onChange={(e) => onUpdateYouthFocus(y.id, e.target.value as TrainingCategory)}
                      className="fd-input px-2 py-1 text-xs"
                    >
                      {(
                        ['Attacking', 'Defending', 'Passing', 'Physical', 'Tactical', 'Shooting', 'Goalkeeping'] as TrainingCategory[]
                      ).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-4 text-right whitespace-nowrap space-x-2">
                    {!y.contractSigned ? (
                      <button
                        type="button"
                        onClick={() => onSignYouthContract(y.id)}
                        className="fd-btn-secondary px-2.5 py-1 text-[11px] uppercase tracking-wider"
                      >
                        Sign ({formatMoney(y.wage)}/wk)
                      </button>
                    ) : (
                      <span className="text-[11px] uppercase tracking-wider text-slate-400">Signed</span>
                    )}
                    <button
                      type="button"
                      onClick={() => onPromoteYouth(y.id)}
                      className="fd-btn-primary px-3 py-1 text-[11px] uppercase tracking-wider"
                    >
                      Promote
                    </button>
                  </td>
                </tr>
              ))}
              {career.youthAcademy.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-500">
                    Academy is empty. Send a scout with Youth Academy focus.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const discovered = career.scoutedPlayerIds.map((id) => career.players[id]).filter(Boolean);

  return (
    <div className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
      <section className="lg:col-span-5 p-3 space-y-3">
        <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white pb-2 border-b border-white/10">
          Global Scouting Network
        </h2>
        {scouts.length === 0 ? (
          <p className="text-xs text-slate-400">
            Hire a Chief Scout or Scout in the Club section to dispatch assignments.
          </p>
        ) : (
          <div className="space-y-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Assign Scout</span>
              <select
                value={scoutId || scouts[0].id}
                onChange={(e) => setScoutId(e.target.value)}
                className="fd-input px-3 py-2 text-xs sm:text-sm"
              >
                {scouts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role} · {s.rating})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Target Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as ScoutRegion)}
                className="fd-input px-3 py-2 text-xs sm:text-sm"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Scouting Focus</span>
              <select
                value={focus}
                onChange={(e) => setFocus(e.target.value as ScoutMission['focus'])}
                className="fd-input px-3 py-2 text-xs sm:text-sm"
              >
                {FOCUSES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => onLaunchMission(scoutId || scouts[0].id, region, focus)}
              className="fd-btn-primary w-full py-2.5 text-xs uppercase tracking-wider"
            >
              Dispatch Scout
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-white/10 space-y-2.5">
          <h3 className="text-[10px] uppercase tracking-[0.18em] font-semibold text-slate-400">
            Active Assignments
          </h3>
          {career.scoutMissions.length === 0 ? (
            <p className="text-xs text-slate-500">No scouts currently on assignment.</p>
          ) : (
            career.scoutMissions.map((m) => (
              <div key={m.id} className="p-3 bg-[#121722] border border-white/10 rounded-[2px] text-xs space-y-1.5">
                <div className="flex justify-between text-white font-semibold">
                  <span>{m.region} · {m.focus}</span>
                  <span className="font-mono-num text-[#14D392]">{m.daysRemaining}d</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {m.scoutName} · {m.discoveredPlayerIds.length} reports filed
                </div>
                <div className="h-1 bg-[#1B2230] overflow-hidden">
                  <div
                    className="h-full bg-[#10B981]"
                    style={{ width: `${Math.max(0, Math.min(100, ((m.totalDays - m.daysRemaining) / Math.max(1, m.totalDays)) * 100))}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="lg:col-span-7 p-3">
        <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white pb-2 border-b border-white/10">
          Scouted Reports ({discovered.length})
        </h2>
        {discovered.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            Advance the calendar for your scouts to return with player reports.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06] text-sm">
            {discovered.map((p) => {
              const saved = career.shortlistIds.includes(p.id);
              const pc = p.clubId ? career.clubs[p.clubId] : null;
              return (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerPortrait
                      id={p.id}
                      name={p.name}
                      skinTone={p.skinTone}
                      hairColor={p.hairColor}
                      jerseyPrimary={pc?.primaryColor}
                      jerseySecondary={pc?.secondaryColor}
                      jerseyAccent={pc?.accentColor}
                      pattern={pc?.crestPattern}
                      isGK={p.position === 'GK'}
                      size={36}
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {p.name} <span className="text-xs font-mono-num text-slate-400 ml-1">{p.position}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <CountryFlag country={p.nationality} size={13} />
                        <span>Age {p.age}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{pc ? pc.name : 'Free Agent'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{formatMoney(p.marketValue)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="flex items-center gap-1.5">
                      <RatingBadge value={p.overall} size="xs" />
                      <span className="font-mono-num text-xs text-[#14D392] font-semibold">/{p.potential}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleShortlist(p.id)}
                      className="fd-btn-secondary px-3 py-1 text-[11px] uppercase tracking-wider"
                    >
                      {saved ? 'Shortlisted' : 'Shortlist'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
