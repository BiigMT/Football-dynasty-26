import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FORMATION_IDS, FORMATIONS, TACTICAL_PRESETS } from '../../data/formations';
import { matchAudio } from '../../engine/audio';
import { MatchSimulation, type MatchSnapshotHUD } from '../../engine/matchSim';
import { MatchRenderer } from '../../engine/three/MatchRenderer';
import type {
  CameraMode,
  Club,
  Difficulty,
  Fixture,
  FormationId,
  GraphicsSettings,
  MatchResult,
  Mentality,
  Player,
  PlayerInstruction,
  TacticalPresetId,
  TeamTactics,
} from '../../types/game';
import { ClubCrest } from '../ClubCrest';
import { PlayerPortrait } from '../PlayerPortrait';
import { RatingBadge } from '../RatingBadge';

interface MatchViewProps {
  fixture: Fixture;
  homeClub: Club;
  awayClub: Club;
  allPlayers: Record<string, Player>;
  userSide: 'home' | 'away';
  difficulty: Difficulty;
  settings: GraphicsSettings;
  onToggleMute: () => void;
  onComplete: (result: MatchResult) => void;
  onExit: () => void;
}

const CAMERA_OPTIONS: { id: CameraMode; label: string; key: string }[] = [
  { id: 'broadcast', label: 'Broadcast', key: '1' },
  { id: 'tele', label: 'Tele', key: '2' },
  { id: 'tactical', label: 'Tactical', key: '3' },
  { id: 'dynamic', label: 'Dynamic', key: '4' },
  { id: 'sideline', label: 'Sideline', key: '5' },
  { id: 'goal', label: 'Goal', key: '6' },
  { id: 'replay', label: 'Replay', key: '7' },
];

const MENTALITIES: Mentality[] = [
  'Ultra Defensive',
  'Defensive',
  'Balanced',
  'Attacking',
  'Ultra Attacking',
];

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

function formatClock(hud: MatchSnapshotHUD): string {
  if (hud.phase === 'prematch') return 'PRE';
  if (hud.phase === 'halftime') return 'HT';
  if (hud.phase === 'fulltime') return 'FT';
  if (hud.half === 1 && hud.minute >= 45) {
    const extra = Math.min(hud.addedTime, Math.max(0, hud.minute - 45));
    return extra > 0 ? `45+${extra}'` : `45'`;
  }
  if (hud.half === 2 && hud.minute >= 90) {
    const extra = Math.min(hud.addedTime, Math.max(0, hud.minute - 90));
    return extra > 0 ? `90+${extra}'` : `90'`;
  }
  return `${String(Math.max(1, hud.minute)).padStart(2, '0')}'`;
}

function ratingColorText(r: number): string {
  if (r >= 8.0) return 'text-[#E5C158]';
  if (r >= 7.0) return 'text-[#14D392]';
  if (r >= 6.0) return 'text-slate-100';
  return 'text-amber-400';
}

