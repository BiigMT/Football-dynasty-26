import { useState } from 'react';
import { Building2, UserMinus, UserPlus, Wallet } from 'lucide-react';
import { ASSETS } from '../../data/assets';
import { getClubTotalWeeklyWages } from '../../engine/careerSim';
import { formatDateShort, formatMoney } from '../../engine/storage';
import type { CareerState, StaffRole } from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { CountryFlag } from '../CountryFlag';
import { EditorialImage } from '../EditorialImage';
import { RatingBadge } from '../RatingBadge';

interface ClubFinancesViewProps {
  career: CareerState;
  mode: 'club' | 'finances';
  onHireStaff: (staffId: string) => void;
  onFireStaff: (staffId: string) => void;
  onRequestBudget: () => void;
  onUpdateBudgetSplit: (ratio: number) => void;
}

const ALL_ROLES: StaffRole[] = [
  'Assistant Manager',
  'Head Coach',
  'Fitness Coach',
  'Goalkeeping Coach',
  'Youth Coach',
  'Chief Scout',
  'Scout',
  'Physiotherapist',
];

export function ClubFinancesView({
  career,
  mode,
  onHireStaff,
  onFireStaff,
  onRequestBudget,
  onUpdateBudgetSplit,
}: ClubFinancesViewProps) {
  const [roleFilter, setRoleFilter] = useState<StaffRole | 'ALL'>('ALL');
  const [budgetRequested, setBudgetRequested] = useState(false);
  const club = career.clubs[career.userClubId];
  const weeklyWages = getClubTotalWeeklyWages(career, club.id);
  const wageHeadroom = club.wageBudget - weeklyWages;

  const totalIncome = career.ledger.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const totalExpenses = career.ledger.filter((e) => e.amount < 0).reduce((s, e) => s + Math.abs(e.amount), 0);
  const cashSum = totalIncome + totalExpenses;
  const incomePct = cashSum > 0 ? Math.round((totalIncome / cashSum) * 100) : 50;

  if (mode === 'club') {
    const filteredPool = career.availableStaff.filter((s) => roleFilter === 'ALL' || s.role === roleFilter);
    return (
      <div className="space-y-2.5 max-w-[1400px] mx-auto">
        {/* Boardroom Banner */}
        <section className="relative overflow-hidden rounded-[2px] border border-white/12 bg-[#0C1017] min-h-[164px] flex items-end">
          <EditorialImage
            src={ASSETS.clubBoardroom}
            alt="Club executive boardroom"
            className="absolute inset-0 w-full h-full object-center opacity-50"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(95deg, rgba(7,9,13,0.97) 0%, ${club.primaryColor}24 35%, rgba(7,9,13,0.78) 68%, rgba(7,9,13,0.45) 100%)`,
            }}
          />
          <div className="relative z-10 w-full px-6 py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <ClubCrest
                primary={club.primaryColor}
                secondary={club.secondaryColor}
                accent={club.accentColor}
                pattern={club.crestPattern}
                shortName={club.shortName}
                size={56}
              />
              <div>
                <h1 className="font-display italic text-3xl sm:text-4xl font-extrabold uppercase text-white tracking-wide leading-none">
                  {club.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
                  {club.stadiumName} ({club.stadiumCapacity.toLocaleString()})
                  <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                  Reputation <span className="font-mono-num text-[#E5C158] font-semibold">{club.reputation}/100</span>
                  <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                  Approval <span className="font-mono-num text-[#14D392] font-semibold">{career.manager.approval}%</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={budgetRequested || career.manager.approval < 70}
              onClick={() => {
                setBudgetRequested(true);
                onRequestBudget();
              }}
              className="fd-btn-primary fd-cut-r px-5 py-2.5 text-xs uppercase tracking-wider whitespace-nowrap"
            >
              {budgetRequested
                ? 'Budget Request Reviewed'
                : career.manager.approval < 70
                  ? 'Need 70% Approval'
                  : 'Request Extra Budget'}
            </button>
          </div>
        </section>

        {/* Board Objectives */}
        <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
          <div className="px-5 py-3 bg-[#121722] border-b border-white/10">
            <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#14D392]" strokeWidth={1.75} />
              <span>Board Expectations</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10">
            {career.objectives.map((obj) => (
              <div key={obj.id} className="p-4 sm:p-5 space-y-2.5 border-b border-white/[0.06] last:border-b-0">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                  <span>{obj.category} · {obj.priority}</span>
                  <span
                    className={
                      obj.status === 'Completed'
                        ? 'text-[#14D392] font-bold'
                        : obj.status === 'At Risk' || obj.status === 'Failed'
                          ? 'text-amber-400 font-bold'
                          : 'text-slate-200 font-semibold'
                    }
                  >
                    {obj.status}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">{obj.title}</div>
                <div className="h-1.5 bg-[#1B2230] overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-300 ${
                      obj.status === 'At Risk' || obj.status === 'Failed' ? 'bg-amber-500' : 'bg-[#10B981]'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, obj.progress))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Backroom Staff */}
        <section className="grid grid-cols-1 lg:grid-cols-2 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
          <div className="overflow-hidden">
            <div className="px-5 py-3 border-b border-white/10 bg-[#121722] flex items-center justify-between">
              <h2 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                Current Backroom Staff
              </h2>
              <span className="text-xs font-mono-num text-slate-400">{career.staff.length} employed</span>
            </div>
            <div className="divide-y divide-white/[0.05]">
              {career.staff.map((st) => (
                <div key={st.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CountryFlag country={st.nationality} size={15} />
                      <span className="text-sm font-semibold text-white truncate">{st.name}</span>
                    </div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">
                      {st.role} · {st.specialty} · <span className="font-mono-num">{formatMoney(st.weeklyWage)}/wk</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <RatingBadge value={st.rating} size="sm" />
                    <button
                      type="button"
                      onClick={() => onFireStaff(st.id)}
                      className="fd-btn-secondary flex items-center gap-1 px-2.5 py-1.5 hover:bg-red-950/70 hover:text-red-300 hover:border-red-500/40 text-xs uppercase tracking-wider"
                    >
                      <UserMinus className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Release</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden">
            <div className="px-5 py-2.5 border-b border-white/10 bg-[#121722] flex items-center justify-between gap-3">
              <h2 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                Staff Market
              </h2>
              <select
                aria-label="Filter staff role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as StaffRole | 'ALL')}
                className="fd-input px-2.5 py-1 text-xs"
              >
                <option value="ALL">All Roles</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="divide-y divide-white/[0.05] max-h-[420px] overflow-y-auto">
              {filteredPool.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">No candidates available for this role.</div>
              ) : (
                filteredPool.map((st) => (
                  <div key={st.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CountryFlag country={st.nationality} size={15} />
                        <span className="text-sm font-semibold text-white truncate">{st.name}</span>
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {st.role} · {st.specialty} · <span className="font-mono-num">{formatMoney(st.weeklyWage)}/wk</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <RatingBadge value={st.rating} size="sm" />
                      <button
                        type="button"
                        onClick={() => onHireStaff(st.id)}
                        className="fd-btn-primary flex items-center gap-1 px-2.5 py-1.5 text-xs uppercase tracking-wider"
                      >
                        <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Hire</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Finances Mode
  return (
    <div className="space-y-2.5 max-w-[1400px] mx-auto">
      {/* Hairline-Divided KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 divide-x divide-white/10">
        <div className="px-5 py-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Transfer Budget</div>
          <div className="font-display italic text-4xl font-extrabold text-[#14D392] tabular-nums leading-none mt-1.5">
            {formatMoney(club.transferBudget)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5">Available for signings</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Weekly Wage Budget</div>
          <div className="font-display italic text-4xl font-extrabold text-white tabular-nums leading-none mt-1.5">
            {formatMoney(club.wageBudget)}
          </div>
          <div className={`text-[11px] mt-1.5 font-mono-num ${wageHeadroom >= 0 ? 'text-[#14D392]' : 'text-red-400'}`}>
            {wageHeadroom >= 0 ? `${formatMoney(wageHeadroom)} headroom` : `${formatMoney(Math.abs(wageHeadroom))} over`}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Overall Balance</div>
          <div className={`font-display italic text-4xl font-extrabold tabular-nums leading-none mt-1.5 ${club.balance >= 0 ? 'text-white' : 'text-red-400'}`}>
            {formatMoney(club.balance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5 font-mono-num">
            Debt: {formatMoney(club.debt)}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold">Weekly Payroll</div>
          <div className="font-display italic text-4xl font-extrabold text-slate-100 tabular-nums leading-none mt-1.5">
            {formatMoney(weeklyWages)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5">Players + backroom staff</div>
        </div>
      </section>

      {/* Budget Split Slider & Season Cashflow */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
        <div className="lg:col-span-7 p-5 space-y-4">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2 pb-2 border-b border-white/10">
            <Wallet className="w-4 h-4 text-[#14D392]" strokeWidth={1.75} />
            <span>Budget Allocation</span>
          </h2>
          <p className="text-xs text-slate-400">
            Rebalance club allocation between lump-sum transfer funds and weekly wage capacity (52-week equivalent).
          </p>
          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[#14D392] uppercase tracking-wider">
                Transfer Share · <span className="font-mono-num">{Math.round(career.budgetSplitRatio * 100)}%</span>
              </span>
              <span className="text-slate-200 uppercase tracking-wider">
                Wage Share · <span className="font-mono-num">{Math.round((1 - career.budgetSplitRatio) * 100)}%</span>
              </span>
            </div>
            <input
              type="range"
              aria-label="Transfer to wage budget allocation"
              min={0.2}
              max={0.8}
              step={0.05}
              value={career.budgetSplitRatio}
              onChange={(e) => onUpdateBudgetSplit(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="lg:col-span-5 p-5 space-y-3 text-sm">
          <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white pb-2 border-b border-white/10">
            Season Cashflow
          </h2>
          {/* Horizontal revenue vs expense comparison bar */}
          <div className="space-y-1.5 pb-2">
            <div className="flex justify-between text-[11px] font-mono-num">
              <span className="text-[#14D392] font-semibold">In +{formatMoney(totalIncome)}</span>
              <span className="text-red-400 font-semibold">Out -{formatMoney(totalExpenses)}</span>
            </div>
            <div className="h-2 bg-[#1B2230] flex gap-px overflow-hidden">
              <div className="h-full bg-[#10B981]" style={{ width: `${incomePct}%` }} />
              <div className="h-full flex-1 bg-red-500/80" />
            </div>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/[0.06] text-xs">
            <span className="text-slate-400">Annual Sponsorship</span>
            <span className="font-mono-num text-slate-200 font-semibold">{formatMoney(club.sponsorRevenue)}</span>
          </div>
          <div className="flex justify-between pt-0.5 text-xs">
            <span className="text-slate-400">Weekly Stadium Upkeep</span>
            <span className="font-mono-num text-slate-200 font-semibold">{formatMoney(club.stadiumUpkeep)}</span>
          </div>
        </div>
      </section>

      {/* Ledger */}
      <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
        <div className="px-5 py-3 border-b border-white/10 bg-[#121722] flex items-center justify-between">
          <h2 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
            Financial Ledger
          </h2>
          <span className="text-xs font-mono-num text-slate-400">{career.ledger.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Category</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {career.ledger.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                    No transactions recorded yet this season.
                  </td>
                </tr>
              ) : (
                career.ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-mono-num text-slate-400 whitespace-nowrap">
                      {formatDateShort(entry.date)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{entry.category}</td>
                    <td className="py-2.5 px-3 text-slate-200">{entry.description}</td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                        entry.amount >= 0 ? 'text-[#14D392]' : 'text-red-400'
                      }`}
                    >
                      {entry.amount >= 0 ? `+${formatMoney(entry.amount)}` : formatMoney(entry.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
