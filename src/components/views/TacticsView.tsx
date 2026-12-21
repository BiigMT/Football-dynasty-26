import { useId, useState } from 'react';
import { Wand2 } from 'lucide-react';
import { FORMATION_IDS, FORMATIONS, positionCompatibility, TACTICAL_PRESETS } from '../../data/formations';
import type {
  BuildUpStyle,
  CareerState,
  DefensiveApproach,
  FormationId,
  Mentality,
  PlayerInstruction,
  SetPieceRoles,
  TacticalPresetId,
  TeamTactics,
} from '../../types/game';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface TacticsViewProps {
  career: CareerState;
  mode: 'tactics' | 'team';
  onSaveTactics: (tactics: TeamTactics, lineupIds: string[], roles?: SetPieceRoles) => void;
  onAutoPick: (formation: FormationId) => void;
}

const MENTALITIES: Mentality[] = ['Ultra Defensive', 'Defensive', 'Balanced', 'Attacking', 'Ultra Attacking'];
const BUILD_UPS: BuildUpStyle[] = ['Short Passing', 'Balanced', 'Direct', 'Long Ball'];
const DEF_APPROACHES: DefensiveApproach[] = ['Low Block', 'Mid Block', 'High Press', 'Press After Loss'];
const INSTRUCTIONS: PlayerInstruction[] = [
  'Balanced',
  'Stay back',
  'Join attack',
  'Get forward',
  'Cut inside',
  'Stay wide',
  'Press aggressively',
  'Mark opponent',
  'Make forward runs',
  'Hold position',
];

