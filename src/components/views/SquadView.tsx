import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { formatMoney } from '../../engine/storage';
import type { CareerState, Player, PlayerAttributes, Position, SquadTier, TrainingCategory } from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { CountryFlag } from '../CountryFlag';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge, ratingTextClass } from '../RatingBadge';

interface SquadViewProps {
  career: CareerState;
  onUpdatePlayer: (playerId: string, patch: Partial<Player>) => void;
  onSetCaptain: (playerId: string) => void;
  onPromoteYouth: (youthId: string) => void;
}

const ATTR_GROUPS: { title: string; keys: [keyof PlayerAttributes, string][] }[] = [
  {
    title: 'Attack',
    keys: [
      ['finishing', 'Finishing'],
      ['shotPower', 'Shot Power'],
      ['longShots', 'Long Shots'],
      ['positioning', 'Positioning'],
      ['volleys', 'Volleys'],
      ['penalties', 'Penalties'],
    ],
  },
  {
    title: 'Passing',
    keys: [
      ['shortPassing', 'Short Passing'],
      ['longPassing', 'Long Passing'],
      ['vision', 'Vision'],
      ['crossing', 'Crossing'],
      ['curve', 'Curve'],
    ],
  },
  {
    title: 'Defending',
    keys: [
      ['tackling', 'Tackling'],
      ['marking', 'Marking'],
      ['interceptions', 'Interceptions'],
      ['defensiveAwareness', 'Def. Awareness'],
      ['heading', 'Heading'],
    ],
  },
  {
    title: 'Physical',
    keys: [
      ['pace', 'Pace'],
      ['acceleration', 'Acceleration'],
      ['strength', 'Strength'],
      ['stamina', 'Stamina'],
      ['jumping', 'Jumping'],
      ['agility', 'Agility'],
    ],
  },
  {
    title: 'Technical',
    keys: [
      ['ballControl', 'Ball Control'],
      ['dribbling', 'Dribbling'],
      ['firstTouch', 'First Touch'],
      ['balance', 'Balance'],
    ],
  },
  {
    title: 'Goalkeeping',
    keys: [
      ['reflexes', 'Reflexes'],
      ['diving', 'Diving'],
      ['handling', 'Handling'],
      ['gkPositioning', 'Positioning'],
      ['kicking', 'Kicking'],
      ['aerialAbility', 'Aerial Ability'],
    ],
  },
];

const PLANS: TrainingCategory[] = ['Attacking', 'Defending', 'Passing', 'Physical', 'Tactical', 'Shooting', 'Goalkeeping'];
const POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST'];

function computeFaceStats(p: Player): { label: string; value: number }[] {
  const a = p.attributes;
  if (p.position === 'GK') {
    return [
      { label: 'DIV', value: a.diving },
      { label: 'HAN', value: a.handling },
      { label: 'KIC', value: a.kicking },
      { label: 'REF', value: a.reflexes },
      { label: 'SPE', value: Math.round((a.pace + a.acceleration) / 2) },
      { label: 'POS', value: a.gkPositioning },
    ];
  }
  return [
    { label: 'PAC', value: Math.round(a.pace * 0.55 + a.acceleration * 0.45) },
    { label: 'SHO', value: Math.round(a.finishing * 0.4 + a.shotPower * 0.25 + a.longShots * 0.2 + a.positioning * 0.15) },
    { label: 'PAS', value: Math.round(a.shortPassing * 0.35 + a.vision * 0.25 + a.longPassing * 0.2 + a.crossing * 0.2) },
    { label: 'DRI', value: Math.round(a.dribbling * 0.4 + a.ballControl * 0.3 + a.agility * 0.15 + a.firstTouch * 0.15) },
    { label: 'DEF', value: Math.round(a.tackling * 0.3 + a.marking * 0.25 + a.interceptions * 0.2 + a.defensiveAwareness * 0.15 + a.heading * 0.1) },
    { label: 'PHY', value: Math.round(a.stamina * 0.35 + a.strength * 0.35 + a.jumping * 0.15 + a.balance * 0.15) },
  ];
}

