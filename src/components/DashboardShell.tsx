import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Award,
  Building2,
  Calendar,
  ClipboardList,
  Compass,
  Dumbbell,
  FastForward,
  GraduationCap,
  Home,
  Mail,
  Menu,
  Newspaper,
  Play,
  Settings,
  SlidersHorizontal,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getNextUserFixture } from '../engine/careerSim';
import { formatDateShort, formatMoney } from '../engine/storage';
import type { CareerState, DashboardSection } from '../types/game';
import { ClubCrest } from './ClubCrest';
import { ManagerAvatar } from './ManagerAvatar';

interface DashboardShellProps {
  career: CareerState;
  section: DashboardSection;
  onSelectSection: (s: DashboardSection) => void;
  onAdvanceDay: () => void;
  onPlayMatchday: () => void;
  toast: string | null;
  children: ReactNode;
}

interface NavItem {
  id: DashboardSection;
  label: string;
  icon: typeof Home;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Club Hub',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'squad', label: 'Squad', icon: Users },
      { id: 'tactics', label: 'Tactics', icon: SlidersHorizontal },
      { id: 'team', label: 'Team Management', icon: ClipboardList },
      { id: 'training', label: 'Training', icon: Dumbbell },
    ],
  },
  {
    title: 'Recruitment',
    items: [
      { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
      { id: 'scouting', label: 'Scouting', icon: Compass },
      { id: 'academy', label: 'Youth Academy', icon: GraduationCap },
    ],
  },
  {
    title: 'Season',
    items: [
      { id: 'competitions', label: 'Competitions', icon: Trophy },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'club', label: 'Club', icon: Building2 },
      { id: 'finances', label: 'Finances', icon: Wallet },
      { id: 'manager', label: 'Manager Career', icon: Award },
    ],
  },
  {
    title: 'Comms',
    items: [
      { id: 'news', label: 'News', icon: Newspaper },
      { id: 'inbox', label: 'Inbox', icon: Mail },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function DashboardShell({
  career,
  section,
  onSelectSection,
  onAdvanceDay,
  onPlayMatchday,
  toast,
  children,
}: DashboardShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hideRotateHint, setHideRotateHint] = useState(false);
  const club = career.clubs[career.userClubId];
  const nextFixture = getNextUserFixture(career);
  const nextHome = nextFixture ? career.clubs[nextFixture.homeClubId] : null;
  const nextAway = nextFixture ? career.clubs[nextFixture.awayClubId] : null;
  const isMatchToday = nextFixture?.date === career.currentDate;
  const unreadCount = career.inbox.filter((m) => !m.read).length;

  const renderNav = (expandedMobile: boolean) => (
    <div
      className={`flex flex-col h-full bg-[#0C1017] border-r border-white/10 shrink-0 ${
        expandedMobile ? 'w-[244px]' : 'w-[64px] lg:w-[234px]'
      }`}
    >
      {/* Club Brand Header */}
      <div
        className={`flex items-center border-b border-white/10 shrink-0 ${
          expandedMobile ? 'gap-3 px-4 py-3.5' : 'justify-center lg:justify-start lg:gap-3 px-2 lg:px-4 py-3.5'
        }`}
        style={{
          background: `linear-gradient(135deg, ${club.primaryColor}22 0%, rgba(12,16,23,0) 70%)`,
        }}
      >
        <ClubCrest
          primary={club.primaryColor}
          secondary={club.secondaryColor}
          accent={club.accentColor}
          pattern={club.crestPattern}
          shortName={club.shortName}
          size={36}
        />
        <div className={expandedMobile ? 'min-w-0' : 'hidden lg:block min-w-0'}>
          <div className="font-display italic text-[16px] font-extrabold uppercase tracking-wide text-white leading-tight truncate">
            {club.name}
          </div>
          <div className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400 truncate">
            {career.seasonLabel} · OVR {club.overallRating}
          </div>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav aria-label="Career sections" className="flex-1 overflow-y-auto py-2">
        {NAV_GROUPS.map((group, gIdx) => (
          <div
            key={group.title}
            className={gIdx > 0 ? 'mt-2 pt-2 border-t border-white/[0.06]' : ''}
          >
            <div
              className={`px-4 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 ${
                expandedMobile ? 'block' : 'hidden lg:block'
              }`}
            >
              {group.title}
            </div>
            <div className="space-y-px">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => {
                      onSelectSection(item.id);
                      setDrawerOpen(false);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`relative w-full flex items-center transition-colors whitespace-nowrap text-[13px] font-medium ${
                      expandedMobile
                        ? 'justify-between gap-2.5 px-4 py-2'
                        : 'justify-center lg:justify-between lg:gap-2.5 px-2 lg:px-4 py-2'
                    } ${
                      active
                        ? 'bg-[#10B981]/14 text-white border-r-2 border-[#10B981]'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border-r-2 border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-[#14D392]' : 'text-slate-500'}`}
                        strokeWidth={1.75}
                      />
                      <span className={expandedMobile ? 'truncate' : 'hidden lg:inline truncate'}>
                        {item.label}
                      </span>
                    </span>
                    {item.id === 'inbox' && unreadCount > 0 && (
                      <span
                        className={`font-mono-num text-[11px] font-bold text-[#14D392] shrink-0 ${
                          expandedMobile
                            ? ''
                            : 'hidden lg:inline'
                        }`}
                      >
                        {unreadCount}
                      </span>
                    )}
                    {!expandedMobile && item.id === 'inbox' && unreadCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="lg:hidden absolute top-1.5 right-2.5 w-1.5 h-1.5 bg-[#14D392]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Manager Footer Profile */}
      <button
        type="button"
        onClick={() => {
          onSelectSection('manager');
          setDrawerOpen(false);
        }}
        title={`${career.manager.name} · Budget ${formatMoney(club.transferBudget)}`}
        className={`flex items-center border-t border-white/10 bg-[#090C12] hover:bg-[#121722] transition-colors text-left shrink-0 ${
          expandedMobile ? 'gap-2.5 px-3.5 py-2.5' : 'justify-center lg:justify-start lg:gap-2.5 px-2 lg:px-3.5 py-2.5'
        }`}
      >
        <ManagerAvatar appearance={career.manager.appearance} size={34} />
        <div className={expandedMobile ? 'min-w-0 flex-1' : 'hidden lg:block min-w-0 flex-1'}>
          <div className="text-xs font-semibold text-white truncate">{career.manager.name}</div>
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num mt-0.5">
            <span className="text-[#14D392]">{formatMoney(club.transferBudget)}</span>
            <span className="text-[#D4AF37]">APP {career.manager.approval}</span>
          </div>
        </div>
      </button>
    </div>
  );

  return (
    <div className="flex w-screen h-screen bg-[#07090D] text-slate-100 overflow-hidden">
      {/* Persistent Desktop / Landscape Tablet Rail */}
      <aside className="hidden md:flex h-full">{renderNav(false)}</aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden bg-black/75">
          {renderNav(true)}
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 flex items-start justify-end p-4 text-white"
          >
            <X className="w-6 h-6" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Compact Portrait Hint on very narrow phones */}
        {!hideRotateHint && (
          <div className="flex sm:hidden items-center justify-between px-3 py-1 bg-[#121722] border-b border-white/10 text-[11px] text-slate-300">
            <span>Rotate to landscape for the best touchline view.</span>
            <button
              type="button"
              onClick={() => setHideRotateHint(true)}
              className="text-slate-400 hover:text-white ml-2 uppercase tracking-wider text-[10px] font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Single-Row 3-Zone Top Broadcast Bar */}
        <header className="flex items-center justify-between gap-3 px-3 sm:px-5 lg:px-6 h-12 sm:h-[52px] bg-[#0C1017] border-b border-white/10 shrink-0">
          {/* Zone 1: Section Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 text-slate-300 hover:text-white"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <span className="font-display italic text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-white whitespace-nowrap truncate">
              {ALL_NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Dashboard'}
            </span>
          </div>

          {/* Zone 2: Date & Next Fixture Snippet */}
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-400 whitespace-nowrap min-w-0">
            <span className="font-mono-num text-slate-100 font-medium">{formatDateShort(career.currentDate)}</span>
            {nextFixture && nextHome && nextAway && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="flex items-center gap-1.5 min-w-0">
                  <ClubCrest
                    primary={nextHome.primaryColor}
                    secondary={nextHome.secondaryColor}
                    shortName={nextHome.shortName}
                    size={16}
                  />
                  <span className="font-display font-bold tracking-wider text-slate-100 text-sm">
                    {nextHome.shortName}
                  </span>
                  <span className="text-[10px] text-[#D4AF37] font-bold">v</span>
                  <span className="font-display font-bold tracking-wider text-slate-100 text-sm">
                    {nextAway.shortName}
                  </span>
                  <ClubCrest
                    primary={nextAway.primaryColor}
                    secondary={nextAway.secondaryColor}
                    shortName={nextAway.shortName}
                    size={16}
                  />
                  <span className="hidden xl:inline text-slate-400 truncate max-w-[180px] ml-1">
                    · {nextFixture.competitionName}
                  </span>
                </span>
              </>
            )}
          </div>

          {/* Zone 3: Advance & Matchday CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {isMatchToday ? (
              <button
                type="button"
                onClick={onPlayMatchday}
                className="fd-btn-primary fd-cut-r flex items-center gap-2 px-4 py-1.5 font-display italic uppercase text-base tracking-wider whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                <span>Matchday</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onAdvanceDay}
                  className="fd-btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-xs uppercase tracking-wider whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5 text-slate-300" strokeWidth={1.75} />
                  <span>Advance</span>
                </button>
                {nextFixture && (
                  <button
                    type="button"
                    onClick={onPlayMatchday}
                    className="fd-btn-primary fd-cut-r flex items-center gap-1.5 px-3.5 py-1.5 font-display italic uppercase text-base tracking-wider whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
                    <span>Matchday</span>
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 overflow-y-auto fd-stage-bg px-3 sm:px-5 lg:px-6 py-4">
          {children}
        </main>
      </div>

      {/* Sharp Bottom-Right Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fd-banner-enter fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#121722] border border-[#10B981]/55 text-slate-100 text-xs sm:text-sm rounded-[2px] shadow-2xl max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