export function TacticsView({ career, mode, onSaveTactics, onAutoPick }: TacticsViewProps) {
  const club = career.clubs[career.userClubId];
  const vignetteId = useId();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [activePlayerId, setActivePlayerId] = useState<string | null>(club.lineupIds[9] ?? null);

  const tactics = club.tactics;
  const slots = FORMATIONS[tactics.formation];
  const lineupIds = club.lineupIds;

  const swapLineup = (a: number, b: number) => {
    if (a === b || a < 0 || b < 0 || a >= lineupIds.length || b >= lineupIds.length) return;
    const copy = [...lineupIds];
    const tmp = copy[a];
    copy[a] = copy[b];
    copy[b] = tmp;
    onSaveTactics(tactics, copy);
    setSelectedIndex(null);
  };

  const handleSlotClick = (idx: number) => {
    if (selectedIndex === null) {
      setSelectedIndex(idx);
      setActivePlayerId(lineupIds[idx]);
    } else if (selectedIndex === idx) {
      setSelectedIndex(null);
    } else {
      swapLineup(selectedIndex, idx);
    }
  };

  const applyPreset = (presetId: TacticalPresetId) => {
    const p = TACTICAL_PRESETS[presetId];
    onSaveTactics(
      {
        ...tactics,
        mentality: p.mentality,
        defensiveLine: p.defensiveLine,
        width: p.width,
        attackingWidth: p.attackingWidth,
        pressing: p.pressing,
        tempo: p.tempo,
        buildUp: p.buildUp,
        defensiveApproach: p.defensiveApproach,
      },
      lineupIds
    );
  };

  const updateField = <K extends keyof TeamTactics>(key: K, val: TeamTactics[K]) => {
    onSaveTactics({ ...tactics, [key]: val }, lineupIds);
  };

  const activePlayer = activePlayerId ? career.players[activePlayerId] : null;
  const squadPlayers = lineupIds.map((id) => career.players[id]).filter(Boolean);

  return (
    <div className="fd-tactics-view max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 bg-[#0C1017] border border-white/10 rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
      {/* Interactive Broadcast Pitch */}
      <section className="lg:col-span-7 p-3 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3.5">
            <label className="text-xs text-slate-400 flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold">Formation</span>
              <select
                value={tactics.formation}
                onChange={(e) => updateField('formation', e.target.value as FormationId)}
                className="fd-input px-3 py-1.5 text-sm font-mono-num font-bold"
              >
                {FORMATION_IDS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-3 text-xs font-mono-num text-slate-400">
              <span>ATT <strong className="text-white">{club.attackRating}</strong></span>
              <span>MID <strong className="text-white">{club.midfieldRating}</strong></span>
              <span>DEF <strong className="text-white">{club.defenseRating}</strong></span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAutoPick(tactics.formation)}
            className="fd-btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs uppercase tracking-wider whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#14D392]" strokeWidth={1.75} />
            <span>Auto-Pick Best XI</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400">
          Drag any player onto another slot or tap two players to swap. Changes apply directly in the 3D match engine.
        </p>

        {/* Broadcast-Grade Mowed Turf SVG Pitch + FC-Style Player Portrait Plates */}
        <div className="relative w-full aspect-[16/9] rounded-[2px] overflow-hidden border border-white/15 bg-[#143D20]">
          <svg viewBox="0 0 1000 625" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <defs>
              <radialGradient id={vignetteId} cx="50%" cy="50%" r="68%">
                <stop offset="55%" stopColor="#000000" stopOpacity="0" />
                <stop offset="100%" stopColor="#040A06" stopOpacity="0.48" />
              </radialGradient>
            </defs>
            {/* Outer grass apron */}
            <rect x="0" y="0" width="1000" height="625" fill="#13381E" />
            {/* 12 alternating vertical mow stripes */}
            {Array.from({ length: 12 }).map((_, i) => (
              <rect
                key={i}
                x={28 + i * (944 / 12)}
                y={28}
                width={944 / 12 + 0.8}
                height={569}
                fill={i % 2 === 0 ? '#1C572C' : '#164924'}
              />
            ))}
            {/* Subtle radial floodlight sheen */}
            <rect x="0" y="0" width="1000" height="625" fill={`url(#${vignetteId})`} />

            {/* Subtle goal recesses */}
            <rect x="10" y="264" width="18" height="97" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <rect x="972" y="264" width="18" height="97" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />

            {/* Crisp chalk pitch markings */}
            <g stroke="rgba(255,255,255,0.52)" strokeWidth="2.4" fill="none">
              <rect x="28" y="28" width="944" height="569" />
              <line x1="500" y1="28" x2="500" y2="597" />
              <circle cx="500" cy="312.5" r="78" />
              <circle cx="500" cy="312.5" r="3.5" fill="rgba(255,255,255,0.75)" />
              {/* Left penalty & 6-yard */}
              <rect x="28" y="142" width="146" height="341" />
              <rect x="28" y="226" width="50" height="173" />
              <circle cx="126" cy="312.5" r="3" fill="rgba(255,255,255,0.7)" />
              <path d="M 174 249 A 78 78 0 0 1 174 376" />
              {/* Right penalty & 6-yard */}
              <rect x="826" y="142" width="146" height="341" />
              <rect x="922" y="226" width="50" height="173" />
              <circle cx="874" cy="312.5" r="3" fill="rgba(255,255,255,0.7)" />
              <path d="M 826 249 A 78 78 0 0 0 826 376" />
              {/* Corner arcs */}
              <path d="M 28 42 A 14 14 0 0 0 42 28" />
              <path d="M 958 28 A 14 14 0 0 0 972 42" />
              <path d="M 42 597 A 14 14 0 0 0 28 583" />
              <path d="M 972 583 A 14 14 0 0 0 958 597" />
            </g>

            {/* Subtle attack direction indicator */}
            <g fill="rgba(255,255,255,0.22)">
              <polygon points="488,582 504,582 511,588 504,594 488,594 495,588" />
              <text x="518" y="592" fontSize="11" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" letterSpacing="2">
                ATTACK
              </text>
            </g>
          </svg>

          {slots.map((slot, idx) => {
            const p = career.players[lineupIds[idx]];
            if (!p) return null;
            const compat = positionCompatibility(p.position, slot.label);
            const outOfPos = compat < 0.7;
            const isSelected = selectedIndex === idx;
            const leftPct = 5.5 + slot.x * 89;
            const topPct = 10 + slot.y * 80;
            const fitColor = p.fitness < 60 ? 'bg-red-500' : p.fitness < 76 ? 'bg-amber-400' : 'bg-[#10B981]';
            return (
              <button
                key={slot.index}
                type="button"
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) swapLineup(dragIndex, idx);
                  setDragIndex(null);
                }}
                onClick={() => handleSlotClick(idx)}
                style={{ left: `${leftPct}%`, top: `${topPct}%`, transform: 'translate(-50%, -50%)' }}
                className={`absolute flex flex-col items-stretch w-[74px] sm:w-[88px] bg-[#080C13]/94 border rounded-[2px] shadow-xl overflow-hidden transition-transform ${
                  isSelected
                    ? 'scale-110 border-[#14D392] ring-1 ring-[#14D392] z-20'
                    : outOfPos
                      ? 'border-amber-400/80 hover:scale-105 z-10'
                      : 'border-white/20 hover:border-white/45 hover:scale-105 z-10'
                }`}
              >
                <div className="flex items-center gap-1 px-1 pt-1 pb-0.5">
                  <PlayerPortrait
                    id={p.id}
                    name={p.name}
                    skinTone={p.skinTone}
                    hairColor={p.hairColor}
                    jerseyPrimary={club.primaryColor}
                    jerseySecondary={club.secondaryColor}
                    jerseyAccent={club.accentColor}
                    pattern={club.crestPattern}
                    isGK={slot.label === 'GK'}
                    size={30}
                    framed={false}
                  />
                  <div className="flex flex-col items-end flex-1 min-w-0 leading-none">
                    <RatingBadge value={p.overall} size="xs" />
                    <span
                      className={`text-[9px] font-mono-num font-bold mt-0.5 ${
                        outOfPos ? 'text-amber-400' : 'text-emerald-300'
                      }`}
                    >
                      {slot.label}
                    </span>
                  </div>
                </div>
                <div className="px-1 py-0.5 bg-[#0E1420] text-[10px] font-semibold text-white text-center truncate leading-tight">
                  {p.lastName}
                </div>
                {/* Stamina micro-bar */}
                <div className="h-[2.5px] w-full bg-[#1C2432]">
                  <div className={`h-full ${fitColor}`} style={{ width: `${p.fitness}%` }} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Substitutes Bench Strip */}
        <div>
          <h3 className="text-[10px] uppercase tracking-[0.18em] font-semibold text-slate-400 mb-2">
            Substitutes Bench (click or drag to swap into XI)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {lineupIds.slice(11, 18).map((id, offset) => {
              const idx = 11 + offset;
              const p = career.players[id];
              if (!p) return null;
              const isSelected = selectedIndex === idx;
              const fitColor = p.fitness < 60 ? 'bg-red-500' : p.fitness < 76 ? 'bg-amber-400' : 'bg-[#10B981]';
              return (
                <button
                  key={id}
                  type="button"
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) swapLineup(dragIndex, idx);
                    setDragIndex(null);
                  }}
                  onClick={() => handleSlotClick(idx)}
                  className={`flex flex-col rounded-[2px] border text-left text-xs overflow-hidden transition-colors ${
                    isSelected
                      ? 'bg-[#10B981]/16 border-[#10B981] text-white'
                      : 'bg-[#121722] border-white/10 text-slate-200 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
                    <span className="flex items-center gap-2 min-w-0">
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
                      <span className="min-w-0">
                        <span className="block font-semibold text-white truncate">{p.lastName}</span>
                        <span className="block text-[10px] font-mono-num text-slate-400">
                          {p.position}{p.injuryDays > 0 ? ' · INJ' : ''}
                        </span>
                      </span>
                    </span>
                    <RatingBadge value={p.overall} size="xs" />
                  </div>
                  <div className="h-[2px] w-full bg-[#1C2432]">
                    <div className={`h-full ${fitColor}`} style={{ width: `${p.fitness}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Column: Tactical Controls or Team Management Roles */}
      <aside className="lg:col-span-5 p-3 sm:p-4 space-y-3">
        {mode === 'team' ? (
          <>
            <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white pb-2 border-b border-white/10">
              Team Roles &amp; Set Pieces
            </h2>
            <div className="space-y-3.5 text-sm">
              {(
                [
                  ['captainId', 'Club Captain'],
                  ['penaltyId', 'Penalty Taker'],
                  ['freeKickId', 'Free Kick Taker'],
                  ['leftCornerId', 'Left Corner Taker'],
                  ['rightCornerId', 'Right Corner Taker'],
                ] as [keyof SetPieceRoles, string][]
              ).map(([key, label]) => {
                const assigned = career.players[club.roles[key]];
                return (
                  <label key={key} className="flex flex-col gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">{label}</span>
                    <div className="flex items-center gap-2.5">
                      {assigned && (
                        <PlayerPortrait
                          id={assigned.id}
                          name={assigned.name}
                          skinTone={assigned.skinTone}
                          hairColor={assigned.hairColor}
                          jerseyPrimary={club.primaryColor}
                          jerseySecondary={club.secondaryColor}
                          jerseyAccent={club.accentColor}
                          pattern={club.crestPattern}
                          isGK={assigned.position === 'GK'}
                          size={34}
                        />
                      )}
                      <select
                        value={club.roles[key]}
                        onChange={(e) => onSaveTactics(tactics, lineupIds, { ...club.roles, [key]: e.target.value })}
                        className="fd-input flex-1 px-3 py-2 text-xs sm:text-sm"
                      >
                        {squadPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.position} · {p.overall})
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="pt-4 border-t border-white/10 text-xs text-slate-400 space-y-2">
              <div className="flex justify-between">
                <span>Registered Squad</span>
                <span className="font-mono-num text-white font-semibold">
                  {squadPlayers.filter((p) => p.registered).length} / 25
                </span>
              </div>
              <div className="flex justify-between">
                <span>Average Age (XI)</span>
                <span className="font-mono-num text-white font-semibold">
                  {(
                    squadPlayers.slice(0, 11).reduce((s, p) => s + p.age, 0) /
                    Math.max(1, Math.min(11, squadPlayers.length))
                  ).toFixed(1)}{' '}
                  yrs
                </span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white pb-2 border-b border-white/10">
                Tactical Presets
              </h2>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(Object.keys(TACTICAL_PRESETS) as TacticalPresetId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => applyPreset(pid)}
                    className="fd-btn-secondary px-2.5 py-2 text-[11px] uppercase tracking-wider hover:border-[#10B981] text-center truncate"
                  >
                    {pid}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-xs pt-3 border-t border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Mentality</div>
              <div className="grid grid-cols-5 gap-px bg-white/10 p-px rounded-[2px]">
                {MENTALITIES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateField('mentality', m)}
                    className={`py-2 px-1 text-[10px] font-bold uppercase tracking-wider transition-colors text-center leading-tight ${
                      tactics.mentality === m
                        ? 'bg-[#10B981] text-[#04130C]'
                        : 'bg-[#121722] text-slate-300 hover:text-white'
                    }`}
                  >
                    {m
                      .replace('Ultra ', 'U.')
                      .replace('Defensive', 'Def')
                      .replace('Attacking', 'Atk')
                      .replace('Balanced', 'Bal')}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Build-Up Style</span>
                  <select
                    value={tactics.buildUp}
                    onChange={(e) => updateField('buildUp', e.target.value as BuildUpStyle)}
                    className="fd-input px-2.5 py-2 text-xs"
                  >
                    {BUILD_UPS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Defensive Approach</span>
                  <select
                    value={tactics.defensiveApproach}
                    onChange={(e) => updateField('defensiveApproach', e.target.value as DefensiveApproach)}
                    className="fd-input px-2.5 py-2 text-xs"
                  >
                    {DEF_APPROACHES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-2 pt-2">
                {(
                  [
                    ['defensiveLine', 'Defensive Line'],
                    ['width', 'Defensive Width'],
                    ['attackingWidth', 'Attacking Width'],
                    ['pressing', 'Pressing Intensity'],
                    ['tempo', 'Passing Tempo'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex flex-col gap-0.5">
                    <div className="flex justify-between text-slate-300">
                      <span>{label}</span>
                      <span className="font-mono-num text-[#14D392] font-bold">{tactics[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={95}
                      value={tactics[key]}
                      onChange={(e) => updateField(key, Number(e.target.value))}
                    />
                  </label>
                ))}
              </div>
            </div>

            {activePlayer && (
              <div className="pt-4 border-t border-white/10 space-y-2.5 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Player Instruction
                </div>
                <div className="flex items-center gap-2.5">
                  <PlayerPortrait
                    id={activePlayer.id}
                    name={activePlayer.name}
                    skinTone={activePlayer.skinTone}
                    hairColor={activePlayer.hairColor}
                    jerseyPrimary={club.primaryColor}
                    jerseySecondary={club.secondaryColor}
                    jerseyAccent={club.accentColor}
                    pattern={club.crestPattern}
                    isGK={activePlayer.position === 'GK'}
                    size={34}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-white truncate">{activePlayer.name}</div>
                    <div className="text-[11px] font-mono-num text-slate-400">{activePlayer.position} · {activePlayer.role}</div>
                  </div>
                  <RatingBadge value={activePlayer.overall} size="xs" />
                </div>
                <select
                  aria-label="Player instruction"
                  value={tactics.instructions[activePlayer.id] ?? 'Balanced'}
                  onChange={(e) =>
                    updateField('instructions', {
                      ...tactics.instructions,
                      [activePlayer.id]: e.target.value as PlayerInstruction,
                    })
                  }
                  className="fd-input w-full px-3 py-2 text-xs"
                >
                  {INSTRUCTIONS.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
