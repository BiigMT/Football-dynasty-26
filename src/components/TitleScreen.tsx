import { useEffect, useId, useState } from 'react';
import { Award, ChevronRight, FolderOpen, Play, Plus, Settings, Trash2, X } from 'lucide-react';
import { ASSETS } from '../data/assets';
import { formatDateShort } from '../engine/storage';
import type { GraphicsSettings, SaveSlotMeta } from '../types/game';
import { ClubCrest } from './ClubCrest';
import { EditorialImage } from './EditorialImage';

interface TitleScreenProps {
  saveSlots: (SaveSlotMeta | null)[];
  lastSlotIndex: number | null;
  settings: GraphicsSettings;
  onContinue: () => void;
  onNewCareer: () => void;
  onLoadSlot: (slotIndex: number) => void;
  onDeleteSlot: (slotIndex: number) => void;
  onUpdateSettings: (next: GraphicsSettings) => void;
}

export function TitleScreen({
  saveSlots,
  lastSlotIndex,
  settings,
  onContinue,
  onNewCareer,
  onLoadSlot,
  onDeleteSlot,
  onUpdateSettings,
}: TitleScreenProps) {
  const [modal, setModal] = useState<'none' | 'load' | 'settings' | 'credits'>('none');
  const goldGradId = useId();
  const shieldGradId = useId();
  const hasSaves = saveSlots.some((s) => s !== null);
  const saveCount = saveSlots.filter(Boolean).length;
  const lastMeta = lastSlotIndex !== null ? saveSlots[lastSlotIndex] : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal !== 'none') {
        if (e.key === 'Escape') setModal('none');
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (lastMeta) onContinue();
        else onNewCareer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, lastMeta, onContinue, onNewCareer]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07090D] select-none text-slate-100">
      {/* Full-bleed twilight stadium key art */}
      <EditorialImage
        src={ASSETS.stadiumDusk}
        alt="Floodlit football stadium at dusk"
        className="absolute inset-0 w-full h-full object-center scale-[1.02]"
      />

      {/* Cinematic obsidian directional scrim over left-third anchor */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(7,9,13,0.97) 0%, rgba(7,9,13,0.88) 31%, rgba(7,9,13,0.44) 58%, rgba(7,9,13,0.18) 82%, rgba(7,9,13,0.42) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 78% 28%, rgba(16,185,129,0.14), transparent 65%)',
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-28 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(7,9,13,0.78), transparent)' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-36 pointer-events-none"
        style={{ background: 'linear-gradient(to top, rgba(7,9,13,0.96), transparent)' }}
      />

      {/* Subtle architectural diagonal light rule */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 bottom-0 left-[44%] w-px pointer-events-none opacity-20"
        style={{
          background: 'linear-gradient(to bottom, transparent, #10B981 35%, #D4AF37 70%, transparent)',
          transform: 'skewX(-12deg)',
        }}
      />

      {/* Left-third console opening layout */}
      <main className="relative z-10 flex flex-col justify-between h-full px-6 sm:px-14 lg:px-20 py-7 sm:py-11 max-w-4xl">
        {/* Top Edition Strip */}
        <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-300">
          <span className="inline-block w-6 h-[2px] bg-[#10B981]" aria-hidden="true" />
          <span>2026/27 Season Edition</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-[#D4AF37]">Manager Career</span>
        </div>

        {/* Centerpiece Bespoke SVG Title Lockup & Menu */}
        <div className="flex flex-col gap-7 sm:gap-9">
          <div>
            <svg
              viewBox="0 0 490 156"
              className="w-full max-w-[470px] h-auto drop-shadow-[0_10px_28px_rgba(0,0,0,0.75)]"
              role="img"
              aria-label="Football Dynasty 26"
            >
              <defs>
                <linearGradient id={goldGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F3DC8B" />
                  <stop offset="52%" stopColor="#D4AF37" />
                  <stop offset="100%" stopColor="#9C7B1D" />
                </linearGradient>
                <linearGradient id={shieldGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#162133" />
                  <stop offset="100%" stopColor="#07090D" />
                </linearGradient>
              </defs>

              {/* Original Dynasty Crest Emblem */}
              <g transform="translate(4, 18)">
                <path
                  d="M38 2L72 14V44C72 67 57.6 83 38 92C18.4 83 4 67 4 44V14L38 2Z"
                  fill={`url(#${shieldGradId})`}
                  stroke={`url(#${goldGradId})`}
                  strokeWidth="3"
                  strokeLinejoin="miter"
                />
                <path
                  d="M38 12L62 20.5V43C62 60 51.4 72.5 38 79.5C24.6 72.5 14 60 14 43V20.5L38 12Z"
                  fill="#10B981"
                  fillOpacity="0.14"
                  stroke="#F8FAFC"
                  strokeOpacity="0.24"
                  strokeWidth="1"
                />
                <path d="M22 50L31 28L38 39L45 28L54 50H22Z" fill={`url(#${goldGradId})`} />
                <rect x="24" y="54" width="28" height="4" fill="#F8FAFC" />
                <polygon points="38,62 43,69 38,74 33,69" fill="#10B981" />
              </g>

              {/* Italic Condensed Display Wordmark */}
              <text
                x="96"
                y="66"
                fill="#F8FAFC"
                fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="60"
                letterSpacing="2"
              >
                FOOTBALL
              </text>
              <text
                x="92"
                y="122"
                fill="#F8FAFC"
                fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="64"
                letterSpacing="1.5"
              >
                DYNASTY{' '}
                <tspan fill={`url(#${goldGradId})`} fontSize="68" dx="2">
                  26
                </tspan>
              </text>

              {/* Twin accent rules */}
              <polygon points="94,136 336,136 330,141 94,141" fill="#10B981" />
              <polygon points="344,136 408,136 402,141 338,141" fill={`url(#${goldGradId})`} />
            </svg>

            <p className="mt-2 text-xs sm:text-sm text-slate-300/90 max-w-md tracking-wide leading-relaxed">
              Take the touchline. Real-time 3D match engine, global recruitment, and multi-season club management.
            </p>
          </div>

          {/* Console-Grade Vertical Command Menu */}
          <nav aria-label="Main menu" className="flex flex-col gap-2 w-full max-w-[340px]">
            {lastMeta ? (
              <button
                type="button"
                data-start="true"
                onClick={onContinue}
                className="fd-btn-primary fd-cut-r group flex items-center justify-between gap-3 px-4 py-3 text-left whitespace-nowrap"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ClubCrest
                    primary={lastMeta.clubPrimaryColor}
                    secondary={lastMeta.clubSecondaryColor}
                    shortName={lastMeta.clubShortName}
                    size={34}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-display italic font-extrabold uppercase tracking-wider text-xl leading-none">
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" strokeWidth={1.75} />
                      <span>Continue Career</span>
                    </span>
                    <span className="block text-[11px] font-semibold text-[#04130C]/80 truncate mt-1">
                      {lastMeta.clubName} · {lastMeta.managerName} · {lastMeta.seasonLabel} · #{lastMeta.leaguePosition}
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
              </button>
            ) : null}

            <button
              type="button"
              data-start={!lastMeta ? 'true' : undefined}
              onClick={onNewCareer}
              className={`group flex items-center justify-between px-4 py-3 text-left whitespace-nowrap ${
                !lastMeta ? 'fd-btn-primary fd-cut-r' : 'fd-btn-secondary'
              }`}
            >
              <span className="flex items-center gap-2.5 font-display italic font-extrabold uppercase tracking-wider text-xl leading-none">
                <Plus className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>New Career</span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-75 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={() => setModal('load')}
              disabled={!hasSaves}
              className="fd-btn-secondary flex items-center justify-between px-4 py-2.5 text-left whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5 font-display italic font-bold uppercase tracking-wider text-lg leading-none">
                <FolderOpen className="w-4 h-4 shrink-0 text-slate-400" strokeWidth={1.75} />
                <span>Load Career</span>
              </span>
              <span className="text-xs font-mono-num text-slate-400">{saveCount}/4</span>
            </button>

            <div className="mt-2 pt-3 border-t border-white/10 flex items-center gap-5 text-xs uppercase tracking-[0.14em] font-semibold text-slate-300">
              <button
                type="button"
                onClick={() => setModal('settings')}
                className="flex items-center gap-1.5 hover:text-[#14D392] transition-colors whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Settings</span>
              </button>
              <span aria-hidden="true" className="text-white/15">|</span>
              <button
                type="button"
                onClick={() => setModal('credits')}
                className="flex items-center gap-1.5 hover:text-[#E5C158] transition-colors whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Game Credits</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Single-line Control Hint */}
        <p className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis">
          Enter Start · 1–7 Cameras · Space Pause · H Touchline Dock · Esc Menu
        </p>
      </main>

      {/* Bottom-right edition watermark */}
      <div className="hidden md:flex fixed bottom-8 right-10 z-10 items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-slate-300/65 pointer-events-none">
        <span>5 Leagues</span>
        <span aria-hidden="true" className="text-white/20">·</span>
        <span>4 Cups</span>
        <span aria-hidden="true" className="text-white/20">·</span>
        <span>8 Nations</span>
      </div>

      {/* Load Career Modal */}
      {modal === 'load' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Load Career"
        >
          <div className="w-full max-w-lg bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 bg-[#121722] border-b border-white/10">
              <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white">
                Load Career
              </h2>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-2.5">
              {saveSlots.map((slot, idx) =>
                slot ? (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3.5 bg-[#121722] border border-white/10 hover:border-[#10B981]/60 rounded-[2px] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadSlot(idx)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <ClubCrest
                        primary={slot.clubPrimaryColor}
                        secondary={slot.clubSecondaryColor}
                        shortName={slot.clubShortName}
                        size={40}
                      />
                      <div className="min-w-0">
                        <div className="font-display italic text-xl font-bold uppercase tracking-wide text-white leading-tight truncate">
                          {slot.clubName}
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {slot.managerName} · {slot.seasonLabel} · {formatDateShort(slot.currentDate)} · Pos #{slot.leaguePosition}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSlot(idx)}
                      aria-label={`Delete save slot ${idx + 1}`}
                      className="p-2 text-slate-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                ) : (
                  <div
                    key={idx}
                    className="px-4 py-3.5 border border-dashed border-white/10 rounded-[2px] text-xs uppercase tracking-wider text-slate-500 font-mono-num"
                  >
                    Slot {idx + 1} · Empty
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Settings Modal */}
      {modal === 'settings' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
        >
          <div className="w-full max-w-md bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 bg-[#121722] border-b border-white/10">
              <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white">
                Settings
              </h2>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4 text-sm">
              <label className="flex items-center justify-between gap-4">
                <span className="text-slate-300">Graphics Preset</span>
                <select
                  value={settings.preset}
                  onChange={(e) => {
                    const preset = e.target.value as GraphicsSettings['preset'];
                    onUpdateSettings({
                      ...settings,
                      preset,
                      crowdQuality: preset === 'Low' ? 'Low' : preset === 'Medium' ? 'Medium' : 'High',
                      shadowQuality: preset === 'Low' ? 'Off' : preset === 'Medium' ? 'Low' : 'High',
                      targetFps: preset === 'Low' ? 30 : 60,
                    });
                  }}
                  className="fd-input px-3 py-1.5 text-sm"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Ultra">Ultra</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4">
                <span className="text-slate-300">Crowd Quality</span>
                <select
                  value={settings.crowdQuality}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, crowdQuality: e.target.value as GraphicsSettings['crowdQuality'] })
                  }
                  className="fd-input px-3 py-1.5 text-sm"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4">
                <span className="text-slate-300">Target Frame Rate</span>
                <select
                  value={settings.targetFps}
                  onChange={(e) => onUpdateSettings({ ...settings, targetFps: Number(e.target.value) as 30 | 60 })}
                  className="fd-input px-3 py-1.5 text-sm"
                >
                  <option value={30}>30 FPS</option>
                  <option value={60}>60 FPS</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4 pt-1 border-t border-white/[0.08]">
                <span className="text-slate-300">Audio Muted</span>
                <input
                  type="checkbox"
                  checked={settings.muted}
                  onChange={(e) => onUpdateSettings({ ...settings, muted: e.target.checked })}
                  className="w-4 h-4 accent-[#10B981]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-slate-300 text-xs uppercase tracking-wider">
                  <span>Master Volume</span>
                  <span className="font-mono-num text-[#14D392]">{Math.round(settings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })}
                />
              </label>
            </div>
            <div className="px-6 py-4 bg-[#121722] border-t border-white/10 flex justify-end">
              <button type="button" onClick={() => setModal('none')} className="fd-btn-primary px-5 py-2 text-xs uppercase tracking-wider">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Credits Modal */}
      {modal === 'credits' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Credits"
        >
          <div className="w-full max-w-md bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden shadow-2xl text-sm text-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#121722] border-b border-white/10">
              <h2 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white">
                Game Credits
              </h2>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-6 space-y-4 leading-relaxed">
              <div>
                <div className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white">
                  Football Dynasty <span className="text-[#D4AF37]">26</span>
                </div>
                <div className="text-[11px] uppercase tracking-[0.18em] text-[#10B981] font-semibold mt-0.5">
                  Original Edition · 2026/27
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                An original football management and real-time 3D match simulation. All clubs, competitions, player rosters, crests, portraits, and stadium environments are original creations.
              </p>
              <div className="pt-3 border-t border-white/10 space-y-1.5 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase tracking-wider">Match Engine</span>
                  <span className="text-slate-200">Real-Time 3D WebGL Physics &amp; AI</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase tracking-wider">Audio</span>
                  <span className="text-slate-200">Procedural Stadium Synthesizer</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 uppercase tracking-wider">Database</span>
                  <span className="text-slate-200">5 Leagues · 4 Cups · 8 Nations</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