export function SquadView({ career, onUpdatePlayer, onSetCaptain, onPromoteYouth }: SquadViewProps) {
  const [tier, setTier] = useState<SquadTier | 'all'>('starter');
  const [sortKey, setSortKey] = useState<'order' | 'overall' | 'potential' | 'age' | 'fitness' | 'value'>('order');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const club = career.clubs[career.userClubId];
  const ordered = useMemo(
    () =>
      club.lineupIds
        .map((id, idx) => ({ player: career.players[id], idx }))
        .filter((item): item is { player: Player; idx: number } => !!item.player),
    [club.lineupIds, career.players]
  );

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  const avgOvr = ordered.length ? Math.round(ordered.reduce((s, x) => s + x.player.overall, 0) / ordered.length) : 0;
  const avgAge = ordered.length ? (ordered.reduce((s, x) => s + x.player.age, 0) / ordered.length).toFixed(1) : '0.0';

  const filtered = useMemo(() => {
    let list = ordered;
    if (tier === 'starter') list = ordered.filter((x) => x.idx < 11);
    else if (tier === 'bench') list = ordered.filter((x) => x.idx >= 11 && x.idx < 18);
    else if (tier === 'reserve') list = ordered.filter((x) => x.idx >= 18);
    if (sortKey === 'overall') list = [...list].sort((a, b) => b.player.overall - a.player.overall);
    else if (sortKey === 'potential') list = [...list].sort((a, b) => b.player.potential - a.player.potential);
    else if (sortKey === 'age') list = [...list].sort((a, b) => a.player.age - b.player.age);
    else if (sortKey === 'fitness') list = [...list].sort((a, b) => b.player.fitness - a.player.fitness);
    else if (sortKey === 'value') list = [...list].sort((a, b) => b.player.marketValue - a.player.marketValue);
    return list;
  }, [ordered, tier, sortKey]);

  const selected = selectedId ? career.players[selectedId] : null;
  const faceStats = selected ? computeFaceStats(selected) : [];

  return (
    <div className="fd-squad-view max-w-[1400px] mx-auto space-y-2">
      {/* Club Squad Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10">
        <div className="flex items-center gap-3">
          <ClubCrest
            primary={club.primaryColor}
            secondary={club.secondaryColor}
            accent={club.accentColor}
            pattern={club.crestPattern}
            shortName={club.shortName}
            size={32}
          />
          <div>
            <h1 className="font-display italic text-xl font-extrabold uppercase tracking-wide text-white leading-none">
              {club.name} Roster
            </h1>
            <div className="text-xs text-slate-400 font-mono-num mt-1">
              {ordered.length} Players · Avg OVR {avgOvr} · Avg Age {avgAge}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-num">
          <span className="text-slate-400">ATT <strong className="text-white">{club.attackRating}</strong></span>
          <span className="text-slate-400">MID <strong className="text-white">{club.midfieldRating}</strong></span>
          <span className="text-slate-400">DEF <strong className="text-white">{club.defenseRating}</strong></span>
        </div>
      </div>

      {/* Tabs & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-[#0C1017] border border-white/10 rounded-[2px] p-1 overflow-x-auto">
          {[
            { id: 'all', label: `All (${ordered.length})` },
            { id: 'starter', label: 'Starting XI' },
            { id: 'bench', label: 'Substitutes' },
            { id: 'reserve', label: 'Reserves' },
            { id: 'youth', label: `Youth (${career.youthAcademy.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTier(t.id as SquadTier | 'all')}
              className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-[2px] whitespace-nowrap transition-colors ${
                tier === t.id ? 'bg-[#10B981] text-[#04130C]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tier !== 'youth' && (
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span className="uppercase tracking-wider text-[10px]">Sort</span>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
              className="fd-input px-2.5 py-1.5 text-xs"
            >
              <option value="order">Squad Role</option>
              <option value="overall">Overall</option>
              <option value="potential">Potential</option>
              <option value="age">Age</option>
              <option value="fitness">Fitness</option>
              <option value="value">Market Value</option>
            </select>
          </label>
        )}
      </div>

      {tier === 'youth' ? (
        <div className="fd-squad-roster bg-[#0C1017] border border-white/10 rounded-[2px] overflow-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[#121722] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4 font-semibold">Prospect</th>
                <th className="py-2.5 px-3 font-semibold">Pos</th>
                <th className="py-2.5 px-3 font-semibold text-right">Age</th>
                <th className="py-2.5 px-3 font-semibold text-right">OVR</th>
                <th className="py-2.5 px-3 font-semibold text-right">POT Range</th>
                <th className="py-2.5 px-3 font-semibold">Nation</th>
                <th className="py-2.5 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {career.youthAcademy.map((y) => (
                <tr key={y.id} className="hover:bg-white/[0.02]">
                  <td className="py-2 px-4">
                    <span className="flex items-center gap-2.5">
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
                      <span className="font-semibold text-white">{y.name}</span>
                    </span>
                  </td>
                  <td className="py-2 px-3 text-xs font-mono-num text-slate-200">{y.position}</td>
                  <td className="py-2 px-3 text-right font-mono-num text-slate-300">{y.age}</td>
                  <td className="py-2 px-3 text-right">
                    <RatingBadge value={y.overall} size="xs" />
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-[#14D392] font-semibold">
                    {y.potentialMin}–{y.potentialMax}
                  </td>
                  <td className="py-2 px-3 text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <CountryFlag country={y.nationality} size={15} />
                      <span>{y.nationality}</span>
                    </span>
                  </td>
                  <td className="py-2 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onPromoteYouth(y.id)}
                      className="fd-btn-secondary px-3 py-1 text-xs uppercase tracking-wider hover:border-[#10B981]"
                    >
                      Promote
                    </button>
                  </td>
                </tr>
              ))}
              {career.youthAcademy.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No prospects in the academy. Dispatch a scout with Youth Academy focus.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="fd-squad-roster bg-[#0C1017] border border-white/10 rounded-[2px] overflow-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#121722] border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-3 font-semibold w-10 text-center">#</th>
                <th className="py-2.5 px-3 font-semibold">Player</th>
                <th className="py-2.5 px-2.5 font-semibold">Role</th>
                <th className="py-2.5 px-2.5 font-semibold">Pos</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">Age</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">OVR</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">POT</th>
                <th className="py-2.5 px-2.5 font-semibold">Fitness</th>
                <th className="py-2.5 px-2.5 font-semibold">Morale</th>
                <th className="py-2.5 px-2.5 font-semibold text-right">Form</th>
                <th className="py-2.5 px-3 font-semibold text-right">Wage</th>
                <th className="py-2.5 px-3 font-semibold text-right">Value</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Term</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map(({ player: p, idx }) => {
                const isCap = club.roles.captainId === p.id;
                const tierLabel = idx < 11 ? 'XI' : idx < 18 ? 'SUB' : 'RES';
                const fitColor = p.fitness < 60 ? 'bg-red-500' : p.fitness < 76 ? 'bg-amber-400' : 'bg-[#10B981]';
                const morColor = p.morale < 50 ? 'bg-amber-400' : 'bg-sky-400';
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-1 px-2 font-mono-num text-center text-slate-400">{p.jerseyNumber}</td>
                    <td className="py-1 px-2">
                      <div className="flex items-center gap-2.5 min-w-0">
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
                          size={28}
                        />
                        <div className="min-w-0">
                          <button type="button" className="text-left font-semibold text-white hover:text-[#14D392] whitespace-nowrap">
                            {p.name}
                            {isCap && <span className="ml-1.5 text-[10px] font-bold text-[#E5C158]">C</span>}
                            {p.injuryDays > 0 && (
                              <span className="ml-1.5 text-[10px] font-bold text-red-400">INJ {p.injuryDays}d</span>
                            )}
                          </button>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <CountryFlag country={p.nationality} size={14} />
                            <span className="truncate">{p.role}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={`py-1 px-2 text-[11px] font-mono-num font-semibold ${idx < 11 ? 'text-[#14D392]' : 'text-slate-500'}`}>
                      {tierLabel}
                    </td>
                    <td className="py-1 px-2 text-xs font-mono-num font-bold text-slate-200">{p.position}</td>
                    <td className="py-1 px-2 text-right font-mono-num text-slate-300">{p.age}</td>
                    <td className="py-1 px-2 text-right">
                      <RatingBadge value={p.overall} size="sm" />
                    </td>
                    <td className="py-1 px-2 text-right font-mono-num text-slate-300">{p.potential}</td>
                    <td className="py-1 px-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-11 h-1.5 bg-[#1B2230] overflow-hidden">
                          <div className={`h-full ${fitColor}`} style={{ width: `${p.fitness}%` }} />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-300 w-7 text-right">{p.fitness}</span>
                      </div>
                    </td>
                    <td className="py-1 px-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-11 h-1.5 bg-[#1B2230] overflow-hidden">
                          <div className={`h-full ${morColor}`} style={{ width: `${p.morale}%` }} />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-400 w-7 text-right">{p.morale}</span>
                      </div>
                    </td>
                    <td className="py-1 px-2 text-right font-mono-num text-slate-200">{p.form.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-slate-300">{formatMoney(p.wage)}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-white">{formatMoney(p.marketValue)}</td>
                    <td className="py-1 px-2.5 text-right font-mono-num text-slate-400">{p.contractYears}y</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* FC-Style Player Profile Dossier Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-label={selected.name}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="w-full max-w-xl h-full bg-[#0C1017] border-l border-white/15 overflow-y-auto flex flex-col">
            {/* Studio Header */}
            <div
              className="relative px-6 pt-5 pb-6 border-b border-white/10"
              style={{
                background: `radial-gradient(ellipse 85% 90% at 18% 40%, ${club.primaryColor}3D 0%, rgba(12,16,23,0.98) 70%)`,
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close player inspector"
                className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>

              <div className="flex items-end gap-4 pr-8">
                <PlayerPortrait
                  id={selected.id}
                  name={selected.name}
                  skinTone={selected.skinTone}
                  hairColor={selected.hairColor}
                  jerseyPrimary={club.primaryColor}
                  jerseySecondary={club.secondaryColor}
                  jerseyAccent={club.accentColor}
                  pattern={club.crestPattern}
                  isGK={selected.position === 'GK'}
                  size={104}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <ClubCrest primary={club.primaryColor} secondary={club.secondaryColor} shortName={club.shortName} size={20} />
                    <CountryFlag country={selected.nationality} size={16} />
                    <span className="font-mono-num">#{selected.jerseyNumber}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono-num font-bold text-[#14D392]">{selected.position}</span>
                  </div>
                  <h2 className="font-display italic text-4xl font-extrabold uppercase tracking-wide text-white leading-none mt-1.5 truncate">
                    {selected.name}
                  </h2>
                  <div className="text-xs text-slate-300 mt-1.5">
                    {selected.role} · Age {selected.age} · {selected.heightCm} cm · WF {selected.attributes.weakFoot}/5
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{selected.personality}</div>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <RatingBadge value={selected.overall} size="lg" />
                  <span className="text-[11px] font-mono-num text-slate-400 mt-1">POT {selected.potential}</span>
                </div>
              </div>

              {/* 6 Headline Face Stats */}
              <div className="grid grid-cols-6 mt-5 pt-4 border-t border-white/10 divide-x divide-white/10 text-center">
                {faceStats.map((fs) => (
                  <div key={fs.label} className="px-1">
                    <div className={`font-display italic text-2xl font-extrabold leading-none tabular-nums ${ratingTextClass(fs.value)}`}>
                      {fs.value}
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                      {fs.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Contract & Season Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-white/10 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Market Value</div>
                  <div className="font-mono-num text-sm font-bold text-white mt-0.5">{formatMoney(selected.marketValue)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Weekly Wage</div>
                  <div className="font-mono-num text-sm font-bold text-white mt-0.5">{formatMoney(selected.wage)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Season Stats</div>
                  <div className="font-mono-num text-sm text-slate-200 mt-0.5">
                    {selected.stats.appearances}A · {selected.stats.goals}G · {selected.stats.assists}AS
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 flex justify-between">
                    <span>Growth XP</span>
                    <span className="font-mono-num text-[#14D392]">{selected.developmentXp}%</span>
                  </div>
                  <div className="h-1.5 bg-[#1B2230] mt-2 overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${selected.developmentXp}%` }} />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSetCaptain(selected.id)}
                  className="fd-btn-secondary px-3 py-1.5 text-xs uppercase tracking-wider"
                >
                  {club.roles.captainId === selected.id ? 'Club Captain' : 'Make Captain'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlayer(selected.id, {
                      contractYears: Math.min(5, selected.contractYears + 2),
                      wage: Math.round(selected.wage * 1.12),
                      morale: Math.min(100, selected.morale + 10),
                    })
                  }
                  className="fd-btn-secondary px-3 py-1.5 text-xs uppercase tracking-wider"
                >
                  Renew (+2y, +12%)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePlayer(selected.id, { transferListed: !selected.transferListed })}
                  className={`px-3 py-1.5 border rounded-[2px] text-xs font-semibold uppercase tracking-wider transition-colors ${
                    selected.transferListed
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                      : 'fd-btn-secondary'
                  }`}
                >
                  {selected.transferListed ? 'Transfer Listed' : 'List for Transfer'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePlayer(selected.id, { registered: !selected.registered })}
                  className="fd-btn-secondary px-3 py-1.5 text-xs uppercase tracking-wider"
                >
                  {selected.registered ? 'Registered' : 'Unregistered'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Development Plan</span>
                  <select
                    value={selected.developmentPlan}
                    onChange={(e) => onUpdatePlayer(selected.id, { developmentPlan: e.target.value as TrainingCategory })}
                    className="fd-input px-2.5 py-2 text-xs"
                  >
                    {PLANS.map((pl) => (
                      <option key={pl} value={pl}>
                        {pl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Position Conversion</span>
                  <select
                    value={selected.position}
                    onChange={(e) => onUpdatePlayer(selected.id, { position: e.target.value as Position })}
                    className="fd-input px-2.5 py-2 text-xs"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* 6 Detailed Attribute Categories */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 pt-4 border-t border-white/10">
                {ATTR_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white border-b border-white/[0.08] pb-1">
                      {group.title}
                    </h3>
                    {group.keys.map(([k, label]) => {
                      const val = selected.attributes[k];
                      return (
                        <div key={k} className="flex items-center justify-between text-xs gap-2">
                          <span className="text-slate-400">{label}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-[#1B2230] overflow-hidden">
                              <div
                                className={
                                  val >= 85
                                    ? 'h-full bg-[#D4AF37]'
                                    : val >= 76
                                      ? 'h-full bg-[#10B981]'
                                      : val >= 65
                                        ? 'h-full bg-slate-300'
                                        : 'h-full bg-slate-600'
                                }
                                style={{ width: `${val}%` }}
                              />
                            </div>
                            <span className={`font-mono-num w-6 text-right font-bold ${ratingTextClass(val)}`}>
                              {val}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