export function MatchView({
  fixture,
  homeClub,
  awayClub,
  allPlayers,
  userSide,
  difficulty,
  settings,
  onToggleMute,
  onComplete,
  onExit,
}: MatchViewProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<MatchSimulation | null>(null);
  const rendererRef = useRef<MatchRenderer | null>(null);
  const phaseRef = useRef<string>('prematch');
  const initialPropsRef = useRef({ fixture, homeClub, awayClub, allPlayers, userSide, difficulty, settings });

  const [hud, setHud] = useState<MatchSnapshotHUD | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(settings.defaultCamera || 'broadcast');
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [paused, setPaused] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [drawer, setDrawer] = useState<'none' | 'tactics' | 'subs'>('none');
  const [selectedOutId, setSelectedOutId] = useState<string | null>(null);
  const [selectedInstrPlayerId, setSelectedInstrPlayerId] = useState<string>('');
  const [liveTactics, setLiveTactics] = useState<TeamTactics>(() =>
    JSON.parse(JSON.stringify(userSide === 'home' ? homeClub.tactics : awayClub.tactics))
  );
  const [fullResult, setFullResult] = useState<MatchResult | null>(null);
  const [ratingsSide, setRatingsSide] = useState<'home' | 'away'>(userSide);
  const [watchingReplay, setWatchingReplay] = useState(false);
  const [replayActive, setReplayActive] = useState(false);
  const [subNotice, setSubNotice] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const userClub = userSide === 'home' ? homeClub : awayClub;

  // Mount Three.js WebGL renderer once; keep loop strictly decoupled from React re-renders
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const init = initialPropsRef.current;
    const seed = Array.from(init.fixture.id).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
    const sim = new MatchSimulation({
      homeClub: init.homeClub,
      awayClub: init.awayClub,
      allPlayers: init.allPlayers,
      userSide: init.userSide,
      difficulty: init.difficulty,
      seed: Math.abs(seed) || 1337,
      knockout: !!init.fixture.knockout,
    });
    simRef.current = sim;
    const initialSnap = sim.getHUDSnapshot();
    phaseRef.current = initialSnap.phase;
    setHud(initialSnap);

    const myStarters = sim.players.filter((p) => p.side === init.userSide);
    if (myStarters[9]) setSelectedInstrPlayerId(myStarters[9].id);

    let renderer: MatchRenderer | null = null;
    try {
      renderer = new MatchRenderer({
        container: mount,
        sim,
        settings: init.settings,
        onHUD: (snap) => {
          phaseRef.current = snap.phase;
          setHud(snap);
          if (snap.phase === 'fulltime') {
            setFullResult((prev) => prev ?? sim.buildMatchResult());
          }
        },
        onReplayStateChange: (active) => {
          setReplayActive(active);
          if (!active && phaseRef.current === 'fulltime') {
            setWatchingReplay(false);
          }
        },
      });
      rendererRef.current = renderer;
    } catch {
      setWebglError('WebGL context could not be initialized. Use Instant Sim to finish this fixture.');
    }

    return () => {
      renderer?.stopReplay();
      renderer?.dispose();
      rendererRef.current = null;
      simRef.current = null;
      matchAudio.stopCrowd();
    };
  }, []);

  // Mirror body data-state
  useEffect(() => {
    if (hud?.phase === 'fulltime' && !watchingReplay) {
      document.body.dataset.state = 'gameover';
    } else if (paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
    return () => {
      document.body.dataset.state = 'playing';
    };
  }, [hud?.phase, paused, watchingReplay]);

  const handleSkipReplay = useCallback(() => {
    rendererRef.current?.stopReplay();
    setReplayActive(false);
    setWatchingReplay(false);
    if (cameraMode === 'replay') {
      const fallback = settings.defaultCamera === 'replay' ? 'broadcast' : settings.defaultCamera || 'broadcast';
      setCameraMode(fallback);
      rendererRef.current?.setCameraMode(fallback);
    }
  }, [cameraMode, settings.defaultCamera]);

  const handleKickOff = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    matchAudio.startCrowd();
    sim.startMatch();
    rendererRef.current?.forceHUDRefresh();
    if (!rendererRef.current) setHud(sim.getHUDSnapshot());
  }, []);

  const handleStartSecondHalf = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    setDrawer('none');
    matchAudio.resumeCrowd();
    sim.startSecondHalf();
    rendererRef.current?.forceHUDRefresh();
    if (!rendererRef.current) setHud(sim.getHUDSnapshot());
  }, []);

  const handleCamera = useCallback((mode: CameraMode) => {
    if (mode !== 'replay') {
      rendererRef.current?.stopReplay();
      setReplayActive(false);
    }
    setCameraMode(mode);
    rendererRef.current?.setCameraMode(mode);
  }, []);

  const handleSpeed = useCallback((s: 1 | 2 | 4) => {
    setSpeed(s);
    rendererRef.current?.setSpeed(s);
  }, []);

  const handleTogglePause = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      rendererRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleInstantSim = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    rendererRef.current?.stopReplay();
    setReplayActive(false);
    setWatchingReplay(false);
    setPaused(false);
    setDrawer('none');
    rendererRef.current?.setPaused(false);
    const res = sim.instantSimulateRemaining();
    sim.sfxQueue.length = 0;
    phaseRef.current = 'fulltime';
    setFullResult(res);
    setHud(sim.getHUDSnapshot());
    rendererRef.current?.forceHUDRefresh();
  }, []);

  const handleExit = useCallback(() => {
    rendererRef.current?.stopReplay();
    onExit();
  }, [onExit]);

  const applyTactics = useCallback(
    (next: TeamTactics) => {
      setLiveTactics(next);
      simRef.current?.updateTactics(userSide, next);
    },
    [userSide]
  );

  const applyPreset = (presetId: TacticalPresetId) => {
    const p = TACTICAL_PRESETS[presetId];
    if (!p) return;
    applyTactics({
      ...liveTactics,
      mentality: p.mentality,
      defensiveLine: p.defensiveLine,
      width: p.width,
      attackingWidth: p.attackingWidth,
      pressing: p.pressing,
      tempo: p.tempo,
      buildUp: p.buildUp,
      defensiveApproach: p.defensiveApproach,
    });
  };

  const handleMakeSub = (inPlayerId: string) => {
    const sim = simRef.current;
    if (!sim || !selectedOutId) return;
    const ok = sim.makeSubstitution(userSide, selectedOutId, inPlayerId);
    if (ok) {
      setSelectedOutId(null);
      setSubNotice('Substitution confirmed.');
      window.setTimeout(() => setSubNotice(null), 2200);
      rendererRef.current?.forceHUDRefresh();
      if (!rendererRef.current) setHud(sim.getHUDSnapshot());
    } else {
      setSubNotice('Substitution unavailable (limit reached or player sent off).');
      window.setTimeout(() => setSubNotice(null), 2200);
    }
  };

  const handleWatchReplay = () => {
    if (!simRef.current || simRef.current.lastGoalReplay.length === 0) return;
    setWatchingReplay(true);
    setReplayActive(true);
    setCameraMode('replay');
    rendererRef.current?.triggerReplay();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key >= '1' && e.key <= '7') {
        const cam = CAMERA_OPTIONS[Number(e.key) - 1];
        if (cam) handleCamera(cam.id);
        return;
      }
      const lower = e.key.toLowerCase();
      if (lower === 'h') {
        setDockOpen((d) => !d);
      } else if (lower === 'm') {
        onToggleMute();
      } else if (lower === 'p') {
        if (hud?.phase === 'playing' || hud?.phase === 'kickoff') handleTogglePause();
      } else if (e.key === 'Escape') {
        if (watchingReplay || replayActive) {
          handleSkipReplay();
        } else if (drawer !== 'none') {
          setDrawer('none');
        } else if (hud?.phase === 'playing' || hud?.phase === 'kickoff') {
          handleTogglePause();
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (hud?.phase === 'prematch') {
          e.preventDefault();
          handleKickOff();
        } else if (hud?.phase === 'halftime' && drawer === 'none') {
          e.preventDefault();
          handleStartSecondHalf();
        } else if (e.key === ' ' && (hud?.phase === 'playing' || hud?.phase === 'kickoff')) {
          e.preventDefault();
          handleTogglePause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    hud?.phase,
    drawer,
    watchingReplay,
    replayActive,
    handleCamera,
    handleTogglePause,
    handleKickOff,
    handleStartSecondHalf,
    handleSkipReplay,
    onToggleMute,
  ]);

  const userPlayers = useMemo(() => {
    if (!hud) return [];
    return userSide === 'home' ? hud.homePlayers : hud.awayPlayers;
  }, [hud, userSide]);

  const userBench = useMemo(() => {
    if (!hud) return [];
    return userSide === 'home' ? hud.homeBench : hud.awayBench;
  }, [hud, userSide]);

  const subsUsed = hud ? (userSide === 'home' ? hud.homeSubsUsed : hud.awaySubsUsed) : 0;
  const recentEvents = hud ? hud.events.slice(0, 3) : [];
  const hasReplay = (simRef.current?.lastGoalReplay.length ?? 0) > 0;
  const isLive = hud && (hud.phase === 'playing' || hud.phase === 'kickoff' || hud.phase === 'goal_celebration');
  const showReplayBug = replayActive || watchingReplay;
  const goalClub = hud?.goalBanner ? (hud.goalBanner.side === 'home' ? homeClub : awayClub) : null;

  const statRows = fullResult
    ? [
        { label: 'Possession', h: `${fullResult.homeStats.possessionPct}%`, a: `${fullResult.awayStats.possessionPct}%`, hn: fullResult.homeStats.possessionPct, an: fullResult.awayStats.possessionPct },
        { label: 'Expected Goals (xG)', h: fullResult.homeStats.xg.toFixed(2), a: fullResult.awayStats.xg.toFixed(2), hn: fullResult.homeStats.xg, an: fullResult.awayStats.xg },
        { label: 'Total Shots', h: String(fullResult.homeStats.shots), a: String(fullResult.awayStats.shots), hn: fullResult.homeStats.shots, an: fullResult.awayStats.shots },
        { label: 'Shots on Target', h: String(fullResult.homeStats.shotsOnTarget), a: String(fullResult.awayStats.shotsOnTarget), hn: fullResult.homeStats.shotsOnTarget, an: fullResult.awayStats.shotsOnTarget },
        { label: 'Passes Completed', h: String(fullResult.homeStats.passesCompleted), a: String(fullResult.awayStats.passesCompleted), hn: fullResult.homeStats.passesCompleted, an: fullResult.awayStats.passesCompleted },
        { label: 'Pass Accuracy', h: `${fullResult.homeStats.passAccuracy}%`, a: `${fullResult.awayStats.passAccuracy}%`, hn: fullResult.homeStats.passAccuracy, an: fullResult.awayStats.passAccuracy },
        { label: 'Corners', h: String(fullResult.homeStats.corners), a: String(fullResult.awayStats.corners), hn: fullResult.homeStats.corners, an: fullResult.awayStats.corners },
        { label: 'Tackles', h: String(fullResult.homeStats.tackles), a: String(fullResult.awayStats.tackles), hn: fullResult.homeStats.tackles, an: fullResult.awayStats.tackles },
        { label: 'Interceptions', h: String(fullResult.homeStats.interceptions), a: String(fullResult.awayStats.interceptions), hn: fullResult.homeStats.interceptions, an: fullResult.awayStats.interceptions },
        { label: 'Goalkeeper Saves', h: String(fullResult.homeStats.saves), a: String(fullResult.awayStats.saves), hn: fullResult.homeStats.saves, an: fullResult.awayStats.saves },
        { label: 'Fouls', h: String(fullResult.homeStats.fouls), a: String(fullResult.awayStats.fouls), hn: fullResult.homeStats.fouls, an: fullResult.awayStats.fouls },
        { label: 'Yellow Cards', h: String(fullResult.homeStats.yellowCards), a: String(fullResult.awayStats.yellowCards), hn: fullResult.homeStats.yellowCards, an: fullResult.awayStats.yellowCards },
        { label: 'Red Cards', h: String(fullResult.homeStats.redCards), a: String(fullResult.awayStats.redCards), hn: fullResult.homeStats.redCards, an: fullResult.awayStats.redCards },
        { label: 'Distance Covered', h: `${fullResult.homeStats.distanceKm} km`, a: `${fullResult.awayStats.distanceKm} km`, hn: fullResult.homeStats.distanceKm, an: fullResult.awayStats.distanceKm },
      ]
    : [];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07090D] select-none text-slate-100">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0" data-testid="match-canvas-mount" />

      {webglError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#07090D] p-6 text-center">
          <div className="max-w-md bg-[#0C1017] border border-white/15 rounded-[2px] p-6 space-y-4">
            <p className="text-sm text-slate-200">{webglError}</p>
            <button type="button" onClick={handleInstantSim} className="fd-btn-primary px-5 py-2 text-xs uppercase tracking-wider">
              Instant Sim Match
            </button>
          </div>
        </div>
      )}

      {/* Sibling Non-Blocking HUD Layer (STRICTLY ZERO backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
        {/* Top Row: Broadcast Scorebug + Replay Bug + Utility Controls */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col items-start gap-2">
            {hud && (
              <div className="pointer-events-auto bg-[#07090D]/95 border border-white/15 rounded-[2px] overflow-hidden shadow-2xl min-w-[276px] sm:min-w-[356px]">
                <div className="flex items-stretch h-10 sm:h-11">
                  {/* Home Block */}
                  <div className="flex items-center gap-2 px-2.5 sm:px-3 bg-[#101520] flex-1">
                    <span
                      className="w-1.5 h-full shrink-0 -ml-2.5 sm:-ml-3"
                      style={{ backgroundColor: homeClub.primaryColor }}
                    />
                    <ClubCrest
                      primary={homeClub.primaryColor}
                      secondary={homeClub.secondaryColor}
                      accent={homeClub.accentColor}
                      pattern={homeClub.crestPattern}
                      shortName={homeClub.shortName}
                      size={22}
                    />
                    <span className="font-display italic text-lg sm:text-xl font-extrabold uppercase tracking-wider text-white">
                      {homeClub.shortName}
                    </span>
                  </div>

                  {/* Score */}
                  <div className="flex items-center justify-center gap-1.5 px-3 bg-[#07090D] border-x border-white/10 font-display italic text-2xl sm:text-[26px] font-extrabold text-white tabular-nums min-w-[68px]">
                    <span data-testid="score-home">{hud.homeScore}</span>
                    <span className="text-slate-600 text-lg not-italic">-</span>
                    <span data-testid="score-away">{hud.awayScore}</span>
                  </div>

                  {/* Away Block */}
                  <div className="flex items-center justify-end gap-2 px-2.5 sm:px-3 bg-[#101520] flex-1">
                    <span className="font-display italic text-lg sm:text-xl font-extrabold uppercase tracking-wider text-white">
                      {awayClub.shortName}
                    </span>
                    <ClubCrest
                      primary={awayClub.primaryColor}
                      secondary={awayClub.secondaryColor}
                      accent={awayClub.accentColor}
                      pattern={awayClub.crestPattern}
                      shortName={awayClub.shortName}
                      size={22}
                    />
                    <span
                      className="w-1.5 h-full shrink-0 -mr-2.5 sm:-mr-3"
                      style={{ backgroundColor: awayClub.primaryColor }}
                    />
                  </div>

                  {/* Match Clock */}
                  <div
                    data-testid="match-clock"
                    className="flex items-center justify-center px-3 bg-[#10B981] text-[#04130C] font-mono-num font-bold text-xs sm:text-sm min-w-[58px]"
                  >
                    {formatClock(hud)}
                  </div>
                </div>

                {/* Sub-bar: Competition + Dual-Color Possession Bar */}
                <div className="px-2.5 py-1 bg-[#07090D] border-t border-white/10 flex items-center justify-between gap-3 text-[10px] text-slate-300">
                  <span className="truncate max-w-[165px] uppercase tracking-wider text-slate-400">
                    {fixture.competitionName}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                    <span className="text-white font-semibold">{hud.homePossession}%</span>
                    <div
                      aria-label={`Possession ${hud.homePossession}% to ${hud.awayPossession}%`}
                      className="w-16 h-1.5 bg-[#1C2432] flex overflow-hidden gap-px"
                    >
                      <div
                        className="h-full transition-[width] duration-300"
                        style={{ width: `${hud.homePossession}%`, backgroundColor: homeClub.primaryColor }}
                      />
                      <div
                        className="h-full flex-1"
                        style={{ backgroundColor: awayClub.primaryColor === homeClub.primaryColor ? '#E2E8F0' : awayClub.primaryColor }}
                      />
                    </div>
                    <span className="text-white font-semibold">{hud.awayPossession}%</span>
                  </div>
                </div>
              </div>
            )}

            {/* Instant Replay Broadcast Bug */}
            {showReplayBug && (
              <div className="pointer-events-auto fd-banner-enter flex items-center bg-[#07090D]/95 border border-[#D4AF37]/70 rounded-[2px] overflow-hidden shadow-xl">
                <div className="px-3 py-1 bg-[#D4AF37] text-[#07090D] font-display italic font-extrabold uppercase tracking-[0.16em] text-sm">
                  Instant Replay
                </div>
                <button
                  type="button"
                  onClick={handleSkipReplay}
                  className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-100 hover:bg-white/10 transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5 text-[#E5C158]" strokeWidth={1.75} />
                  <span>{watchingReplay ? 'Back to Full-Time' : 'Skip Replay'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Top-Right Utility Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute (M)"
              className="p-2 bg-[#07090D]/94 hover:bg-[#151B26] border border-white/15 rounded-[2px] text-slate-200 transition-colors"
            >
              {settings.muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
            {isLive && (
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={paused ? 'Resume match' : 'Pause match'}
                title="Pause (P)"
                className="flex items-center gap-1.5 px-3 py-2 bg-[#07090D]/94 hover:bg-[#151B26] border border-white/15 rounded-[2px] text-xs font-semibold uppercase tracking-wider text-slate-100 transition-colors"
              >
                {paused ? <Play className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Pause className="w-3.5 h-3.5" strokeWidth={1.75} />}
                <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
              </button>
            )}
            {hud && hud.phase !== 'fulltime' && (
              <button
                type="button"
                onClick={handleInstantSim}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#07090D]/94 hover:bg-[#151B26] border border-white/15 rounded-[2px] text-xs font-semibold uppercase tracking-wider text-[#14D392] whitespace-nowrap transition-colors"
              >
                <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Instant Sim</span>
              </button>
            )}
          </div>
        </div>

        {/* Lower-Center Animated Goal Celebration Broadcast Banner */}
        {hud?.goalBanner && hud.phase === 'goal_celebration' && goalClub && (
          <div className="fd-banner-enter self-center mt-auto mb-6 w-full max-w-xl bg-[#07090D]/96 border-y-2 border-[#D4AF37] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-4 px-6 py-4">
              <div
                className="w-2 self-stretch shrink-0"
                style={{ backgroundColor: goalClub.primaryColor }}
              />
              <ClubCrest
                primary={goalClub.primaryColor}
                secondary={goalClub.secondaryColor}
                accent={goalClub.accentColor}
                pattern={goalClub.crestPattern}
                shortName={goalClub.shortName}
                size={54}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] text-[#E5C158] font-bold">
                  <span>Goal</span>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="font-mono-num">{hud.goalBanner.minute}&apos;</span>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="truncate text-slate-300">{goalClub.name}</span>
                </div>
                <div className="font-display italic text-4xl sm:text-5xl font-extrabold uppercase text-white tracking-wide leading-none mt-1 truncate">
                  {hud.goalBanner.scorer}
                </div>
                <div className="text-xs text-slate-300 mt-1.5 font-mono-num">
                  {hud.goalBanner.assist ? `Assist: ${hud.goalBanner.assist} · ` : ''}
                  xG {hud.goalBanner.xg.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Area: Ball Carrier Plate, Event Ticker & Collapsible Touchline Dock */}
        {isLive && (
          <div className="flex flex-col gap-2">
            {/* Subtle Ball Carrier & 3-Line Event Ticker */}
            <div className="flex flex-col items-start gap-1 max-w-md">
              {hud.ballOwnerName && (
                <div className="flex items-stretch bg-[#07090D]/94 border border-white/15 rounded-[2px] overflow-hidden">
                  <span
                    className="w-1.5 shrink-0"
                    style={{
                      backgroundColor:
                        hud.ballOwnerSide === 'home' ? homeClub.primaryColor : awayClub.primaryColor,
                    }}
                  />
                  <span className="px-2.5 py-1 font-display italic font-bold uppercase tracking-wider text-sm text-white leading-none">
                    {hud.ballOwnerName}
                  </span>
                </div>
              )}
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-2.5 py-1 bg-[#07090D]/88 border border-white/10 rounded-[2px] text-[11px] text-slate-200 truncate max-w-full"
                >
                  <span className="font-mono-num font-bold text-[#14D392] mr-1.5">{ev.minute}&apos;</span>
                  <span>{ev.text}</span>
                </div>
              ))}
            </div>

            {/* Collapsible Touchline Dock */}
            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                onClick={() => setDockOpen((o) => !o)}
                className="flex items-center gap-1 px-3 py-0.5 bg-[#07090D]/94 border border-b-0 border-white/15 rounded-t-[2px] text-[10px] uppercase tracking-wider font-semibold text-slate-300 hover:text-white"
              >
                {dockOpen ? <ChevronDown className="w-3 h-3" strokeWidth={2} /> : <ChevronUp className="w-3 h-3" strokeWidth={2} />}
                <span>{dockOpen ? 'Hide [H]' : 'Controls [H]'}</span>
              </button>

              {dockOpen && (
                <div className="w-full max-w-6xl bg-[#07090D]/96 border border-white/15 rounded-[2px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
                  {/* Cameras 1-7 */}
                  <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Camera modes">
                    {CAMERA_OPTIONS.map((cam) => {
                      const disabled = cam.id === 'replay' && !hasReplay;
                      const active = cameraMode === cam.id;
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleCamera(cam.id)}
                          className={`px-2 py-1 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap disabled:opacity-30 ${
                            active
                              ? 'bg-[#10B981] text-[#04130C]'
                              : 'bg-[#121722] text-slate-300 hover:text-white hover:bg-[#1B2333]'
                          }`}
                        >
                          <span className="hidden lg:inline font-mono-num opacity-60 mr-1">{cam.key}</span>
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Speed */}
                  <div className="flex items-center gap-px bg-white/10 p-px rounded-[2px]">
                    {([1, 2, 4] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleSpeed(s)}
                        className={`px-2.5 py-1 text-[11px] font-mono-num font-bold transition-colors ${
                          speed === s ? 'bg-[#D4AF37] text-[#07090D]' : 'bg-[#121722] text-slate-300 hover:text-white'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>

                  {/* Quick Mentality */}
                  <div className="hidden xl:flex items-center">
                    <select
                      aria-label="Live team mentality"
                      value={liveTactics.mentality}
                      onChange={(e) => applyTactics({ ...liveTactics, mentality: e.target.value as Mentality })}
                      className="fd-input px-2.5 py-1 text-[11px]"
                    >
                      {MENTALITIES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tactics & Subs Drawer Toggles */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDrawer((d) => (d === 'tactics' ? 'none' : 'tactics'))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                        drawer === 'tactics'
                          ? 'bg-[#10B981] text-[#04130C]'
                          : 'bg-[#151B26] border border-white/10 text-slate-100 hover:bg-[#1F293B]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Tactics</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawer((d) => (d === 'subs' ? 'none' : 'subs'))}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap transition-colors ${
                        drawer === 'subs'
                          ? 'bg-[#10B981] text-[#04130C]'
                          : 'bg-[#151B26] border border-white/10 text-slate-100 hover:bg-[#1F293B]'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Subs ({subsUsed}/5)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Tactics Slide-Over Drawer */}
      {drawer === 'tactics' && (
        <aside
          aria-label="Live tactics"
          className="absolute top-16 right-3 bottom-16 z-30 w-[320px] sm:w-[360px] bg-[#0C1017]/98 border border-white/15 rounded-[2px] flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#121722]">
            <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
              Touchline Tactics
            </h2>
            <button
              type="button"
              aria-label="Close tactics"
              onClick={() => setDrawer('none')}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-slate-400">Formation</span>
                <select
                  value={liveTactics.formation}
                  onChange={(e) => applyTactics({ ...liveTactics, formation: e.target.value as FormationId })}
                  className="fd-input px-2.5 py-2 text-xs font-semibold"
                >
                  {FORMATION_IDS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wider text-slate-400">Mentality</span>
                <select
                  value={liveTactics.mentality}
                  onChange={(e) => applyTactics({ ...liveTactics, mentality: e.target.value as Mentality })}
                  className="fd-input px-2.5 py-2 text-xs"
                >
                  {MENTALITIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Tactical Presets</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(TACTICAL_PRESETS) as TacticalPresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="fd-btn-secondary px-2.5 py-1.5 text-left text-[11px] truncate"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {[
                { key: 'defensiveLine' as const, label: 'Defensive Line' },
                { key: 'pressing' as const, label: 'Pressing Intensity' },
                { key: 'tempo' as const, label: 'Passing Tempo' },
                { key: 'width' as const, label: 'Defensive Width' },
                { key: 'attackingWidth' as const, label: 'Attacking Width' },
              ].map((sl) => (
                <label key={sl.key} className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-slate-300">
                    <span>{sl.label}</span>
                    <span className="font-mono-num text-[#14D392] font-semibold">{liveTactics[sl.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={liveTactics[sl.key]}
                    onChange={(e) => applyTactics({ ...liveTactics, [sl.key]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Player Instruction</div>
              <select
                aria-label="Select player for instruction"
                value={selectedInstrPlayerId}
                onChange={(e) => setSelectedInstrPlayerId(e.target.value)}
                className="fd-input w-full px-2.5 py-1.5 text-xs"
              >
                {userPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.number} {p.name} ({p.position})
                  </option>
                ))}
              </select>
              {selectedInstrPlayerId && (
                <select
                  aria-label="Instruction"
                  value={liveTactics.instructions[selectedInstrPlayerId] ?? 'Balanced'}
                  onChange={(e) =>
                    applyTactics({
                      ...liveTactics,
                      instructions: {
                        ...liveTactics.instructions,
                        [selectedInstrPlayerId]: e.target.value as PlayerInstruction,
                      },
                    })
                  }
                  className="fd-input w-full px-2.5 py-1.5 text-xs"
                >
                  {INSTRUCTIONS.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Substitutions Slide-Over Drawer */}
      {drawer === 'subs' && (
        <aside
          aria-label="Substitutions"
          className="absolute top-16 right-3 bottom-16 z-30 w-[340px] sm:w-[390px] bg-[#0C1017]/98 border border-white/15 rounded-[2px] flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#121722]">
            <h2 className="font-display italic text-xl font-extrabold uppercase tracking-wider text-white">
              Substitutions ({subsUsed}/5)
            </h2>
            <button
              type="button"
              aria-label="Close substitutions"
              onClick={() => setDrawer('none')}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
          {subNotice && (
            <div className="px-4 py-2 bg-[#10B981]/15 border-b border-[#10B981]/40 text-xs text-emerald-200">
              {subNotice}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5 font-semibold">
                1. Select player to replace
              </div>
              <div className="space-y-1">
                {userPlayers.map((p) => {
                  const sel = selectedOutId === p.id;
                  const meta = allPlayers[p.id];
                  const stamColor =
                    p.stamina < 45 ? 'bg-red-500' : p.stamina < 65 ? 'bg-amber-400' : 'bg-[#10B981]';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={p.sentOff}
                      onClick={() => setSelectedOutId(sel ? null : p.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[2px] border text-left disabled:opacity-40 transition-colors ${
                        sel
                          ? 'bg-[#10B981]/16 border-[#10B981]'
                          : 'bg-[#121722] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {meta && (
                          <PlayerPortrait
                            id={meta.id}
                            name={meta.name}
                            skinTone={meta.skinTone}
                            hairColor={meta.hairColor}
                            jerseyPrimary={userClub.primaryColor}
                            jerseySecondary={userClub.secondaryColor}
                            jerseyAccent={userClub.accentColor}
                            pattern={userClub.crestPattern}
                            isGK={p.position === 'GK'}
                            size={28}
                          />
                        )}
                        <span className="min-w-0 truncate text-slate-100">
                          <span className="font-mono-num text-[10px] text-slate-400 mr-1.5">{p.position}</span>
                          <span className="font-medium">#{p.number} {p.name}</span>
                          {p.injured && <span className="ml-1.5 text-[10px] font-bold text-red-400">INJ</span>}
                          {p.yellowCards > 0 && <span className="ml-1.5 text-[10px] font-bold text-amber-400">YC</span>}
                          {p.sentOff && <span className="ml-1.5 text-[10px] font-bold text-red-500">RC</span>}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <div className="w-12 h-1.5 bg-[#1F2736] overflow-hidden">
                          <div className={`h-full ${stamColor}`} style={{ width: `${Math.max(0, Math.min(100, p.stamina))}%` }} />
                        </div>
                        <span className={`font-mono-num w-8 text-right ${p.stamina < 55 ? 'text-amber-400' : 'text-slate-300'}`}>
                          {p.stamina}%
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5 font-semibold">
                2. Select substitute from bench
              </div>
              <div className="space-y-1">
                {userBench.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    disabled={!selectedOutId || subsUsed >= 5}
                    onClick={() => handleMakeSub(bp.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[2px] border bg-[#121722] border-white/10 hover:border-[#10B981] disabled:opacity-40 text-left transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <PlayerPortrait
                        id={bp.id}
                        name={bp.name}
                        skinTone={bp.skinTone}
                        hairColor={bp.hairColor}
                        jerseyPrimary={userClub.primaryColor}
                        jerseySecondary={userClub.secondaryColor}
                        jerseyAccent={userClub.accentColor}
                        pattern={userClub.crestPattern}
                        isGK={bp.position === 'GK'}
                        size={28}
                      />
                      <span className="truncate text-slate-100">
                        <span className="font-mono-num text-[10px] text-[#14D392] mr-1.5">{bp.position}</span>
                        <span className="font-medium">#{bp.jerseyNumber} {bp.lastName}</span>
                      </span>
                    </span>
                    <RatingBadge value={bp.overall} size="xs" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Pre-Match Broadcast Lineup Overlay */}
      {hud?.phase === 'prematch' && (
        <div className="absolute inset-0 z-25 flex items-center justify-center bg-[#07090D]/80 p-3 sm:p-5">
          <div className="w-full max-w-4xl bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            <div
              className="px-5 sm:px-7 py-5 border-b border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0"
              style={{
                background: `linear-gradient(90deg, ${homeClub.primaryColor}2E 0%, rgba(12,16,23,0.96) 38%, rgba(12,16,23,0.96) 62%, ${awayClub.primaryColor}2E 100%)`,
              }}
            >
              <div className="flex items-center gap-3">
                <ClubCrest
                  primary={homeClub.primaryColor}
                  secondary={homeClub.secondaryColor}
                  accent={homeClub.accentColor}
                  pattern={homeClub.crestPattern}
                  shortName={homeClub.shortName}
                  size={52}
                />
                <div>
                  <div className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                    {homeClub.name}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5">
                    <span className="font-mono-num">{homeClub.tactics.formation}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <RatingBadge value={homeClub.overallRating} size="xs" />
                  </div>
                </div>
              </div>

              <div className="text-center">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#14D392] font-bold">
                  {fixture.competitionName}
                </div>
                <div className="text-xs text-slate-200 mt-0.5">
                  {homeClub.stadiumName} · {hud.weather}
                </div>
                <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                  Attendance {(simRef.current?.attendance ?? homeClub.stadiumCapacity).toLocaleString()}
                </div>
              </div>

              <div className="flex items-center gap-3 text-right">
                <div>
                  <div className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                    {awayClub.name}
                  </div>
                  <div className="flex items-center justify-end gap-2 text-xs text-slate-300 mt-0.5">
                    <RatingBadge value={awayClub.overallRating} size="xs" />
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono-num">{awayClub.tactics.formation}</span>
                  </div>
                </div>
                <ClubCrest
                  primary={awayClub.primaryColor}
                  secondary={awayClub.secondaryColor}
                  accent={awayClub.accentColor}
                  pattern={awayClub.crestPattern}
                  shortName={awayClub.shortName}
                  size={52}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/10 overflow-y-auto text-xs flex-1">
              {[
                { club: homeClub, list: hud.homePlayers },
                { club: awayClub, list: hud.awayPlayers },
              ].map((side) => (
                <div key={side.club.id} className="p-4 space-y-1">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 font-semibold pb-1.5 border-b border-white/10">
                    {side.club.name} Starting XI · {side.club.tactics.formation}
                  </div>
                  {side.list.map((p, idx) => {
                    const meta = allPlayers[p.id];
                    const slotLabel = FORMATIONS[side.club.tactics.formation][idx]?.label ?? p.position;
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-2 py-1 border-b border-white/[0.04]">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-num text-[10px] text-slate-500 w-8 shrink-0">
                            {slotLabel}
                          </span>
                          {meta && (
                            <PlayerPortrait
                              id={meta.id}
                              name={meta.name}
                              skinTone={meta.skinTone}
                              hairColor={meta.hairColor}
                              jerseyPrimary={side.club.primaryColor}
                              jerseySecondary={side.club.secondaryColor}
                              jerseyAccent={side.club.accentColor}
                              pattern={side.club.crestPattern}
                              isGK={slotLabel === 'GK'}
                              size={26}
                            />
                          )}
                          <span className="font-mono-num text-[11px] text-slate-400 w-6 shrink-0">#{p.number}</span>
                          <span className="text-slate-100 font-medium truncate">{p.name}</span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          {meta && <RatingBadge value={meta.overall} size="xs" />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="px-5 sm:px-6 py-3.5 bg-[#121722] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={handleExit}
                className="fd-btn-secondary flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-wider"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleInstantSim}
                  className="fd-btn-secondary px-4 py-2 text-xs uppercase tracking-wider"
                >
                  Instant Sim
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={handleKickOff}
                  className="fd-btn-primary fd-cut-r flex items-center gap-2 px-6 py-2 font-display italic uppercase text-lg tracking-wider"
                >
                  <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                  <span>Kick Off</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Half-Time Broadcast Desk */}
      {hud?.phase === 'halftime' && drawer === 'none' && (
        <div className="absolute inset-0 z-25 flex items-center justify-center bg-[#07090D]/80 p-4">
          <div className="w-full max-w-lg bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden text-center shadow-2xl">
            <div className="px-6 py-5 bg-[#121722] border-b border-white/10">
              <div className="text-[11px] uppercase tracking-[0.26em] text-[#E5C158] font-bold">Half-Time</div>
              <div className="flex items-center justify-center gap-4 mt-2">
                <div className="flex items-center justify-end gap-2.5 flex-1 min-w-0">
                  <span className="font-display italic text-2xl font-extrabold uppercase text-white truncate">
                    {homeClub.shortName}
                  </span>
                  <ClubCrest primary={homeClub.primaryColor} secondary={homeClub.secondaryColor} shortName={homeClub.shortName} size={32} />
                </div>
                <div className="font-display italic text-5xl font-extrabold text-white tabular-nums px-2">
                  {hud.homeScore} - {hud.awayScore}
                </div>
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <ClubCrest primary={awayClub.primaryColor} secondary={awayClub.secondaryColor} shortName={awayClub.shortName} size={32} />
                  <span className="font-display italic text-2xl font-extrabold uppercase text-white truncate">
                    {awayClub.shortName}
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-y-2.5 px-6 py-4 border-b border-white/10 text-xs">
              <div className="font-mono-num font-bold text-white">{hud.homePossession}%</div>
              <div className="uppercase tracking-wider text-[10px] text-slate-400">Possession</div>
              <div className="font-mono-num font-bold text-white">{hud.awayPossession}%</div>
              <div className="font-mono-num font-bold text-white">{hud.homeStats.shots} ({hud.homeStats.shotsOnTarget})</div>
              <div className="uppercase tracking-wider text-[10px] text-slate-400">Shots (On)</div>
              <div className="font-mono-num font-bold text-white">{hud.awayStats.shots} ({hud.awayStats.shotsOnTarget})</div>
              <div className="font-mono-num font-bold text-white">{hud.homeStats.xg.toFixed(2)}</div>
              <div className="uppercase tracking-wider text-[10px] text-slate-400">Expected Goals</div>
              <div className="font-mono-num font-bold text-white">{hud.awayStats.xg.toFixed(2)}</div>
            </div>
            <div className="px-6 py-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setDrawer('tactics')}
                className="fd-btn-secondary px-4 py-2 text-xs uppercase tracking-wider"
              >
                Tactics
              </button>
              <button
                type="button"
                onClick={() => setDrawer('subs')}
                className="fd-btn-secondary px-4 py-2 text-xs uppercase tracking-wider"
              >
                Substitutions
              </button>
              <button
                type="button"
                onClick={handleStartSecondHalf}
                className="fd-btn-primary fd-cut-r flex items-center gap-1.5 px-5 py-2 font-display italic uppercase text-lg tracking-wider"
              >
                <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                <span>Start Second Half</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && hud?.phase !== 'fulltime' && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#07090D]/82 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match paused"
        >
          <div className="w-full max-w-sm bg-[#0C1017] border border-white/15 rounded-[2px] overflow-hidden text-center shadow-2xl">
            <div className="px-6 py-4 bg-[#121722] border-b border-white/10">
              <h2 className="font-display italic text-3xl font-extrabold uppercase tracking-wider text-white">
                Match Paused
              </h2>
            </div>
            <div className="p-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="fd-btn-primary w-full py-2.5 font-display italic uppercase text-lg tracking-wider"
              >
                Resume Match
              </button>
              <button
                type="button"
                onClick={handleInstantSim}
                className="fd-btn-secondary w-full py-2.5 text-xs uppercase tracking-wider"
              >
                Instant Sim to Full-Time
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full py-2.5 bg-[#121722] hover:bg-red-950/70 border border-white/10 hover:border-red-500/40 rounded-[2px] text-xs uppercase tracking-wider font-semibold text-slate-300 hover:text-red-200 transition-colors"
              >
                Abandon &amp; Exit to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Time Post-Match Analysis */}
      {hud?.phase === 'fulltime' && fullResult && !watchingReplay && (
        <div className="absolute inset-0 z-35 flex items-center justify-center bg-[#07090D]/88 p-3 sm:p-5">
          <div className="w-full max-w-5xl max-h-[92vh] bg-[#0C1017] border border-white/15 rounded-[2px] flex flex-col overflow-hidden shadow-2xl">
            {/* Score Header */}
            <div
              className="px-6 py-5 border-b border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0"
              style={{
                background: `linear-gradient(90deg, ${homeClub.primaryColor}30 0%, rgba(12,16,23,0.96) 36%, rgba(12,16,23,0.96) 64%, ${awayClub.primaryColor}30 100%)`,
              }}
            >
              <div className="flex items-center gap-3">
                <ClubCrest
                  primary={homeClub.primaryColor}
                  secondary={homeClub.secondaryColor}
                  accent={homeClub.accentColor}
                  pattern={homeClub.crestPattern}
                  shortName={homeClub.shortName}
                  size={50}
                />
                <div className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase text-white">
                  {homeClub.name}
                </div>
              </div>
              <div className="text-center">
                <div className="text-[11px] uppercase tracking-[0.26em] text-[#14D392] font-bold">Full-Time</div>
                <div className="font-display italic text-5xl sm:text-6xl font-extrabold text-white tabular-nums leading-none my-1">
                  {fullResult.homeGoals} - {fullResult.awayGoals}
                </div>
                {fullResult.motmName && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#E5C158] font-medium">
                    <Trophy className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>MOTM · {fullResult.motmName}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase text-white text-right">
                  {awayClub.name}
                </div>
                <ClubCrest
                  primary={awayClub.primaryColor}
                  secondary={awayClub.secondaryColor}
                  accent={awayClub.accentColor}
                  pattern={awayClub.crestPattern}
                  shortName={awayClub.shortName}
                  size={50}
                />
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 14-Metric Proportional Dual-Bar Stats */}
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="font-display italic text-sm font-bold uppercase text-slate-300">{homeClub.shortName}</span>
                  <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                    Match Statistics
                  </h3>
                  <span className="font-display italic text-sm font-bold uppercase text-slate-300">{awayClub.shortName}</span>
                </div>
                <div className="space-y-2 text-xs">
                  {statRows.map((row) => {
                    const total = row.hn + row.an;
                    const hp = total > 0 ? Math.round((row.hn / total) * 100) : 50;
                    const homeHigher = row.hn > row.an;
                    const awayHigher = row.an > row.hn;
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="grid grid-cols-12 items-center">
                          <span className={`col-span-3 font-mono-num font-bold ${homeHigher ? 'text-white' : 'text-slate-400'}`}>
                            {row.h}
                          </span>
                          <span className="col-span-6 text-center text-[11px] text-slate-400">{row.label}</span>
                          <span className={`col-span-3 font-mono-num font-bold text-right ${awayHigher ? 'text-white' : 'text-slate-400'}`}>
                            {row.a}
                          </span>
                        </div>
                        <div className="h-1 bg-[#1A2130] flex gap-px overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${hp}%`,
                              backgroundColor: homeHigher ? '#10B981' : '#334155',
                            }}
                          />
                          <div
                            className="h-full flex-1"
                            style={{
                              backgroundColor: awayHigher ? '#D4AF37' : '#334155',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Player Ratings & Highlights */}
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-2">
                    <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                      Player Ratings
                    </h3>
                    <div className="flex gap-px bg-white/10 p-px rounded-[2px]">
                      {(['home', 'away'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRatingsSide(s)}
                          className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                            ratingsSide === s ? 'bg-[#10B981] text-[#04130C]' : 'bg-[#121722] text-slate-300'
                          }`}
                        >
                          {s === 'home' ? homeClub.shortName : awayClub.shortName}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-[280px] overflow-y-auto border border-white/[0.08]">
                    <table className="w-full text-left text-xs">
                      <thead className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10 sticky top-0 bg-[#121722]">
                        <tr>
                          <th className="py-1.5 px-2.5">Player</th>
                          <th className="py-1.5 px-2">Pos</th>
                          <th className="py-1.5 px-2 text-right">G</th>
                          <th className="py-1.5 px-2 text-right">A</th>
                          <th className="py-1.5 px-2 text-right">Min</th>
                          <th className="py-1.5 px-2.5 text-right">Rating</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {fullResult.ratings
                          .filter((r) => r.side === ratingsSide)
                          .sort((a, b) => b.rating - a.rating)
                          .map((r) => {
                            const meta = allPlayers[r.playerId];
                            const rClub = r.side === 'home' ? homeClub : awayClub;
                            const isMotm = fullResult.motmPlayerId === r.playerId;
                            return (
                              <tr key={r.playerId} className={isMotm ? 'bg-[#D4AF37]/10' : ''}>
                                <td className="py-1.5 px-2.5 whitespace-nowrap">
                                  <span className="flex items-center gap-2">
                                    {meta && (
                                      <PlayerPortrait
                                        id={meta.id}
                                        name={meta.name}
                                        skinTone={meta.skinTone}
                                        hairColor={meta.hairColor}
                                        jerseyPrimary={rClub.primaryColor}
                                        jerseySecondary={rClub.secondaryColor}
                                        jerseyAccent={rClub.accentColor}
                                        pattern={rClub.crestPattern}
                                        isGK={r.position === 'GK'}
                                        size={24}
                                      />
                                    )}
                                    <span className="text-slate-100 font-medium">{r.name}</span>
                                    {isMotm && (
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#E5C158]">
                                        MOTM
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-1.5 px-2 text-slate-400 font-mono-num">{r.position}</td>
                                <td className="py-1.5 px-2 text-right font-mono-num text-[#14D392]">{r.goals || '—'}</td>
                                <td className="py-1.5 px-2 text-right font-mono-num text-sky-400">{r.assists || '—'}</td>
                                <td className="py-1.5 px-2 text-right font-mono-num text-slate-400">{r.minutesPlayed}&apos;</td>
                                <td className={`py-1.5 px-2.5 text-right font-mono-num font-bold ${ratingColorText(r.rating)}`}>
                                  {r.rating.toFixed(1)}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-2">
                    <h3 className="font-display italic text-lg font-extrabold uppercase tracking-wider text-white">
                      Key Highlights
                    </h3>
                    {hasReplay && (
                      <button
                        type="button"
                        onClick={handleWatchReplay}
                        className="fd-btn-secondary flex items-center gap-1.5 px-3 py-1 text-[11px] uppercase tracking-wider text-[#E5C158] border-[#D4AF37]/40"
                      >
                        <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                        <span>Watch Goal Replay</span>
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 max-h-[150px] overflow-y-auto text-xs">
                    {fullResult.events.filter(
                      (e) =>
                        e.type === 'goal' ||
                        e.type === 'yellow' ||
                        e.type === 'red' ||
                        e.type === 'save' ||
                        e.type === 'sub' ||
                        e.type === 'injury'
                    ).length === 0 ? (
                      <p className="text-slate-500 py-2">Tight defensive contest with few stoppages.</p>
                    ) : (
                      [...fullResult.events]
                        .filter(
                          (e) =>
                            e.type === 'goal' ||
                            e.type === 'yellow' ||
                            e.type === 'red' ||
                            e.type === 'save' ||
                            e.type === 'sub' ||
                            e.type === 'injury'
                        )
                        .reverse()
                        .map((ev) => (
                          <div key={ev.id} className="flex items-start gap-2 py-1 border-b border-white/[0.04]">
                            <span className="font-mono-num font-bold text-[#14D392] w-8 shrink-0">{ev.minute}&apos;</span>
                            <span className={ev.type === 'goal' ? 'text-white font-semibold' : 'text-slate-300'}>
                              {ev.text}
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-[#121722] border-t border-white/10 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => onComplete(fullResult)}
                className="fd-btn-primary fd-cut-r px-6 py-2.5 font-display italic uppercase text-lg tracking-wider"
              >
                Continue to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
