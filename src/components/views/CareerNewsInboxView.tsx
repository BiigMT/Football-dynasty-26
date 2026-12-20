import { useState } from 'react';
import { Award, Briefcase, Check, Mail, Newspaper, Trophy } from 'lucide-react';
import { ASSETS } from '../../data/assets';
import { formatDateShort, formatMoney } from '../../engine/storage';
import type { CareerState, NewsItem } from '../../types/game';
import { CountryFlag } from '../CountryFlag';
import { EditorialImage } from '../EditorialImage';
import { ManagerAvatar } from '../ManagerAvatar';
import { RatingBadge } from '../RatingBadge';

interface CareerNewsInboxViewProps {
  career: CareerState;
  mode: 'manager' | 'news' | 'inbox';
  onMarkMessageRead: (id: string) => void;
  onResolveInboxChoice: (messageId: string, choiceId: string) => void;
  onAcceptJobOffer: (offerId: string) => void;
  onBrowseJobs: () => void;
}

const NEWS_CATS: ('All' | NewsItem['category'])[] = [
  'All',
  'Result',
  'Transfer',
  'Board',
  'Competition',
  'Injury',
];

export function CareerNewsInboxView({
  career,
  mode,
  onMarkMessageRead,
  onResolveInboxChoice,
  onAcceptJobOffer,
  onBrowseJobs,
}: CareerNewsInboxViewProps) {
  const [newsCat, setNewsCat] = useState<'All' | NewsItem['category']>('All');
  const [selectedMsgId, setSelectedMsgId] = useState<string>(career.inbox[0]?.id ?? '');

  if (mode === 'manager') {
    const m = career.manager;
    const club = career.clubs[career.userClubId];
    const nat = career.userNationalTeamId ? career.clubs[career.userNationalTeamId] : null;
    const winPct = m.matchesManaged > 0 ? Math.round((m.wins / m.matchesManaged) * 100) : 0;

    return (
      <div className="space-y-2.5 max-w-[1400px] mx-auto">
        {m.sacked && (
          <div className="p-4 rounded-[2px] bg-red-950/60 border border-red-500/45 text-sm text-red-100">
            Your contract with {club.name} was terminated due to low board approval. Accept one of the open job offers below to continue your managerial career.
          </div>
        )}

        {/* Manager Profile Header */}
        <section className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
          <div
            className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            style={{
              background: `linear-gradient(110deg, ${club.primaryColor}2A 0%, rgba(12,16,23,0.96) 55%)`,
            }}
          >
            <div className="flex items-center gap-5">
              <ManagerAvatar appearance={m.appearance} size={96} />
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <CountryFlag country={m.nationality} size={16} />
                  <span>{m.nationality}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>Age {m.age}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-[#14D392] uppercase tracking-wider font-semibold text-[11px]">{m.philosophy}</span>
                </div>
                <h1 className="font-display italic text-3xl sm:text-5xl font-extrabold uppercase text-white tracking-wide leading-none mt-1">
                  {m.name}
                </h1>
                <div className="text-xs sm:text-sm text-slate-300 mt-1.5">
                  Manager of <span className="text-white font-semibold">{club.name}</span>
                  {nat && <span className="text-[#14D392]"> · {nat.name} (National Team)</span>}
                  <span aria-hidden="true" className="mx-2 text-white/25">·</span>
                  Salary <span className="font-mono-num">{formatMoney(m.salary)}/wk</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/10 text-center">
              <div className="px-5">
                <div className="font-display italic text-4xl font-extrabold text-[#E5C158] tabular-nums leading-none">
                  {m.reputation}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">Reputation</div>
              </div>
              <div className="px-5">
                <div className="font-display italic text-4xl font-extrabold text-[#14D392] tabular-nums leading-none">
                  {m.approval}%
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">Approval</div>
              </div>
              <div className="px-5">
                <div className="font-display italic text-4xl font-extrabold text-white tabular-nums leading-none">
                  {winPct}%
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">Win Rate</div>
              </div>
            </div>
          </div>

          {/* Hairline-Divided 6-Stat Career Record Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border-t border-white/10 divide-y sm:divide-y-0 divide-x divide-white/10 bg-[#0A0E14]">
            {[
              { label: 'Played', value: m.matchesManaged },
              { label: 'Wins', value: m.wins },
              { label: 'Draws', value: m.draws },
              { label: 'Losses', value: m.losses },
              { label: 'Goals For', value: m.goalsFor },
              { label: 'Goals Against', value: m.goalsAgainst },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{stat.label}</div>
                <div className="font-display italic text-3xl font-extrabold text-white tabular-nums leading-none mt-1">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Trophy Cabinet & Job Offers */}
        <section className="grid grid-cols-1 lg:grid-cols-2 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
          <div className="relative overflow-hidden p-5 space-y-4">
            <EditorialImage
              src={ASSETS.trophySpotlight}
              alt="Trophy cabinet"
              className="absolute inset-0 w-full h-full opacity-18 pointer-events-none"
            />
            <div className="relative z-10 space-y-4">
              <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2 pb-2 border-b border-white/10">
                <Trophy className="w-4 h-4 text-[#E5C158]" strokeWidth={1.75} />
                <span>Trophy Cabinet &amp; Honours</span>
              </h2>
              {m.trophies.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">
                  No silverware lifted yet. Win domestic leagues, cups, or the World Nations Cup to fill your cabinet.
                </p>
              ) : (
                <div className="space-y-2">
                  {m.trophies.map((t, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 rounded-[2px] bg-[#121722]/90 border border-[#D4AF37]/35 text-xs"
                    >
                      <span className="font-semibold text-white">{t.competitionName}</span>
                      <span className="text-slate-300 font-mono-num">
                        {t.clubName} · {t.season}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {m.awards.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider font-bold text-[#E5C158] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Individual Awards</span>
                  </div>
                  {m.awards.map((a, i) => (
                    <div key={i} className="text-xs text-slate-200">
                      {a}
                    </div>
                  ))}
                </div>
              )}

              {m.clubHistory.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-300">Previous Clubs</div>
                  {m.clubHistory.map((h, i) => (
                    <div key={i} className="flex justify-between text-xs text-slate-400">
                      <span className="text-slate-200">{h.clubName}</span>
                      <span className="font-mono-num">
                        {h.seasons} · {h.record}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/10">
              <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#14D392]" strokeWidth={1.75} />
                <span>Job Offers &amp; Open Roles</span>
              </h2>
              <button
                type="button"
                onClick={onBrowseJobs}
                className="fd-btn-secondary px-3 py-1.5 text-xs uppercase tracking-wider"
              >
                Browse Open Jobs
              </button>
            </div>
            {career.jobOffers.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No active approaches on your desk. Build reputation or select Browse Open Jobs to sound out interested clubs and national federations.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {career.jobOffers.map((offer) => (
                  <div key={offer.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <span className="truncate">{offer.clubName}</span>
                        <RatingBadge value={offer.reputation} size="xs" />
                        {offer.isNationalTeam && (
                          <span className="text-[10px] uppercase tracking-wider font-bold text-[#14D392]">National Team</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {offer.leagueName} · {offer.expectation}
                      </div>
                      <div className="text-xs text-slate-300 font-mono-num mt-1">
                        {offer.isNationalTeam ? 'Dual role alongside club' : `Budget ${formatMoney(offer.transferBudget)}`} · {formatMoney(offer.weeklySalary)}/wk
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcceptJobOffer(offer.id)}
                      className="fd-btn-primary px-3.5 py-2 text-xs uppercase tracking-wider whitespace-nowrap shrink-0"
                    >
                      Accept Offer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (mode === 'news') {
    const items = career.news.filter((n) => newsCat === 'All' || n.category === newsCat);
    const featured = items.find((n) => n.featured) ?? items[0];
    const rest = items.filter((n) => n.id !== featured?.id);

    return (
      <div className="space-y-2.5 max-w-[1400px] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-[#14D392]" strokeWidth={1.75} />
            <span>Football Wire</span>
          </h1>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0C1017] border border-white/10 rounded-[2px]">
            {NEWS_CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewsCat(cat)}
                className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider rounded-[2px] transition-colors ${
                  newsCat === cat ? 'bg-[#10B981] text-[#04130C]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {featured ? (
          <article className="relative overflow-hidden bg-[#0C1017] border border-white/12 rounded-[2px] min-h-[200px] flex items-end">
            <EditorialImage
              src={ASSETS.stadiumDusk}
              alt={featured.headline}
              className="absolute inset-0 w-full h-full object-center opacity-40"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(95deg, rgba(7,9,13,0.97) 0%, rgba(7,9,13,0.82) 55%, rgba(7,9,13,0.45) 100%)',
              }}
            />
            <div className="relative z-10 p-6 sm:p-8 space-y-2.5 max-w-3xl">
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#14D392] font-bold">
                {featured.category} · {formatDateShort(featured.date)}
              </div>
              <h2 className="font-display italic text-3xl sm:text-5xl font-extrabold uppercase text-white leading-none">
                {featured.headline}
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">{featured.summary}</p>
            </div>
          </article>
        ) : (
          <div className="bg-[#0C1017] border border-white/10 rounded-[2px] p-8 text-center text-sm text-slate-500">
            No stories filed in this category yet.
          </div>
        )}

        {rest.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y md:divide-y-0 md:divide-x divide-white/10">
            {rest.map((item) => (
              <article key={item.id} className="p-5 space-y-1.5 border-b border-white/[0.06]">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  {item.category} · {formatDateShort(item.date)}
                </div>
                <h3 className="font-display italic text-xl font-bold text-white leading-snug">{item.headline}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.summary}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Inbox Mode
  const activeMsg = career.inbox.find((m) => m.id === selectedMsgId) ?? career.inbox[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 max-w-[1400px] mx-auto min-h-[540px] bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10 overflow-hidden">
      <section className="lg:col-span-5 flex flex-col">
        <div className="px-4 py-3 border-b border-white/10 bg-[#121722] flex items-center justify-between">
          <h1 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#14D392]" strokeWidth={1.75} />
            <span>Inbox</span>
          </h1>
          <span className="text-xs font-mono-num text-[#14D392]">
            {career.inbox.filter((m) => !m.read).length} unread
          </span>
        </div>
        <div className="divide-y divide-white/[0.05] overflow-y-auto max-h-[600px]">
          {career.inbox.map((msg) => {
            const selected = msg.id === activeMsg?.id;
            return (
              <button
                key={msg.id}
                type="button"
                onClick={() => {
                  setSelectedMsgId(msg.id);
                  if (!msg.read) onMarkMessageRead(msg.id);
                }}
                className={`w-full text-left px-4 py-3.5 transition-colors border-r-2 ${
                  selected
                    ? 'bg-[#10B981]/12 border-[#10B981]'
                    : 'hover:bg-white/[0.03] border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className={!msg.read ? 'text-[#14D392] font-semibold' : ''}>
                    {msg.sender} · {msg.senderRole}
                  </span>
                  <span className="font-mono-num shrink-0">{formatDateShort(msg.date)}</span>
                </div>
                <div className={`text-sm mt-0.5 truncate ${!msg.read ? 'font-semibold text-white' : 'text-slate-300'}`}>
                  {msg.subject}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="lg:col-span-7 p-6 flex flex-col justify-between bg-[#0A0E14]">
        {activeMsg ? (
          <div className="space-y-3">
            <div className="pb-4 border-b border-white/10">
              <div className="text-xs text-slate-400">
                From <span className="text-slate-200 font-semibold">{activeMsg.sender}</span> ({activeMsg.senderRole}) · {formatDateShort(activeMsg.date)}
                {activeMsg.urgent && (
                  <span className="ml-2 text-amber-400 font-bold uppercase tracking-wider text-[10px]">
                    Action Required
                  </span>
                )}
              </div>
              <h2 className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase text-white tracking-wide mt-1">
                {activeMsg.subject}
              </h2>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{activeMsg.body}</p>

            {activeMsg.choices && activeMsg.choices.length > 0 && (
              <div className="pt-4 border-t border-white/10">
                {activeMsg.resolved ? (
                  <div className="flex items-center gap-2 text-xs text-[#14D392] font-semibold">
                    <Check className="w-4 h-4" strokeWidth={2} />
                    <span>{activeMsg.resolutionText ?? 'Resolved'}</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {activeMsg.choices.map((ch, idx) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onResolveInboxChoice(activeMsg.id, ch.id)}
                        className={`px-4 py-2 text-xs uppercase tracking-wider ${
                          idx === 0 ? 'fd-btn-primary fd-cut-r' : 'fd-btn-secondary'
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            Select a message to read.
          </div>
        )}
      </section>
    </div>
  );
}
