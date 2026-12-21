import { useMemo } from 'react';
import { CheckCircle2, Dumbbell, Play } from 'lucide-react';
import { ASSETS } from '../../data/assets';
import type { CareerState, TrainingCategory } from '../../types/game';
import { EditorialImage } from '../EditorialImage';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface TrainingViewProps {
  career: CareerState;
  onUpdateSchedule: (schedule: TrainingCategory[]) => void;
  onRunSession: (category: TrainingCategory) => void;
  onUpdatePlayerPlan: (playerId: string, plan: TrainingCategory) => void;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CATEGORIES: TrainingCategory[] = [
  'Attacking',
  'Defending',
  'Passing',
  'Physical',
  'Tactical',
  'Shooting',
  'Goalkeeping',
  'Recovery',
  'Rest',
];
const QUICK_DRILLS: { cat: TrainingCategory; note: string }[] = [
  { cat: 'Attacking', note: 'Finishing · Positioning' },
  { cat: 'Passing', note: 'Vision · Ball Control' },
  { cat: 'Defending', note: 'Tackling · Marking' },
  { cat: 'Tactical', note: 'Shape · Sharpness' },
  { cat: 'Physical', note: 'Pace · Stamina' },
  { cat: 'Recovery', note: 'Restore Fitness' },
];

export function TrainingView({
  career,
  onUpdateSchedule,
  onRunSession,
  onUpdatePlayerPlan,
}: TrainingViewProps) {
  const club = career.clubs[career.userClubId];
  const dayIdx = (new Date(`${career.currentDate}T00:00:00Z`).getUTCDay() + 6) % 7;
  const todayCategory = career.trainingSchedule[dayIdx] ?? 'Tactical';

  const headCoach = career.staff.find((s) => s.role === 'Head Coach');
  const fitCoach = career.staff.find((s) => s.role === 'Fitness Coach');

  const squad = useMemo(
    () =>
      club.lineupIds
        .map((id) => career.players[id])
        .filter(Boolean)
        .sort((a, b) => b.overall - a.overall),
    [club.lineupIds, career.players]
  );

  const avgFitness = squad.length ? Math.round(squad.reduce((s, p) => s + p.fitness, 0) / squad.length) : 0;
  const avgSharpness = squad.length ? Math.round(squad.reduce((s, p) => s + p.sharpness, 0) / squad.length) : 0;

  return (
    <div className="space-y-2.5 max-w-[1400px] mx-auto">
      {/* Training Ground Banner */}
      <section className="relative overflow-hidden rounded-[2px] border border-white/12 bg-[#0C1017] min-h-[104px] flex items-end">
        <EditorialImage
          src={ASSETS.trainingGround}
          alt="First-team training pitch at morning mist"
          className="absolute inset-0 w-full h-full object-center opacity-55"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(95deg, rgba(7,9,13,0.97) 0%, rgba(7,9,13,0.78) 54%, rgba(7,9,13,0.4) 100%)',
          }}
        />
        <div className="relative z-10 w-full px-4 py-3 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] text-[#14D392] tracking-[0.2em] uppercase font-bold">
              {DAYS[dayIdx]} Focus · {club.name} Performance Centre
            </div>
            <h1 className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase text-white tracking-wide mt-1 leading-none">
              {todayCategory} Session
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              Avg Fitness <span className="font-mono-num text-white font-semibold">{avgFitness}%</span>
              <span aria-hidden="true" className="mx-2 text-white/25">·</span>
              Avg Sharpness <span className="font-mono-num text-white font-semibold">{avgSharpness}%</span>
              <span aria-hidden="true" className="mx-2 text-white/25">·</span>
              Head Coach <span className="text-slate-100">{headCoach ? `${headCoach.name} (${headCoach.rating})` : 'Interim'}</span>
            </p>
          </div>

          <button
            type="button"
            disabled={career.trainingCompletedToday}
            onClick={() => onRunSession(todayCategory)}
            className="fd-btn-primary fd-cut-r flex items-center justify-center gap-2 px-5 py-2.5 text-xs uppercase tracking-wider whitespace-nowrap shrink-0"
          >
            {career.trainingCompletedToday ? (
              <>
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                <span>Session Completed Today</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                <span>Run Today&apos;s Session</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Weekly Schedule Editor */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        <div className="px-5 py-3 bg-[#121722] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[#14D392]" strokeWidth={1.75} />
            <span>Weekly Schedule</span>
          </h2>
          <div className="text-xs text-slate-400">
            Fitness Coach {fitCoach ? `${fitCoach.name} · ${fitCoach.rating} OVR` : 'Vacant'}
          </div>
        </div>

        <div className="p-3 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {DAYS.map((day, i) => {
              const isToday = i === dayIdx;
              const value = career.trainingSchedule[i] ?? 'Tactical';
              return (
                <div
                  key={day}
                  className={`p-2 rounded-[2px] border flex flex-col gap-1.5 ${
                    isToday ? 'bg-[#10B981]/12 border-[#10B981]/60' : 'bg-[#121722] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-bold uppercase tracking-wider ${isToday ? 'text-[#14D392]' : 'text-slate-300'}`}>
                      {day}
                    </span>
                    {isToday && <span className="text-[10px] uppercase tracking-wider text-[#14D392]">Today</span>}
                  </div>
                  <select
                    aria-label={`${day} training session`}
                    value={value}
                    onChange={(e) => {
                      const next = [...career.trainingSchedule];
                      next[i] = e.target.value as TrainingCategory;
                      onUpdateSchedule(next);
                    }}
                    className="fd-input px-2 py-1.5 text-xs w-full"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold mb-2.5">
              Quick Session Override (runs immediately for today)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {QUICK_DRILLS.map((d) => (
                <button
                  key={d.cat}
                  type="button"
                  disabled={career.trainingCompletedToday}
                  onClick={() => onRunSession(d.cat)}
                  className="fd-btn-secondary text-left px-3 py-2.5 hover:border-[#10B981]/60"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-white">{d.cat}</div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{d.note}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Individual Development Plans */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        <div className="px-5 py-3 bg-[#121722] border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
            Individual Development Plans
          </h2>
          <span className="text-xs font-mono-num text-slate-400">{squad.length} first-team players</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-1.5 px-3 font-semibold">Player</th>
                <th className="py-2.5 px-3 font-semibold">Pos</th>
                <th className="py-2.5 px-3 font-semibold text-right">Age</th>
                <th className="py-2.5 px-3 font-semibold text-right">OVR</th>
                <th className="py-2.5 px-3 font-semibold text-right">POT</th>
                <th className="py-2.5 px-3 font-semibold">Next OVR XP</th>
                <th className="py-2.5 px-3 font-semibold text-right">Fitness</th>
                <th className="py-2.5 px-3 font-semibold text-right">Sharpness</th>
                <th className="py-1.5 px-3 font-semibold">Focus Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {squad.map((p) => {
                const peaked = p.overall >= p.potential;
                return (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-1.5 px-3 whitespace-nowrap">
                      <span className="flex items-center gap-2">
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
                        <span className="font-semibold text-white">
                          {p.name}
                          {p.injuryDays > 0 && (
                            <span className="ml-2 text-[10px] font-bold text-red-400">INJ · {p.injuryDays}d</span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300 font-mono-num">{p.position}</td>
                    <td className="py-2 px-3 text-right text-slate-300 font-mono-num">{p.age}</td>
                    <td className="py-2 px-3 text-right">
                      <RatingBadge value={p.overall} size="xs" />
                    </td>
                    <td className="py-2 px-3 text-right text-[#E5C158] font-mono-num font-semibold">{p.potential}</td>
                    <td className="py-2 px-3 min-w-[130px]">
                      {peaked ? (
                        <span className="text-[11px] uppercase tracking-wider text-slate-500">Peak Reached</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-[#1B2230] overflow-hidden">
                            <div
                              className="h-full bg-[#10B981]"
                              style={{ width: `${Math.max(0, Math.min(100, p.developmentXp))}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono-num w-8 text-right">
                            {p.developmentXp}%
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num">
                      <span className={p.fitness < 72 ? 'text-amber-400' : 'text-slate-200'}>{p.fitness}%</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-slate-300">{p.sharpness}%</td>
                    <td className="py-2 px-4">
                      <select
                        aria-label={`Development plan for ${p.name}`}
                        value={p.developmentPlan}
                        onChange={(e) => onUpdatePlayerPlan(p.id, e.target.value as TrainingCategory)}
                        className="fd-input px-2.5 py-1 text-xs"
                      >
                        {CATEGORIES.filter((c) => c !== 'Rest' && c !== 'Recovery').map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
