import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { DashboardShell } from './components/DashboardShell';
import { MatchView } from './components/match/MatchView';
import { NewCareerWizard } from './components/NewCareerWizard';
import { TitleScreen } from './components/TitleScreen';
import { CalendarView } from './components/views/CalendarView';
import { CareerNewsInboxView } from './components/views/CareerNewsInboxView';
import { ClubFinancesView } from './components/views/ClubFinancesView';
import { CompetitionsView } from './components/views/CompetitionsView';
import { HomeView } from './components/views/HomeView';
import { ScoutingAcademyView } from './components/views/ScoutingAcademyView';
import { SettingsView } from './components/views/SettingsView';
import { SquadView } from './components/views/SquadView';
import { TacticsView } from './components/views/TacticsView';
import { TrainingView } from './components/views/TrainingView';
import { TransfersView } from './components/views/TransfersView';
import {
  autoPickLineup,
  createNewCareer,
  createQuickDemoCareer,
  recalcClubRatings,
} from './data/database';
import { matchAudio } from './engine/audio';
import {
  acceptJobOffer,
  advanceOneDay,
  advanceToNextFixture,
  applyMatchResult,
  completeTransfer,
  generateJobOffers,
  getNextUserFixture,
  launchScoutMission,
  promoteYouthPlayer,
  resolveInboxChoice,
  runTrainingSession,
  runYouthTournament,
} from './engine/careerSim';
import {
  deleteCareerSlot,
  findFirstEmptySlot,
  formatMoney,
  getLastSlotIndex,
  getSaveSlotsMeta,
  loadCareerFromSlot,
  loadSettings,
  saveCareerToSlot,
  saveSettings,
} from './engine/storage';
import type {
  AppScreen,
  CareerSettings,
  CareerState,
  DashboardSection,
  FormationId,
  GraphicsSettings,
  ManagerProfile,
  MatchResult,
  Player,
  SaveSlotMeta,
  ScoutMission,
  ScoutRegion,
  SetPieceRoles,
  TeamTactics,
  TrainingCategory,
  TransferOffer,
} from './types/game';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('title');
  const [section, setSection] = useState<DashboardSection>('home');
  const [career, setCareer] = useState<CareerState | null>(null);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [activeFixtureId, setActiveFixtureId] = useState<string | null>(null);
  const [settings, setSettings] = useState<GraphicsSettings>(() => loadSettings());
  const [saveSlots, setSaveSlots] = useState<(SaveSlotMeta | null)[]>(() => getSaveSlotsMeta());
  const [lastSlotIndex, setLastSlotIndex] = useState<number | null>(() => getLastSlotIndex());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshSlots = useCallback(() => {
    setSaveSlots(getSaveSlotsMeta());
    setLastSlotIndex(getLastSlotIndex());
  }, []);

  const persistIfAuto = useCallback(
    (next: CareerState, slot = activeSlotIndex) => {
      if (settings.autosave) {
        saveCareerToSlot(next, slot);
        refreshSlots();
      }
    },
    [settings.autosave, activeSlotIndex, refreshSlots]
  );

  // Sync audio preferences
  useEffect(() => {
    matchAudio.setMuted(settings.muted);
    matchAudio.setVolume(settings.masterVolume);
    saveSettings(settings);
  }, [settings]);

  // Persist every career mutation when autosave is enabled, including squad,
  // tactics, staff, academy, and inbox changes that do not advance the calendar.
  useEffect(() => {
    if (!career || !settings.autosave) return;
    if (saveCareerToSlot(career, activeSlotIndex)) refreshSlots();
  }, [career, settings.autosave, activeSlotIndex, refreshSlots]);

  // Native Android lifecycle: save the active career when the app is backgrounded
  // and make the hardware back button navigate through game screens safely.
  useEffect(() => {
    let cancelled = false;
    let removeStateListener: (() => void) | undefined;
    let removeBackListener: (() => void) | undefined;

    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive && career && settings.autosave) {
        saveCareerToSlot(career, activeSlotIndex);
        refreshSlots();
      }
    }).then((handle) => {
      if (cancelled) void handle.remove();
      else removeStateListener = () => { void handle.remove(); };
    });

    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (screen === 'match') return;
      if (screen === 'new_career') {
        setScreen('title');
        return;
      }
      if (screen === 'dashboard' && section !== 'home') {
        setSection('home');
        return;
      }
      if (screen === 'dashboard') {
        setScreen('title');
        return;
      }
      if (canGoBack) window.history.back();
    }).then((handle) => {
      if (cancelled) void handle.remove();
      else removeBackListener = () => { void handle.remove(); };
    });

    return () => {
      cancelled = true;
      removeStateListener?.();
      removeBackListener?.();
    };
  }, [career, activeSlotIndex, settings.autosave, screen, section, refreshSlots]);

  // Mirror body data-state when outside MatchView
  useEffect(() => {
    if (screen !== 'match') {
      document.body.dataset.state = screen === 'title' ? 'title' : 'playing';
    }
  }, [screen]);

  // Support ?autostart=1 and ?autostart=match query hooks
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('autostart');
    if (mode !== '1' && mode !== 'match') return;

    const last = getLastSlotIndex();
    let loaded = last !== null ? loadCareerFromSlot(last) : null;
    const slot = last !== null ? last : 0;
    if (!loaded) {
      loaded = createQuickDemoCareer(slot);
      saveCareerToSlot(loaded, slot);
      setSaveSlots(getSaveSlotsMeta());
      setLastSlotIndex(slot);
    }
    setActiveSlotIndex(slot);

    if (mode === 'match') {
      const nextFx = getNextUserFixture(loaded);
      if (nextFx) {
        if (nextFx.date > loaded.currentDate) {
          const adv = advanceToNextFixture(loaded, 60);
          loaded = adv.state;
        }
        const readyFx = getNextUserFixture(loaded);
        setCareer(loaded);
        if (readyFx) {
          setActiveFixtureId(readyFx.id);
          setScreen('match');
          return;
        }
      }
    }
    setCareer(loaded);
    setScreen('dashboard');
  }, []);

  const handleUpdateSettings = useCallback((next: GraphicsSettings) => {
    setSettings(next);
  }, []);

  const handleContinue = useCallback(() => {
    if (lastSlotIndex === null) return;
    const loaded = loadCareerFromSlot(lastSlotIndex);
    if (!loaded) return;
    setCareer(loaded);
    setActiveSlotIndex(lastSlotIndex);
    setSection('home');
    setScreen('dashboard');
    refreshSlots();
  }, [lastSlotIndex, refreshSlots]);

  const handleCreateCareer = useCallback(
    (manager: ManagerProfile, clubId: string, careerSettings: CareerSettings) => {
      const slot = findFirstEmptySlot();
      if (slot < 0) {
        window.alert('All four career slots are occupied. Delete a saved career before starting a new one.');
        return;
      }
      const created = createNewCareer(manager, clubId, careerSettings, slot);
      saveCareerToSlot(created, slot);
      setCareer(created);
      setActiveSlotIndex(slot);
      setSection('home');
      setScreen('dashboard');
      refreshSlots();
      showToast(`Welcome to ${created.clubs[created.userClubId].name}, ${manager.name}.`);
    },
    [refreshSlots, showToast]
  );

  const handleLoadSlot = useCallback(
    (slotIndex: number) => {
      const loaded = loadCareerFromSlot(slotIndex);
      if (!loaded) return;
      setCareer(loaded);
      setActiveSlotIndex(slotIndex);
      setSection('home');
      setScreen('dashboard');
      refreshSlots();
      showToast(`Loaded ${loaded.clubs[loaded.userClubId].name} (Slot ${slotIndex + 1}).`);
    },
    [refreshSlots, showToast]
  );

  const handleSaveSlot = useCallback(
    (slotIndex: number) => {
      if (!career) return;
      const ok = saveCareerToSlot(career, slotIndex);
      setActiveSlotIndex(slotIndex);
      refreshSlots();
      showToast(ok ? `Saved career to Slot ${slotIndex + 1}.` : 'Could not save (storage quota exceeded).');
    },
    [career, refreshSlots, showToast]
  );

  const handleDeleteSlot = useCallback(
    (slotIndex: number) => {
      deleteCareerSlot(slotIndex);
      refreshSlots();
      showToast(`Deleted Slot ${slotIndex + 1}.`);
    },
    [refreshSlots, showToast]
  );

  const handleAdvanceDay = useCallback(() => {
    if (!career) return;
    const res = advanceOneDay(career);
    setCareer(res.state);
    persistIfAuto(res.state);
    if (res.pausedReason) showToast(res.pausedReason);
  }, [career, persistIfAuto, showToast]);

  const handleAdvanceDays = useCallback(
    (days: number) => {
      if (!career) return;
      let cur = career;
      let reason: string | undefined;
      for (let i = 0; i < days; i++) {
        const res = advanceOneDay(cur);
        cur = res.state;
        if (res.pausedForMatch || res.pausedReason) {
          reason = res.pausedReason;
          break;
        }
      }
      setCareer(cur);
      persistIfAuto(cur);
      if (reason) showToast(reason);
    },
    [career, persistIfAuto, showToast]
  );

  const handleAdvanceToNextFixture = useCallback(() => {
    if (!career) return;
    const nextFx = getNextUserFixture(career);
    if (!nextFx) {
      handleAdvanceDay();
      return;
    }
    if (nextFx.date === career.currentDate) {
      showToast('Matchday is today. Select MATCHDAY to enter the stadium.');
      return;
    }
    const res = advanceToNextFixture(career, 60);
    setCareer(res.state);
    persistIfAuto(res.state);
    if (res.pausedReason) showToast(res.pausedReason);
  }, [career, handleAdvanceDay, persistIfAuto, showToast]);

  const handleSimulateToDate = useCallback(
    (isoDate: string) => {
      if (!career || isoDate <= career.currentDate) return;
      let cur = career;
      let reason: string | undefined;
      let safety = 0;
      while (cur.currentDate < isoDate && safety < 120) {
        const res = advanceOneDay(cur);
        cur = res.state;
        safety++;
        if (res.pausedForMatch || res.pausedReason) {
          reason = res.pausedReason;
          break;
        }
      }
      setCareer(cur);
      persistIfAuto(cur);
      showToast(reason ?? `Simulated to ${cur.currentDate}.`);
    },
    [career, persistIfAuto, showToast]
  );

  const handlePlayMatchday = useCallback(() => {
    if (!career) return;
    let cur = career;
    let nextFx = getNextUserFixture(cur);
    if (!nextFx) {
      const rolled = advanceOneDay(cur);
      cur = rolled.state;
      setCareer(cur);
      persistIfAuto(cur);
      if (rolled.pausedReason) showToast(rolled.pausedReason);
      return;
    }
    if (nextFx.date > cur.currentDate) {
      const adv = advanceToNextFixture(cur, 60);
      cur = adv.state;
      nextFx = getNextUserFixture(cur);
      setCareer(cur);
      persistIfAuto(cur);
    }
    if (nextFx) {
      setActiveFixtureId(nextFx.id);
      setScreen('match');
    }
  }, [career, persistIfAuto, showToast]);

  const handleMatchComplete = useCallback(
    (result: MatchResult) => {
      if (!career || !activeFixtureId) return;
      const fx = career.fixtures.find((f) => f.id === activeFixtureId);
      const next = applyMatchResult(career, activeFixtureId, result);
      setCareer(next);
      setActiveFixtureId(null);
      setSection(next.manager.sacked ? 'manager' : 'home');
      setScreen('dashboard');
      persistIfAuto(next);
      if (fx) {
        const hc = next.clubs[fx.homeClubId];
        const ac = next.clubs[fx.awayClubId];
        showToast(`Full-Time: ${hc?.shortName ?? ''} ${result.homeGoals} - ${result.awayGoals} ${ac?.shortName ?? ''}`);
      }
    },
    [career, activeFixtureId, persistIfAuto, showToast]
  );

  const handleUpdatePlayer = useCallback((playerId: string, patch: Partial<Player>) => {
    setCareer((prev) => {
      if (!prev || !prev.players[playerId]) return prev;
      return {
        ...prev,
        players: { ...prev.players, [playerId]: { ...prev.players[playerId], ...patch } },
      };
    });
  }, []);

  const handleSetCaptain = useCallback(
    (playerId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const club = prev.clubs[prev.userClubId];
        const p = prev.players[playerId];
        if (!club || !p) return prev;
        showToast(`${p.name} named club captain.`);
        return {
          ...prev,
          clubs: { ...prev.clubs, [club.id]: { ...club, roles: { ...club.roles, captainId: playerId } } },
        };
      });
    },
    [showToast]
  );

  const handleSaveTactics = useCallback(
    (tactics: TeamTactics, lineupIds: string[], roles?: SetPieceRoles) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const club = prev.clubs[prev.userClubId];
        const updatedClub = recalcClubRatings(
          { ...club, tactics, lineupIds, roles: roles ?? club.roles },
          prev.players
        );
        return { ...prev, clubs: { ...prev.clubs, [club.id]: updatedClub } };
      });
    },
    []
  );

  const handleAutoPick = useCallback(
    (formation: FormationId) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const club = prev.clubs[prev.userClubId];
        const squad = Object.values(prev.players).filter((p) => p.clubId === club.id);
        const lineupIds = autoPickLineup(squad, formation);
        const updatedClub = recalcClubRatings(
          { ...club, tactics: { ...club.tactics, formation }, lineupIds },
          prev.players
        );
        return { ...prev, clubs: { ...prev.clubs, [club.id]: updatedClub } };
      });
      showToast(`Auto-picked best XI for ${formation}.`);
    },
    [showToast]
  );

  const handleCompleteDeal = useCallback(
    (offer: TransferOffer) => {
      if (!career) return;
      const withOffer: CareerState = { ...career, transferOffers: [offer, ...career.transferOffers] };
      const next = completeTransfer(withOffer, offer);
      const p = next.players[offer.playerId];
      setCareer(next);
      persistIfAuto(next);
      if (p) showToast(`Signed ${p.name} (${offer.fee > 0 ? formatMoney(offer.fee) : 'Free'}).`);
    },
    [career, persistIfAuto, showToast]
  );

  const handleToggleShortlist = useCallback((playerId: string) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const exists = prev.shortlistIds.includes(playerId);
      return {
        ...prev,
        shortlistIds: exists
          ? prev.shortlistIds.filter((id) => id !== playerId)
          : [...prev.shortlistIds, playerId],
      };
    });
  }, []);

  const handleAcceptIncoming = useCallback(
    (offerId: string) => {
      if (!career) return;
      const offer = career.transferOffers.find((o) => o.id === offerId);
      if (!offer) return;
      const next = completeTransfer(career, offer);
      setCareer(next);
      persistIfAuto(next);
      showToast(`Accepted incoming offer of ${formatMoney(offer.fee)}.`);
    },
    [career, persistIfAuto, showToast]
  );

  const handleRejectIncoming = useCallback(
    (offerId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          transferOffers: prev.transferOffers.map((o) =>
            o.id === offerId ? { ...o, status: 'rejected' } : o
          ),
        };
      });
      showToast('Incoming transfer offer rejected.');
    },
    [showToast]
  );

  const handleLaunchMission = useCallback(
    (scoutId: string, region: ScoutRegion, focus: ScoutMission['focus']) => {
      setCareer((prev) => (prev ? launchScoutMission(prev, scoutId, region, focus) : prev));
      showToast(`Scout assigned to ${region} (${focus}).`);
    },
    [showToast]
  );

  const handlePromoteYouth = useCallback(
    (youthId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const yp = prev.youthAcademy.find((y) => y.id === youthId);
        const next = promoteYouthPlayer(prev, youthId);
        if (yp) showToast(`Promoted ${yp.name} to the senior squad.`);
        return next;
      });
    },
    [showToast]
  );

  const handleUpdateYouthFocus = useCallback((youthId: string, focus: TrainingCategory) => {
    setCareer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        youthAcademy: prev.youthAcademy.map((y) => (y.id === youthId ? { ...y, trainingFocus: focus } : y)),
      };
    });
  }, []);

  const handleSignYouthContract = useCallback(
    (youthId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          youthAcademy: prev.youthAcademy.map((y) => (y.id === youthId ? { ...y, contractSigned: true } : y)),
        };
      });
      showToast('Youth scholarship contract signed.');
    },
    [showToast]
  );

  const handleRunYouthTournament = useCallback(() => {
    setCareer((prev) => {
      if (!prev) return prev;
      const res = runYouthTournament(prev);
      showToast(res.summary);
      return res.state;
    });
  }, [showToast]);

  const handleRunTraining = useCallback(
    (category: TrainingCategory) => {
      setCareer((prev) => {
        if (!prev || prev.trainingCompletedToday) return prev;
        const res = runTrainingSession(prev, category);
        showToast(res.summary);
        return res.state;
      });
    },
    [showToast]
  );

  const handleHireStaff = useCallback(
    (staffId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const target = prev.availableStaff.find((s) => s.id === staffId);
        if (!target) return prev;
        showToast(`Hired ${target.name} as ${target.role}.`);
        return {
          ...prev,
          staff: [...prev.staff, { ...target, hired: true }],
          availableStaff: prev.availableStaff.filter((s) => s.id !== staffId),
        };
      });
    },
    [showToast]
  );

  const handleFireStaff = useCallback(
    (staffId: string) => {
      setCareer((prev) => {
        if (!prev) return prev;
        const target = prev.staff.find((s) => s.id === staffId);
        if (!target) return prev;
        showToast(`Released ${target.name} (${target.role}).`);
        return {
          ...prev,
          staff: prev.staff.filter((s) => s.id !== staffId),
          availableStaff: [{ ...target, hired: false }, ...prev.availableStaff],
        };
      });
    },
    [showToast]
  );

  const handleRequestBudget = useCallback(() => {
    setCareer((prev) => {
      if (!prev) return prev;
      const club = prev.clubs[prev.userClubId];
      if (prev.manager.approval < 70) return prev;
      const grant = Math.max(2_500_000, Math.round((club.transferBudget * 0.18) / 100_000) * 100_000);
      showToast(`Board approved an extra ${formatMoney(grant)} in transfer funds.`);
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...club, transferBudget: club.transferBudget + grant },
        },
      };
    });
  }, [showToast]);

  const handleUpdateBudgetSplit = useCallback((ratio: number) => {
    setCareer((prev) => {
      if (!prev) return prev;
      const club = prev.clubs[prev.userClubId];
      const pool = club.transferBudget + club.wageBudget * 52;
      const transferBudget = Math.max(0, Math.round((pool * ratio) / 100_000) * 100_000);
      const wageBudget = Math.max(25_000, Math.round(((pool * (1 - ratio)) / 52) / 1000) * 1000);
      return {
        ...prev,
        budgetSplitRatio: ratio,
        clubs: { ...prev.clubs, [club.id]: { ...club, transferBudget, wageBudget } },
      };
    });
  }, []);

  const handleMarkMessageRead = useCallback((id: string) => {
    setCareer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        inbox: prev.inbox.map((m) => (m.id === id ? { ...m, read: true } : m)),
      };
    });
  }, []);

  const handleResolveInboxChoice = useCallback(
    (messageId: string, choiceId: string) => {
      if (!career) return;
      const next = resolveInboxChoice(career, messageId, choiceId);
      setCareer(next);
      persistIfAuto(next);
      showToast('Response sent.');
    },
    [career, persistIfAuto, showToast]
  );

  const handleAcceptJobOffer = useCallback(
    (offerId: string) => {
      if (!career) return;
      const offer = career.jobOffers.find((j) => j.id === offerId);
      const next = acceptJobOffer(career, offerId);
      setCareer(next);
      persistIfAuto(next);
      if (offer) showToast(`Appointed at ${offer.clubName}.`);
    },
    [career, persistIfAuto, showToast]
  );

  const handleBrowseJobs = useCallback(() => {
    setCareer((prev) => {
      if (!prev) return prev;
      const clone: CareerState = { ...prev, jobOffers: [...prev.jobOffers], seed: prev.seed + 17 };
      generateJobOffers(clone, true);
      showToast(`Found ${clone.jobOffers.length} active managerial approach${clone.jobOffers.length === 1 ? '' : 'es'}.`);
      return clone;
    });
  }, [showToast]);

  const handleReturnToMenu = useCallback(() => {
    if (career && settings.autosave) {
      saveCareerToSlot(career, activeSlotIndex);
      refreshSlots();
    }
    setScreen('title');
  }, [career, settings.autosave, activeSlotIndex, refreshSlots]);

  if (screen === 'title') {
    return (
      <TitleScreen
        saveSlots={saveSlots}
        lastSlotIndex={lastSlotIndex}
        settings={settings}
        onContinue={handleContinue}
        onNewCareer={() => setScreen('new_career')}
        onLoadSlot={handleLoadSlot}
        onDeleteSlot={handleDeleteSlot}
        onUpdateSettings={handleUpdateSettings}
      />
    );
  }

  if (screen === 'new_career') {
    return <NewCareerWizard onBack={() => setScreen('title')} onCreate={handleCreateCareer} />;
  }

  if (screen === 'match' && career && activeFixtureId) {
    const fixture = career.fixtures.find((f) => f.id === activeFixtureId);
    const homeClub = fixture ? career.clubs[fixture.homeClubId] : null;
    const awayClub = fixture ? career.clubs[fixture.awayClubId] : null;
    if (fixture && homeClub && awayClub) {
      const userSide: 'home' | 'away' =
        fixture.homeClubId === career.userClubId || fixture.homeClubId === career.userNationalTeamId
          ? 'home'
          : 'away';
      return (
        <MatchView
          key={fixture.id}
          fixture={fixture}
          homeClub={homeClub}
          awayClub={awayClub}
          allPlayers={career.players}
          userSide={userSide}
          difficulty={career.settings.difficulty}
          settings={settings}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onComplete={handleMatchComplete}
          onExit={() => {
            setActiveFixtureId(null);
            setScreen('dashboard');
          }}
        />
      );
    }
  }

  if (!career) {
    return (
      <TitleScreen
        saveSlots={saveSlots}
        lastSlotIndex={lastSlotIndex}
        settings={settings}
        onContinue={handleContinue}
        onNewCareer={() => setScreen('new_career')}
        onLoadSlot={handleLoadSlot}
        onDeleteSlot={handleDeleteSlot}
        onUpdateSettings={handleUpdateSettings}
      />
    );
  }

  return (
    <DashboardShell
      career={career}
      section={section}
      onSelectSection={setSection}
      onAdvanceDay={handleAdvanceDay}
      onPlayMatchday={handlePlayMatchday}
      toast={toast}
    >
      {section === 'home' && (
        <HomeView
          career={career}
          onNavigate={setSection}
          onPlayMatchday={handlePlayMatchday}
          onAdvanceToMatch={handleAdvanceToNextFixture}
        />
      )}
      {section === 'squad' && (
        <SquadView
          career={career}
          onUpdatePlayer={handleUpdatePlayer}
          onSetCaptain={handleSetCaptain}
          onPromoteYouth={handlePromoteYouth}
        />
      )}
      {(section === 'tactics' || section === 'team') && (
        <TacticsView
          career={career}
          mode={section}
          onSaveTactics={handleSaveTactics}
          onAutoPick={handleAutoPick}
        />
      )}
      {section === 'transfers' && (
        <TransfersView
          career={career}
          onCompleteDeal={handleCompleteDeal}
          onToggleShortlist={handleToggleShortlist}
          onAcceptIncoming={handleAcceptIncoming}
          onRejectIncoming={handleRejectIncoming}
        />
      )}
      {(section === 'scouting' || section === 'academy') && (
        <ScoutingAcademyView
          career={career}
          mode={section}
          onLaunchMission={handleLaunchMission}
          onPromoteYouth={handlePromoteYouth}
          onUpdateYouthFocus={handleUpdateYouthFocus}
          onRunYouthTournament={handleRunYouthTournament}
          onSignYouthContract={handleSignYouthContract}
          onToggleShortlist={handleToggleShortlist}
        />
      )}
      {section === 'training' && (
        <TrainingView
          career={career}
          onUpdateSchedule={(trainingSchedule) => setCareer((p) => (p ? { ...p, trainingSchedule } : p))}
          onRunSession={handleRunTraining}
          onUpdatePlayerPlan={(id, developmentPlan) => handleUpdatePlayer(id, { developmentPlan })}
        />
      )}
      {section === 'competitions' && <CompetitionsView career={career} />}
      {section === 'calendar' && (
        <CalendarView
          career={career}
          onAdvanceDays={handleAdvanceDays}
          onAdvanceToNextFixture={handleAdvanceToNextFixture}
          onSimulateToDate={handleSimulateToDate}
          onPlayMatchday={handlePlayMatchday}
        />
      )}
      {(section === 'club' || section === 'finances') && (
        <ClubFinancesView
          career={career}
          mode={section}
          onHireStaff={handleHireStaff}
          onFireStaff={handleFireStaff}
          onRequestBudget={handleRequestBudget}
          onUpdateBudgetSplit={handleUpdateBudgetSplit}
        />
      )}
      {(section === 'manager' || section === 'news' || section === 'inbox') && (
        <CareerNewsInboxView
          career={career}
          mode={section}
          onMarkMessageRead={handleMarkMessageRead}
          onResolveInboxChoice={handleResolveInboxChoice}
          onAcceptJobOffer={handleAcceptJobOffer}
          onBrowseJobs={handleBrowseJobs}
        />
      )}
      {section === 'settings' && (
        <SettingsView
          settings={settings}
          saveSlots={saveSlots}
          activeSlotIndex={activeSlotIndex}
          onUpdateSettings={handleUpdateSettings}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onReturnToMenu={handleReturnToMenu}
        />
      )}
    </DashboardShell>
  );
}
