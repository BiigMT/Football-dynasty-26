import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, FastForward, Play } from 'lucide-react';
import { getNextUserFixture, isTransferWindowOpen } from '../../engine/careerSim';
import { formatDateShort } from '../../engine/storage';
import type { CareerState } from '../../types/game';
import { ClubCrest } from '../ClubCrest';

interface CalendarViewProps {
  career: CareerState;
  onAdvanceDays: (days: number) => void;
  onAdvanceToNextFixture: () => void;
  onSimulateToDate: (isoDate: string) => void;
  onPlayMatchday: () => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toIso(y: number, mZero: number, d: number): string {
  return `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function CalendarView({
  career,
  onAdvanceDays,
  onAdvanceToNextFixture,
  onSimulateToDate,
  onPlayMatchday,
}: CalendarViewProps) {
  const [curY, curM] = career.currentDate.split('-').map(Number);
  const [viewYear, setViewYear] = useState(curY);
  const [viewMonth, setViewMonth] = useState((curM || 1) - 1);

  const nextFixture = getNextUserFixture(career);
  const windowOpen = isTransferWindowOpen(career);
  const isMatchToday = nextFixture?.date === career.currentDate;

  const userFixtureByDate = useMemo(() => {
    const map = new Map<string, (typeof career.fixtures)[number]>();
    for (const fx of career.fixtures) {
      const involves =
        fx.homeClubId === career.userClubId ||
        fx.awayClubId === career.userClubId ||
        (career.userNationalTeamId &&
          (fx.homeClubId === career.userNationalTeamId || fx.awayClubId === career.userNationalTeamId));
      if (involves) map.set(fx.date, fx);
    }
    return map;
  }, [career.fixtures, career.userClubId, career.userNationalTeamId]);

  const monthLabel = new Date(Date.UTC(viewYear, viewMonth, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const cells = useMemo(() => {
    const firstDow = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const list: ({ iso: string; day: number; dow: number } | null)[] = [];
    for (let i = 0; i < firstDow; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ iso: toIso(viewYear, viewMonth, d), day: d, dow: (firstDow + d - 1) % 7 });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  };

  return (
    <div className="space-y-2.5 max-w-[1400px] mx-auto">
      {/* Control Strip */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400 font-semibold flex items-center gap-2">
            <CalendarIcon className="w-3.5 h-3.5 text-[#14D392]" strokeWidth={1.75} />
            <span>{career.seasonLabel} Schedule</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className={windowOpen ? 'text-[#14D392]' : 'text-slate-400'}>
              Window {windowOpen ? 'Open' : 'Closed'}
            </span>
          </div>
          <h1 className="font-display italic text-3xl font-extrabold uppercase text-white tracking-wide mt-1 leading-none">
            {formatDateShort(career.currentDate)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAdvanceDays(1)}
            className="fd-btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-wider whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Advance 1 Day</span>
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(7)}
            className="fd-btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase tracking-wider whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Advance 1 Week</span>
          </button>
          {nextFixture && (
            <button
              type="button"
              onClick={isMatchToday ? onPlayMatchday : onAdvanceToNextFixture}
              className="fd-btn-primary fd-cut-r flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-wider whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
              <span>{isMatchToday ? 'Play Matchday' : 'Advance to Next Fixture'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Month Grid */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between bg-[#121722]">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className="p-1.5 rounded-[2px] hover:bg-white/10 text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <h2 className="font-display italic text-2xl font-extrabold uppercase text-white tracking-wider">
            {monthLabel}
          </h2>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className="p-1.5 rounded-[2px] hover:bg-white/10 text-slate-300"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-7 border-b border-white/10 bg-[#0F141E] text-[10px] uppercase tracking-[0.18em] text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-2 px-2 text-center font-semibold">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-white/[0.06]">
          {cells.map((cell, i) => {
            if (!cell) return <div key={`e_${i}`} className="min-h-[58px] sm:min-h-[64px] bg-[#090C11]" />;
            const isToday = cell.iso === career.currentDate;
            const isFuture = cell.iso > career.currentDate;
            const fx = userFixtureByDate.get(cell.iso);
            const training = career.trainingSchedule[cell.dow];
            const opp = fx
              ? career.clubs[
                  fx.homeClubId === career.userClubId || fx.homeClubId === career.userNationalTeamId
                    ? fx.awayClubId
                    : fx.homeClubId
                ]
              : null;
            const isHome = fx
              ? fx.homeClubId === career.userClubId || fx.homeClubId === career.userNationalTeamId
              : false;

            return (
              <button
                key={cell.iso}
                type="button"
                disabled={!isFuture}
                onClick={() => isFuture && onSimulateToDate(cell.iso)}
                title={isFuture ? `Simulate to ${formatDateShort(cell.iso)}` : undefined}
                className={`min-h-[84px] sm:min-h-[96px] p-1.5 text-left flex flex-col justify-between transition-colors ${
                  isToday
                    ? 'bg-[#10B981]/14 ring-1 ring-inset ring-[#10B981]'
                    : isFuture
                      ? 'bg-[#0C1017] hover:bg-[#141B28]'
                      : 'bg-[#090C12] text-slate-500 cursor-default'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      isToday ? 'text-[#14D392]' : isFuture ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {isToday && (
                    <span className="text-[9px] uppercase tracking-wider font-bold text-[#14D392] hidden sm:inline">
                      Today
                    </span>
                  )}
                </div>

                {fx && opp ? (
                  <div className="mt-1 p-1.5 rounded-[2px] bg-[#121926] border border-[#10B981]/45 w-full flex items-center gap-1.5 min-w-0">
                    <ClubCrest primary={opp.primaryColor} secondary={opp.secondaryColor} shortName={opp.shortName} size={20} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[9px] uppercase tracking-wider text-[#14D392] font-semibold truncate">
                        {isHome ? 'H' : 'A'} · {fx.competitionName.split(' ')[0]}
                      </div>
                      <div className="text-[11px] font-bold text-white font-mono-num truncate">
                        {fx.played && fx.result ? `${fx.result.homeGoals}-${fx.result.awayGoals} ` : 'vs '}
                        {opp.shortName}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-500 truncate hidden sm:block">{training}</div>
                )}
              </button>
            );
          })}
        </div>
        <div className="px-4 py-2.5 bg-[#121722] border-t border-white/10 text-[11px] text-slate-400">
          Select any future date to simulate forward automatically. Simulation pauses on matchdays and season rollover.
        </div>
      </section>
    </div>
  );
}
