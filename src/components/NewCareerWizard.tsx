import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { CLUB_TEMPLATES } from '../data/database';
import { formatMoney } from '../engine/storage';
import type {
  CareerSettings,
  ClubPoolCategory,
  Difficulty,
  FinancialStrictness,
  ManagerAppearance,
  ManagerProfile,
  TacticalPhilosophy,
  TransferWindowSetting,
} from '../types/game';
import { ClubCrest } from './ClubCrest';
import { CountryFlag } from './CountryFlag';
import { ManagerAvatar } from './ManagerAvatar';
import { RatingBadge } from './RatingBadge';

interface NewCareerWizardProps {
  onBack: () => void;
  onCreate: (manager: ManagerProfile, clubId: string, settings: CareerSettings) => void;
}

const SKIN_TONES = ['#F6D5B8', '#EAC096', '#D9A173', '#B87A4B', '#8D5524', '#5C3416'];
const HAIR_COLORS = ['#181412', '#2E221A', '#563D2D', '#8C6239', '#C8A165', '#94A3B8'];
const OUTFIT_COLORS = ['#1E293B', '#0F172A', '#374151', '#7F1D1D', '#064E3B', '#1E3A8A'];
const PHILOSOPHIES: TacticalPhilosophy[] = [
  'Possession',
  'Gegenpress',
  'Counterattack',
  'Wing Play',
  'Direct Football',
  'Balanced',
];
const NATIONALITIES = [
  'England',
  'Spain',
  'Germany',
  'Italy',
  'France',
  'Portugal',
  'Brazil',
  'Argentina',
  'Netherlands',
  'Nigeria',
  'Ghana',
  'Japan',
  'USA',
  'South Africa',
  'Zambia',
  'Morocco',
  'Croatia',
  'Sweden',
];
const LEAGUE_LABELS: Record<string, string> = {
  lg_premier: 'Premier League 2026/27 (England)',
  lg_championship: 'EFL Championship 2026/27 (England)',
      lg_laliga: 'La Liga 2026/27 (Spain)',
      lg_bundesliga: 'Bundesliga 2026/27 (Germany)',
      lg_seriea: 'Serie A 2026/27 (Italy)',
      lg_ligue1: 'Ligue 1 2026/27 (France)',
      lg_eredivisie: 'Eredivisie 2026/27 (Netherlands)',
      lg_primeira: 'Primeira Liga 2026/27 (Portugal)',
  lg_albion: 'Albion Premier (England)',
  lg_iberia: 'Iberia Primera (Spain)',
  lg_rhein: 'Rheinland Liga (Germany)',
  lg_azzurra: 'Azzurra Serie (Italy)',
  lg_gallia: 'Gallia Division (France)',
};

