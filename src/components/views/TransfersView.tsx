import { useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { POSITION_GROUP } from '../../data/formations';
import { evaluateTransferOffer, isTransferWindowOpen } from '../../engine/careerSim';
import { formatDateShort, formatMoney } from '../../engine/storage';
import type { CareerState, Player, PositionGroup, TransferOffer, TransferType } from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { CountryFlag } from '../CountryFlag';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface TransfersViewProps {
  career: CareerState;
  onCompleteDeal: (offer: TransferOffer) => void;
  onToggleShortlist: (playerId: string) => void;
  onAcceptIncoming: (offerId: string) => void;
  onRejectIncoming: (offerId: string) => void;
}

export function TransfersView({
  career,
  onCompleteDeal,
  onToggleShortlist,
  onAcceptIncoming,
  onRejectIncoming,
}: TransfersViewProps) {
  const [tab, setTab] = useState<'search' | 'shortlist' | 'offers' | 'history'>('search');
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<PositionGroup | 'ALL'>('ALL');
  const [maxAge, setMaxAge] = useState(36);
  const [minOvr, setMinOvr] = useState(65);
  const [freeOnly, setFreeOnly] = useState(false);

  const [negotiating, setNegotiating] = useState<Player | null>(null);
  const [dealType, setDealType] = useState<TransferType>('Permanent');
  const [fee, setFee] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [sellOn, setSellOn] = useState(0);
  const [exchangeId, setExchangeId] = useState('');
  const [wageOffer, setWageOffer] = useState(0);
  const [years, setYears] = useState(4);
  const [signingBonus, setSigningBonus] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; accepted?: boolean } | null>(null);

  const club = career.clubs[career.userClubId];
  const windowOpen = isTransferWindowOpen(career);
  const mySquad = club.lineupIds.map((id) => career.players[id]).filter(Boolean);

  const openNegotiation = (p: Player) => {
    setNegotiating(p);
    setDealType(p.clubId ? 'Permanent' : 'Free Transfer');
    setFee(p.clubId ? p.marketValue : 0);
    setBonus(p.clubId ? Math.round(p.marketValue * 0.08) : 0);
    setSellOn(0);
    setExchangeId('');
    setWageOffer(Math.round(p.wage * 1.1));
    setYears(4);
    setSigningBonus(Math.round(p.wage * 4));
    setFeedback(null);
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(career.players)
      .filter((p) => {
        if (p.clubId === club.id) return false;
        if (p.clubId && career.clubs[p.clubId]?.category === 'national') return false;
        if (freeOnly && p.clubId !== null) return false;
        if (posFilter !== 'ALL' && POSITION_GROUP[p.position] !== posFilter) return false;
        if (p.age > maxAge || p.overall < minOvr) return false;
        if (q) {
          const clubName = p.clubId ? career.clubs[p.clubId]?.name.toLowerCase() ?? '' : 'free agent';
          if (!p.name.toLowerCase().includes(q) && !clubName.includes(q) && !p.nationality.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 60);
  }, [career.players, career.clubs, club.id, query, posFilter, maxAge, minOvr, freeOnly]);

  const shortlistPlayers = career.shortlistIds.map((id) => career.players[id]).filter(Boolean);
  const incoming = career.transferOffers.filter((o) => o.isIncoming && o.status === 'club_review');

  const submitOffer = () => {
    if (!negotiating) return;
    if (fee + signingBonus > club.transferBudget) {
      setFeedback({ text: `Insufficient transfer budget (${formatMoney(club.transferBudget)} available).` });
      return;
    }
    const res = evaluateTransferOffer(career, {
      playerId: negotiating.id,
      type: dealType,
      fee,
      bonus,
      sellOnPct: sellOn,
      exchangePlayerId: exchangeId || undefined,
      wageOffer,
      contractYears: years,
      signingBonus,
    });
    setFeedback({ text: res.message, accepted: res.accepted });
    if (res.counterFee !== undefined) setFee(res.counterFee);
    if (res.counterWage !== undefined) setWageOffer(res.counterWage);
    if (res.accepted) {
      onCompleteDeal({
        id: `off_${Date.now()}`,
        playerId: negotiating.id,
        fromClubId: club.id,
        toClubId: negotiating.clubId,
        type: dealType,
        fee,
        bonus,
        sellOnPct: sellOn,
        exchangePlayerId: exchangeId || undefined,
        wageOffer,
        contractYears: years,
        signingBonus,
        status: 'accepted',
        note: res.message,
        createdDate: career.currentDate,
      });
      setTimeout(() => setNegotiating(null), 500);
    }
  };

  const sellerClub = negotiating?.clubId ? career.clubs[negotiating.clubId] : null;

  return (
    <div className="fd-transfers-view max-w-[1400px] mx-auto space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#0C1017] border border-white/10 rounded-[2px] p-1 overflow-x-auto">
          {[
            { id: 'search', label: 'Player Search' },
            { id: 'shortlist', label: `Shortlist (${shortlistPlayers.length})` },
            { id: 'offers', label: `Incoming Offers (${incoming.length})` },
            { id: 'history', label: 'Completed Deals' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-[2px] whitespace-nowrap transition-colors ${
                tab === t.id ? 'bg-[#10B981] text-[#04130C]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-300 flex items-center gap-2">
          <span className="uppercase tracking-wider text-[10px] text-slate-400">Window</span>
          <span className={windowOpen ? 'text-[#14D392] font-semibold' : 'text-amber-400 font-semibold'}>
            {windowOpen ? 'Open' : 'Closed (Free agents only)'}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="uppercase tracking-wider text-[10px] text-slate-400">Budget</span>
          <span className="font-mono-num text-[#14D392] font-bold">{formatMoney(club.transferBudget)}</span>
        </div>
      </div>

      {tab === 'search' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 bg-[#0C1017] border border-white/10 rounded-[2px] p-3 text-xs">
            <label className="lg:col-span-2 flex items-center gap-2 fd-input px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
              <input
                type="text"
                placeholder="Search player, club, or nationality..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="bg-transparent text-white w-full focus:outline-none text-sm"
              />
            </label>
            <select
              aria-label="Filter position"
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value as PositionGroup | 'ALL')}
              className="fd-input px-2.5 py-2 text-xs"
            >
              <option value="ALL">All Positions</option>
              <option value="GK">Goalkeepers</option>
              <option value="DEF">Defenders</option>
              <option value="MID">Midfielders</option>
              <option value="FWD">Forwards</option>
            </select>
            <label className="flex flex-col justify-center gap-0.5 px-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 flex justify-between">
                <span>Min OVR</span>
                <strong className="font-mono-num text-white">{minOvr}</strong>
              </span>
              <input type="range" min={56} max={90} value={minOvr} onChange={(e) => setMinOvr(Number(e.target.value))} />
            </label>
            <label className="flex flex-col justify-center gap-0.5 px-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 flex justify-between">
                <span>Max Age</span>
                <strong className="font-mono-num text-white">{maxAge}</strong>
              </span>
              <input type="range" min={18} max={38} value={maxAge} onChange={(e) => setMaxAge(Number(e.target.value))} />
            </label>
            <label className="flex items-center gap-2 text-slate-300 px-2">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
                className="accent-[#10B981] w-4 h-4"
              />
              <span>Free Agents Only</span>
            </label>
          </div>

          <div className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="bg-[#121722] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-1.5 px-3 font-semibold">Player</th>
                  <th className="py-1.5 px-2.5 font-semibold">Club</th>
                  <th className="py-2.5 px-2.5 font-semibold">Pos</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">Age</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">OVR</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">POT</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Value</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Wage</th>
                  <th className="py-1.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {results.map((p) => {
                  const canBuy = windowOpen || p.clubId === null;
                  const saved = career.shortlistIds.includes(p.id);
                  const pc = p.clubId ? career.clubs[p.clubId] : null;
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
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
                            size={34}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{p.name}</div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <CountryFlag country={p.nationality} size={14} />
                              <span>{p.contractYears ? `${p.contractYears}y left` : 'Unattached'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-xs text-slate-300 whitespace-nowrap">
                        {pc ? (
                          <span className="flex items-center gap-2">
                            <ClubCrest primary={pc.primaryColor} secondary={pc.secondaryColor} shortName={pc.shortName} size={18} />
                            <span>{pc.name}</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">Free Agent</span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-mono-num font-bold text-slate-200">{p.position}</td>
                      <td className="py-2 px-2.5 text-right font-mono-num text-slate-300">{p.age}</td>
                      <td className="py-2 px-2.5 text-right">
                        <RatingBadge value={p.overall} size="xs" />
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono-num text-[#14D392] font-semibold">{p.potential}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono-num text-white">
                        {p.clubId ? formatMoney(p.marketValue) : 'Free'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono-num text-slate-400">{formatMoney(p.wage)}</td>
                      <td className="py-1.5 px-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => onToggleShortlist(p.id)}
                          className="text-xs uppercase tracking-wider font-semibold text-slate-400 hover:text-white"
                        >
                          {saved ? 'Saved' : 'Shortlist'}
                        </button>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => openNegotiation(p)}
                          className="fd-btn-primary px-3 py-1 text-[11px] uppercase tracking-wider"
                        >
                          Negotiate
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {results.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-xs text-slate-500">
                      No players match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'shortlist' && (
        <div className="bg-[#0C1017] border border-white/10 rounded-[2px] divide-y divide-white/[0.06]">
          {shortlistPlayers.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Your shortlist is empty. Add players from Player Search.
            </p>
          ) : (
            shortlistPlayers.map((p) => {
              const pc = p.clubId ? career.clubs[p.clubId] : null;
              return (
                <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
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
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <span className="truncate">{p.name}</span>
                        <RatingBadge value={p.overall} size="xs" />
                        <span className="text-xs font-mono-num text-[#14D392]">/{p.potential}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <CountryFlag country={p.nationality} size={14} />
                        <span>{p.position}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pc ? pc.name : 'Free Agent'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{formatMoney(p.marketValue)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleShortlist(p.id)}
                      className="fd-btn-secondary px-2.5 py-1 text-xs uppercase tracking-wider"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => openNegotiation(p)}
                      className="fd-btn-primary px-3 py-1 text-xs uppercase tracking-wider"
                    >
                      Negotiate
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'offers' && (
        <div className="bg-[#0C1017] border border-white/10 rounded-[2px] divide-y divide-white/[0.06]">
          {incoming.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No active incoming bids for your players.</p>
          ) : (
            incoming.map((o) => {
              const p = career.players[o.playerId];
              const buyer = career.clubs[o.fromClubId];
              return (
                <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {buyer && (
                      <ClubCrest primary={buyer.primaryColor} secondary={buyer.secondaryColor} shortName={buyer.shortName} size={36} />
                    )}
                    {p && (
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
                        size={38}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-white">
                        {buyer?.name} bid <span className="text-[#14D392] font-mono-num">{formatMoney(o.fee)}</span> for {p?.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p?.position} · {p?.overall} OVR · {o.type} · +{o.sellOnPct}% sell-on
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onRejectIncoming(o.id)}
                      className="fd-btn-secondary px-3 py-1.5 text-xs uppercase tracking-wider"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => onAcceptIncoming(o.id)}
                      className="fd-btn-primary px-3 py-1.5 text-xs uppercase tracking-wider"
                    >
                      Accept
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-[#0C1017] border border-white/10 rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#121722] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-1.5 px-3 font-semibold">Date</th>
                <th className="py-1.5 px-2.5 font-semibold">Player</th>
                <th className="py-1.5 px-2.5 font-semibold">From</th>
                <th className="py-1.5 px-2.5 font-semibold">To</th>
                <th className="py-1.5 px-2.5 font-semibold">Type</th>
                <th className="py-1.5 px-3 font-semibold text-right">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {career.completedTransfers.slice(0, 30).map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 px-4 font-mono-num text-slate-400">{formatDateShort(t.date)}</td>
                  <td className="py-2.5 px-3 text-white font-semibold">
                    {t.playerName} <span className="text-slate-400 font-normal">({t.position}, {t.overall})</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{t.fromClubName}</td>
                  <td className="py-2.5 px-3 text-[#14D392] font-medium">{t.toClubName}</td>
                  <td className="py-2.5 px-3 text-slate-400">{t.type}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-white">
                    {t.fee > 0 ? formatMoney(t.fee) : 'Free'}
                  </td>
                </tr>
              ))}
              {career.completedTransfers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No completed transfers yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Transfer Negotiation Room Modal */}
      {negotiating && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Negotiate ${negotiating.name}`}
        >
          <div className="w-full max-w-xl bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden shadow-2xl">
            {/* Negotiation Room Banner */}
            <div
              className="relative px-6 py-5 border-b border-white/10"
              style={{
                background: `linear-gradient(95deg, ${(sellerClub?.primaryColor ?? '#334155')}30 0%, rgba(12,16,23,0.96) 50%, ${club.primaryColor}30 100%)`,
              }}
            >
              <button
                type="button"
                onClick={() => setNegotiating(null)}
                aria-label="Close"
                className="absolute top-4 right-4 p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
              <div className="flex items-center gap-4 pr-8">
                <PlayerPortrait
                  id={negotiating.id}
                  name={negotiating.name}
                  skinTone={negotiating.skinTone}
                  hairColor={negotiating.hairColor}
                  jerseyPrimary={sellerClub?.primaryColor}
                  jerseySecondary={sellerClub?.secondaryColor}
                  jerseyAccent={sellerClub?.accentColor}
                  pattern={sellerClub?.crestPattern}
                  isGK={negotiating.position === 'GK'}
                  size={72}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-bold">
                    Transfer Negotiation Room
                  </div>
                  <h2 className="font-display italic text-3xl font-extrabold uppercase tracking-wide text-white leading-tight truncate">
                    {negotiating.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-1">
                    <CountryFlag country={negotiating.nationality} size={15} />
                    <span className="font-mono-num font-bold text-[#14D392]">{negotiating.position}</span>
                    <span>Age {negotiating.age}</span>
                    <RatingBadge value={negotiating.overall} size="xs" />
                    <span className="font-mono-num text-slate-400">POT {negotiating.potential}</span>
                    <span className="font-mono-num text-white">{formatMoney(negotiating.marketValue)}</span>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  {sellerClub ? (
                    <ClubCrest primary={sellerClub.primaryColor} secondary={sellerClub.secondaryColor} shortName={sellerClub.shortName} size={32} />
                  ) : (
                    <span className="text-[10px] font-mono-num uppercase text-slate-400 border border-white/15 px-1.5 py-1">FA</span>
                  )}
                  <ArrowRight className="w-4 h-4 text-[#14D392]" strokeWidth={2} />
                  <ClubCrest primary={club.primaryColor} secondary={club.secondaryColor} shortName={club.shortName} size={32} />
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1 col-span-2">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Deal Structure</span>
                  <select
                    value={dealType}
                    onChange={(e) => setDealType(e.target.value as TransferType)}
                    className="fd-input px-3 py-2 text-sm"
                  >
                    {negotiating.clubId ? (
                      <>
                        <option value="Permanent">Permanent Transfer</option>
                        <option value="Loan">Loan (1 Season)</option>
                        <option value="Loan with Option">Loan with Option to Buy</option>
                        <option value="Loan with Obligation">Loan with Obligation</option>
                        {negotiating.contractYears <= 1 && <option value="Pre-Contract">Pre-Contract Agreement</option>}
                      </>
                    ) : (
                      <option value="Free Transfer">Free Transfer</option>
                    )}
                  </select>
                </label>

                {negotiating.clubId && dealType !== 'Pre-Contract' && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Transfer Fee (€)</span>
                      <input
                        type="number"
                        step={250000}
                        min={0}
                        value={fee}
                        onChange={(e) => setFee(Math.max(0, Number(e.target.value)))}
                        className="fd-input px-3 py-2 text-sm font-mono-num"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Performance Bonus (€)</span>
                      <input
                        type="number"
                        step={100000}
                        min={0}
                        value={bonus}
                        onChange={(e) => setBonus(Math.max(0, Number(e.target.value)))}
                        className="fd-input px-3 py-2 text-sm font-mono-num"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex justify-between">
                        <span>Sell-On Clause</span>
                        <span className="font-mono-num text-[#14D392]">{sellOn}%</span>
                      </span>
                      <input type="range" min={0} max={25} value={sellOn} onChange={(e) => setSellOn(Number(e.target.value))} />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Player Exchange</span>
                      <select
                        value={exchangeId}
                        onChange={(e) => setExchangeId(e.target.value)}
                        className="fd-input px-2.5 py-2 text-xs"
                      >
                        <option value="">None</option>
                        {mySquad.map((mp) => (
                          <option key={mp.id} value={mp.id}>
                            {mp.lastName} ({mp.position}, {mp.overall}) · {formatMoney(mp.marketValue)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Weekly Wage Offer (€)</span>
                  <input
                    type="number"
                    step={1000}
                    min={1000}
                    value={wageOffer}
                    onChange={(e) => setWageOffer(Math.max(1000, Number(e.target.value)))}
                    className="fd-input px-3 py-2 text-sm font-mono-num"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Contract Length</span>
                  <select
                    value={years}
                    onChange={(e) => setYears(Number(e.target.value))}
                    className="fd-input px-3 py-2 text-sm"
                  >
                    {[1, 2, 3, 4, 5].map((y) => (
                      <option key={y} value={y}>
                        {y} {y === 1 ? 'Year' : 'Years'}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 col-span-2">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Signing Bonus (€)</span>
                  <input
                    type="number"
                    step={50000}
                    min={0}
                    value={signingBonus}
                    onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value)))}
                    className="fd-input px-3 py-2 text-sm font-mono-num"
                  />
                </label>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-[2px] text-xs border ${
                    feedback.accepted
                      ? 'bg-[#10B981]/15 border-[#10B981]/50 text-emerald-200'
                      : 'bg-amber-500/15 border-amber-500/45 text-amber-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <span className="text-xs text-slate-400">
                  Budget: <strong className="font-mono-num text-[#14D392]">{formatMoney(club.transferBudget)}</strong>
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNegotiating(null)}
                    className="fd-btn-secondary px-4 py-2 text-xs uppercase tracking-wider"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={submitOffer}
                    className="fd-btn-primary fd-cut-r px-5 py-2 text-xs uppercase tracking-wider"
                  >
                    Submit Offer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