export function NewCareerWizard({ onBack, onCreate }: NewCareerWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState('Marcus');
  const [lastName, setLastName] = useState('Vance');
  const [nationality, setNationality] = useState('England');
  const [age, setAge] = useState(37);
  const [philosophy, setPhilosophy] = useState<TacticalPhilosophy>('Possession');
  const [appearance, setAppearance] = useState<ManagerAppearance>({
    skinTone: '#EAC096',
    hairStyle: 'fade',
    hairColor: '#181412',
    facialHair: 'stubble',
    outfit: 'suit',
    outfitColor: '#1E293B',
  });
  const [nameError, setNameError] = useState('');

  const [pool, setPool] = useState<ClubPoolCategory>('league');
  const [leagueFilter, setLeagueFilter] = useState('lg_premier');
  const [selectedClubId, setSelectedClubId] = useState('epl_arsenal');

  const [difficulty, setDifficulty] = useState<Difficulty>('Professional');
  const [financialStrictness, setFinancialStrictness] = useState<FinancialStrictness>('Balanced');
  const [transferWindow, setTransferWindow] = useState<TransferWindowSetting>('Open');
  const [startingSeason, setStartingSeason] = useState('2026/27');

  const visibleClubs = useMemo(() => {
    if (pool === 'league') return CLUB_TEMPLATES.filter((c) => c.category === 'league' && c.leagueId === leagueFilter);
    return CLUB_TEMPLATES.filter((c) => c.category === pool);
  }, [pool, leagueFilter]);

  const selectedClub = CLUB_TEMPLATES.find((c) => c.id === selectedClubId) ?? CLUB_TEMPLATES[0];

  const handleNext = () => {
    if (step === 1) {
      if (!firstName.trim() || !lastName.trim()) {
        setNameError('Enter both first and last name to continue.');
        return;
      }
      setNameError('');
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleSubmit = () => {
    const fn = firstName.trim();
    const ln = lastName.trim();
    if (!fn || !ln) {
      setStep(1);
      setNameError('Enter both first and last name.');
      return;
    }
    const profile: ManagerProfile = {
      firstName: fn,
      lastName: ln,
      name: `${fn} ${ln}`,
      nationality,
      age,
      philosophy,
      appearance,
      reputation: 58,
      approval: 75,
      salary: 65000,
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      trophies: [],
      awards: [],
      clubHistory: [],
    };
    onCreate(profile, selectedClub.id, {
      difficulty,
      financialStrictness,
      transferWindow,
      startingSeason,
      poolCategory: pool,
    });
  };

  return (
    <div className="flex flex-col w-screen h-screen fd-stage-bg text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-10 py-3.5 border-b border-white/10 bg-[#0C1017] shrink-0">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={step === 1 ? onBack : () => setStep((s) => (s - 1) as 1 | 2 | 3)}
            className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-slate-300 hover:text-white whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            <span>{step === 1 ? 'Main Menu' : 'Back'}</span>
          </button>
          <span aria-hidden="true" className="text-white/15">|</span>
          <h1 className="font-display italic text-2xl font-extrabold uppercase tracking-wider text-white whitespace-nowrap">
            New Manager Career
          </h1>
        </div>

        <div className="flex items-center gap-5 sm:gap-7 text-[11px] font-semibold uppercase tracking-[0.14em] overflow-x-auto">
          {[
            { n: 1, label: '01 · Manager' },
            { n: 2, label: '02 · Select Club' },
            { n: 3, label: '03 · Rules' },
          ].map((item) => (
            <button
              key={item.n}
              type="button"
              onClick={() =>
                (item.n < step || (item.n === 2 && firstName.trim() && lastName.trim())) &&
                setStep(item.n as 1 | 2 | 3)
              }
              className={`whitespace-nowrap pb-1.5 border-b-2 transition-colors ${
                step === item.n
                  ? 'border-[#10B981] text-white'
                  : item.n < step
                    ? 'border-[#10B981]/40 text-[#14D392]'
                    : 'border-transparent text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-5 sm:px-10 py-7">
        {step === 1 && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 border border-white/10 bg-[#0C1017] rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
            {/* Portrait Preview */}
            <div className="lg:col-span-4 p-6 flex flex-col items-center text-center bg-[#101520]">
              <ManagerAvatar appearance={appearance} size={160} />
              <div className="mt-4 font-display italic text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                {firstName || 'First'} {lastName || 'Last'}
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-slate-300 mt-1.5">
                <CountryFlag country={nationality} size={16} />
                <span>{nationality}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Age {age}</span>
              </div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-[#14D392] font-semibold mt-1">
                {philosophy}
              </div>

              <div className="mt-6 pt-5 border-t border-white/10 w-full space-y-4 text-left text-xs">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Skin Tone</div>
                  <div className="flex gap-2">
                    {SKIN_TONES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Skin tone ${c}`}
                        onClick={() => setAppearance((a) => ({ ...a, skinTone: c }))}
                        className={`w-7 h-7 rounded-[2px] border-2 transition-transform ${
                          appearance.skinTone === c ? 'border-[#14D392] scale-105' : 'border-white/10'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Hair Color</div>
                  <div className="flex gap-2">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Hair color ${c}`}
                        onClick={() => setAppearance((a) => ({ ...a, hairColor: c }))}
                        className={`w-7 h-7 rounded-[2px] border-2 transition-transform ${
                          appearance.hairColor === c ? 'border-[#14D392] scale-105' : 'border-white/10'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Outfit Color</div>
                  <div className="flex gap-2">
                    {OUTFIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Outfit color ${c}`}
                        onClick={() => setAppearance((a) => ({ ...a, outfitColor: c }))}
                        className={`w-7 h-7 rounded-[2px] border-2 transition-transform ${
                          appearance.outfitColor === c ? 'border-[#14D392] scale-105' : 'border-white/10'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Identity & Philosophy Form */}
            <div className="lg:col-span-8 p-6 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">First Name</span>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    maxLength={20}
                    className="fd-input px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">Last Name</span>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    maxLength={22}
                    className="fd-input px-3.5 py-2.5 text-sm"
                  />
                </label>
              </div>
              {nameError && (
                <p className="text-xs text-red-400" role="alert">
                  {nameError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">Nationality</span>
                  <select
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="fd-input px-3.5 py-2.5 text-sm"
                  >
                    {NATIONALITIES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold flex justify-between">
                    <span>Age</span>
                    <span className="font-mono-num text-[#14D392] text-sm">{age}</span>
                  </span>
                  <input
                    type="range"
                    min={26}
                    max={68}
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="mt-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-white/[0.08]">
                <label className="flex flex-col gap-1.5">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">Hair Style</span>
                  <select
                    value={appearance.hairStyle}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, hairStyle: e.target.value as ManagerAppearance['hairStyle'] }))
                    }
                    className="fd-input px-3 py-2 text-sm"
                  >
                    <option value="fade">Fade</option>
                    <option value="short">Short</option>
                    <option value="slick">Slick Back</option>
                    <option value="curly">Curly</option>
                    <option value="long">Long</option>
                    <option value="bald">Clean Shaven</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">Facial Hair</span>
                  <select
                    value={appearance.facialHair}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, facialHair: e.target.value as ManagerAppearance['facialHair'] }))
                    }
                    className="fd-input px-3 py-2 text-sm"
                  >
                    <option value="none">None</option>
                    <option value="stubble">Stubble</option>
                    <option value="beard">Full Beard</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="uppercase tracking-wider text-slate-400 font-semibold">Touchline Attire</span>
                  <select
                    value={appearance.outfit}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, outfit: e.target.value as ManagerAppearance['outfit'] }))
                    }
                    className="fd-input px-3 py-2 text-sm"
                  >
                    <option value="suit">Tailored Suit</option>
                    <option value="blazer">Blazer &amp; Turtleneck</option>
                    <option value="tracksuit">Club Tracksuit</option>
                    <option value="overcoat">Winter Overcoat</option>
                  </select>
                </label>
              </div>

              <div className="pt-2 border-t border-white/[0.08]">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2.5">
                  Preferred Tactical Philosophy
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PHILOSOPHIES.map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setPhilosophy(ph)}
                      className={`px-3.5 py-2.5 rounded-[2px] text-sm font-semibold border transition-colors text-left ${
                        philosophy === ph
                          ? 'bg-[#10B981]/16 border-[#10B981] text-white'
                          : 'bg-[#121722] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {ph}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-1 bg-[#0C1017] border border-white/10 rounded-[2px] p-1">
                  {[
                    { id: 'league', label: 'Top Leagues' },
                    { id: 'fictional', label: 'Expansion Clubs' },
                    { id: 'national', label: 'National Teams' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        const p = tab.id as ClubPoolCategory;
                        setPool(p);
                        const first = CLUB_TEMPLATES.find(
                          (c) => c.category === p && (p !== 'league' || c.leagueId === leagueFilter)
                        );
                        if (first) setSelectedClubId(first.id);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-[2px] whitespace-nowrap transition-colors ${
                        pool === tab.id ? 'bg-[#10B981] text-[#04130C]' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {pool === 'league' && (
                  <select
                    aria-label="Select league"
                    value={leagueFilter}
                    onChange={(e) => {
                      const lid = e.target.value;
                      setLeagueFilter(lid);
                      const first = CLUB_TEMPLATES.find((c) => c.category === 'league' && c.leagueId === lid);
                      if (first) setSelectedClubId(first.id);
                    }}
                    className="fd-input px-3 py-2 text-sm"
                  >
                    {Object.entries(LEAGUE_LABELS).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleClubs.map((club) => {
                  const active = club.id === selectedClub.id;
                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[2px] border text-left transition-colors ${
                        active
                          ? 'bg-[#162030] border-[#10B981]'
                          : 'bg-[#0C1017] border-white/10 hover:border-white/25 hover:bg-[#121722]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest
                          primary={club.primary}
                          secondary={club.secondary}
                          accent={club.accent}
                          pattern={club.pattern}
                          shortName={club.shortName}
                          size={42}
                        />
                        <div className="min-w-0">
                          <div className="font-display italic text-lg font-bold uppercase tracking-wide text-white truncate">
                            {club.name}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {club.city} · {club.formation} ·{' '}
                            {club.category === 'national' ? 'International' : formatMoney(club.budget * 1_000_000)}
                          </div>
                        </div>
                      </div>
                      <RatingBadge value={club.rep} size="md" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Club Dossier */}
            <aside className="lg:col-span-4 bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
              <div
                className="p-6 flex items-center gap-4 border-b border-white/10"
                style={{
                  background: `linear-gradient(135deg, ${selectedClub.primary}30 0%, rgba(12,16,23,0.95) 75%)`,
                }}
              >
                <ClubCrest
                  primary={selectedClub.primary}
                  secondary={selectedClub.secondary}
                  accent={selectedClub.accent}
                  pattern={selectedClub.pattern}
                  shortName={selectedClub.shortName}
                  size={62}
                />
                <div className="min-w-0">
                  <h2 className="font-display italic text-3xl font-extrabold uppercase tracking-wide text-white leading-tight truncate">
                    {selectedClub.name}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-slate-300 mt-1">
                    <CountryFlag country={selectedClub.country} size={15} />
                    <span className="truncate">
                      {selectedClub.city}, {selectedClub.country}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4 pb-5 border-b border-white/10 text-sm">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Reputation</div>
                    <div className="mt-1">
                      <RatingBadge value={selectedClub.rep} size="md" />
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Base Shape</div>
                    <div className="font-mono-num text-xl font-bold text-white mt-0.5">{selectedClub.formation}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Transfer Budget</div>
                    <div className="font-mono-num text-lg font-bold text-[#14D392] mt-0.5">
                      {selectedClub.category === 'national'
                        ? 'National FA'
                        : formatMoney(selectedClub.budget * 1_000_000)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Wage Budget</div>
                    <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                      {selectedClub.category === 'national' ? '—' : `${formatMoney(selectedClub.wage * 1000)}/wk`}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-300 space-y-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Home Stadium</span>
                    <span className="text-right font-medium text-white">{selectedClub.stadiumName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Capacity</span>
                    <span className="font-mono-num text-white">{selectedClub.capacity.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Board Expectation</span>
                    <span className="text-[#E5C158] font-medium">
                      {selectedClub.rep >= 88
                        ? 'Title Challenge'
                        : selectedClub.rep >= 80
                          ? 'Top 3 Finish'
                          : 'Top Half / Stability'}
                    </span>
                  </div>
                  {selectedClub.category === 'national' && (
                    <p className="pt-2 border-t border-white/10 text-emerald-300 leading-relaxed">
                      You will lead {selectedClub.name} in the World Nations Cup alongside managing Northgate Athletic in league play.
                    </p>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}

        {step === 3 && (
          <div className="max-w-3xl mx-auto bg-[#0C1017] border border-white/10 rounded-[2px] overflow-hidden">
            <div
              className="flex items-center gap-4 px-6 sm:px-8 py-5 border-b border-white/10"
              style={{
                background: `linear-gradient(120deg, ${selectedClub.primary}28 0%, rgba(12,16,23,0.96) 65%)`,
              }}
            >
              <ManagerAvatar appearance={appearance} size={58} />
              <div className="flex-1 min-w-0">
                <div className="font-display italic text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white truncate">
                  {firstName} {lastName} · {selectedClub.name}
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  {selectedClub.stadiumName} · {philosophy} · {difficulty}
                </div>
              </div>
              <ClubCrest
                primary={selectedClub.primary}
                secondary={selectedClub.secondary}
                accent={selectedClub.accent}
                pattern={selectedClub.pattern}
                shortName={selectedClub.shortName}
                size={48}
              />
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <label className="flex flex-col gap-1.5">
                <span className="uppercase tracking-wider text-slate-400 font-semibold">Match AI Difficulty</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="fd-input px-3.5 py-2.5 text-sm"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Professional">Professional</option>
                  <option value="World Class">World Class</option>
                  <option value="Legendary">Legendary</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="uppercase tracking-wider text-slate-400 font-semibold">Starting Season</span>
                <select
                  value={startingSeason}
                  onChange={(e) => setStartingSeason(e.target.value)}
                  className="fd-input px-3.5 py-2.5 text-sm"
                >
                  <option value="2026/27">2026/27</option>
                  <option value="2027/28">2027/28</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="uppercase tracking-wider text-slate-400 font-semibold">Financial Strictness</span>
                <select
                  value={financialStrictness}
                  onChange={(e) => setFinancialStrictness(e.target.value as FinancialStrictness)}
                  className="fd-input px-3.5 py-2.5 text-sm"
                >
                  <option value="Strict">Strict (72% starting budget)</option>
                  <option value="Balanced">Balanced (Standard)</option>
                  <option value="Lenient">Lenient (145% starting budget)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="uppercase tracking-wider text-slate-400 font-semibold">Transfer Window Start</span>
                <select
                  value={transferWindow}
                  onChange={(e) => setTransferWindow(e.target.value as TransferWindowSetting)}
                  className="fd-input px-3.5 py-2.5 text-sm"
                >
                  <option value="Open">First Window Open (August)</option>
                  <option value="Disabled First">Disable First Window</option>
                  <option value="Second Window">Second Window Start (January)</option>
                </select>
              </label>
            </div>
          </div>
        )}
      </main>

      {/* Footer CTA Bar */}
      <footer className="flex items-center justify-between gap-4 px-5 sm:px-10 py-3.5 border-t border-white/10 bg-[#0C1017] shrink-0">
        <div className="text-xs text-slate-400 truncate">
          {step === 1 && 'Step 1 of 3 · Customize your touchline identity'}
          {step === 2 && `Step 2 of 3 · Selected ${selectedClub.name}`}
          {step === 3 && 'Step 3 of 3 · Ready to sign contract and begin career'}
        </div>
        {step < 3 ? (
          <button
            type="button"
            onClick={handleNext}
            className="fd-btn-primary fd-cut-r flex items-center gap-2 px-6 py-2.5 font-display italic uppercase text-lg tracking-wider whitespace-nowrap"
          >
            <span>Continue</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            className="fd-btn-primary fd-cut-r flex items-center gap-2 px-6 py-2.5 font-display italic uppercase text-lg tracking-wider whitespace-nowrap"
          >
            <Check className="w-4 h-4" strokeWidth={2.25} />
            <span>Start Career</span>
          </button>
        )}
      </footer>
    </div>
  );
}
