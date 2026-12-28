import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  GitCompareArrows,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  PenTool,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { BootstrapPayload, Fixture } from '../shared/types';
import { api } from './lib/api';
import {
  auth,
  listSavedPredictions,
  removeSavedPrediction,
  savePredictionSnapshot,
  signInWithGoogle,
  signOutUser,
  type SavedPredictionDoc,
} from './lib/firebase';
import { pageTransition } from './lib/motion';
import { cn, formatTimestamp, getClubEnergyAccent } from './lib/utils';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CinematicIntro } from './components/CinematicIntro';
import { MatchCentreModal } from './components/MatchCentreModal';
import { ClubCrest } from './components/ClubCrest';
import { DashboardPage } from './pages/DashboardPage';
import { FixturesPage } from './pages/FixturesPage';
import { PredictionCentrePage } from './pages/PredictionCentrePage';
import { StandingsPage } from './pages/StandingsPage';
import { TeamsPage } from './pages/TeamsPage';
import { ComparisonPage } from './pages/ComparisonPage';
import { HistoryPage } from './pages/HistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { TacticsBoardPage } from './pages/TacticsBoardPage';
import { StarPlayersPage } from './pages/StarPlayersPage';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { decodeSharedBoardFromHash, type SharedBoardPayload } from './lib/tacticsShare';

type ViewId =
  | 'dashboard'
  | 'fixtures'
  | 'predictions'
  | 'players'
  | 'tactics'
  | 'standings'
  | 'teams'
  | 'comparison'
  | 'history'
  | 'analytics';

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'players', label: 'Stars & XI', icon: Sparkles },
  { id: 'fixtures', label: 'Fixtures', icon: Calendar },
  { id: 'predictions', label: 'Predictions', icon: Target },
  { id: 'tactics', label: 'Tactics 3D', icon: PenTool },
  { id: 'standings', label: 'Table', icon: Trophy },
  { id: 'teams', label: 'Clubs', icon: Shield },
  { id: 'comparison', label: 'Compare', icon: GitCompareArrows },
  { id: 'history', label: 'History', icon: History },
  { id: 'analytics', label: 'Lab & Elo', icon: BarChart3 },
];

const FAVORITE_CLUB_STORAGE_KEY = 'pitchiq_favorite_club_id';

function AppContent() {
  const [view, setView] = useState<ViewId>('dashboard');
  const [sharedBoard, setSharedBoard] = useState<SharedBoardPayload | null>(null);

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  // Favorite Club pin persisted in localStorage
  const [favoriteClubId, setFavoriteClubId] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_CLUB_STORAGE_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });
  const [clubMenuOpen, setClubMenuOpen] = useState(false);
  const clubMenuRef = useRef<HTMLDivElement>(null);

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('epl_intro_seen');
    } catch {
      return false;
    }
  });

  const [selectedFixture, setSelectedFixture] = useState<Fixture | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  // Firebase Auth & Saved Predictions
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [savedPredictions, setSavedPredictions] = useState<SavedPredictionDoc[]>([]);
  const [savingFixtureId, setSavingFixtureId] = useState<number | null>(null);

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3400);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getBootstrap();
      setBootstrap(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to the live EPL data feed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Close Favorite Club menu on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (clubMenuRef.current && !clubMenuRef.current.contains(e.target as Node)) {
        setClubMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Auto-load shared Tactics Board links (#board=...) and skip intro animation
  useEffect(() => {
    const checkHash = () => {
      const parsed = decodeSharedBoardFromHash(window.location.hash);
      if (parsed) {
        setSharedBoard(parsed);
        setShowIntro(false);
        setView('tactics');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setSavedPredictions([]);
      return;
    }
    listSavedPredictions(user.uid)
      .then(setSavedPredictions)
      .catch((err) => {
        console.error('Saved predictions load failed:', err);
      });
  }, [authReady, user]);

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
    try {
      sessionStorage.setItem('epl_intro_seen', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSetFavoriteClub = useCallback(
    (teamId: number | null) => {
      setFavoriteClubId(teamId);
      setClubMenuOpen(false);
      try {
        if (teamId) localStorage.setItem(FAVORITE_CLUB_STORAGE_KEY, String(teamId));
        else localStorage.removeItem(FAVORITE_CLUB_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      if (teamId && bootstrap) {
        const club = bootstrap.teams.find((t) => t.id === teamId);
        if (club) showToast(`Pinned ${club.name} as your favorite club.`);
      } else {
        showToast('Cleared favorite club pin.');
      }
    },
    [bootstrap, showToast],
  );

  const handleSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      await api.syncLiveFeed();
      const fresh = await api.getBootstrap();
      setBootstrap(fresh);
      showToast('Live Premier League data and model forecasts refreshed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Data refresh failed.', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [showToast]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in. Your saved predictions now sync to your account.');
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
      showToast('Sign-in was not completed.', 'error');
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setSavedPredictions([]);
    showToast('Signed out.');
  }, [showToast]);

  const handleSaveToggle = useCallback(
    async (fixture: Fixture) => {
      if (!user) {
        await handleSignIn();
        return;
      }
      const existing = savedPredictions.find((p) => p.fixtureId === fixture.id);
      setSavingFixtureId(fixture.id);
      try {
        if (existing) {
          await removeSavedPrediction(existing.id);
          setSavedPredictions((prev) => prev.filter((p) => p.id !== existing.id));
          showToast(`Removed ${fixture.homeShortName} vs ${fixture.awayShortName} from saved picks.`);
        } else {
          const doc = await savePredictionSnapshot(user.uid, fixture);
          setSavedPredictions((prev) => [doc, ...prev]);
          showToast(`Saved ${fixture.homeShortName} vs ${fixture.awayShortName} forecast.`);
        }
      } catch (err) {
        console.error(err);
        showToast('Could not update saved prediction.', 'error');
      } finally {
        setSavingFixtureId(null);
      }
    },
    [user, savedPredictions, handleSignIn, showToast],
  );

  const handleDeleteSaved = useCallback(
    async (docId: string) => {
      try {
        await removeSavedPrediction(docId);
        setSavedPredictions((prev) => prev.filter((p) => p.id !== docId));
        showToast('Saved prediction removed.');
      } catch (err) {
        console.error(err);
        showToast('Unable to remove saved prediction.', 'error');
      }
    },
    [showToast],
  );

  const handleOpenTeam = useCallback((teamId: number) => {
    setSelectedFixture(null);
    setSelectedTeamId(teamId);
    setView('teams');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigate = useCallback((nextView: string) => {
    setView(nextView as ViewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const favoriteClub = useMemo(
    () => (favoriteClubId && bootstrap ? bootstrap.teams.find((t) => t.id === favoriteClubId) ?? null : null),
    [favoriteClubId, bootstrap],
  );

  const favoriteAccent = favoriteClub
    ? getClubEnergyAccent(favoriteClub.primaryColor, favoriteClub.secondaryColor)
    : '#047857';

  const sortedTeams = useMemo(
    () => (bootstrap ? [...bootstrap.teams].sort((a, b) => a.name.localeCompare(b.name)) : []),
    [bootstrap],
  );

  const selectedHomeTeam =
    selectedFixture && bootstrap
      ? bootstrap.teams.find((t) => t.id === selectedFixture.homeTeamId) ?? null
      : null;
  const selectedAwayTeam =
    selectedFixture && bootstrap
      ? bootstrap.teams.find((t) => t.id === selectedFixture.awayTeamId) ?? null
      : null;

  return (
    <div className="relative flex min-h-screen flex-col text-slate-900">
      <AmbientBackdrop />
      {showIntro && bootstrap && (
        <CinematicIntro
          seasonLabel={bootstrap.meta.seasonLabel}
          currentMatchweek={bootstrap.meta.currentMatchweek}
          onComplete={handleCompleteIntro}
        />
      )}

      {/* Two-Tier Stadium Broadcast Command Bar */}
      <header
        className={cn(
          'sticky top-0 z-30 transition-shadow duration-300',
          isScrolled ? 'shadow-[0_10px_28px_-14px_rgba(9,21,38,0.34)]' : 'shadow-sm',
        )}
      >
        {/* Top club-colored hairline with crisp sweep animation on club switch */}
        <div className="relative h-[3px] w-full overflow-hidden bg-[#091526]">
          <motion.div
            key={favoriteAccent}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left"
            style={{ backgroundColor: favoriteAccent }}
          />
        </div>

        {/* Tier 1: Crisp Broadcast Primary Navigation Bar */}
        <div
          className={cn(
            'border-b border-[#CBD5E1] transition-colors duration-200',
            isScrolled ? 'bg-white/92 backdrop-blur-md' : 'bg-white',
          )}
        >
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleNavigate('dashboard')}
              className="group flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap"
            >
              <span
                className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-[#091526] ring-1 ring-[#091526]/10 transition-transform duration-200 group-hover:ring-[#10B981]/60"
              >
                <img
                  src="/src/assets/images/pitchiq_logo_mark_1798480637426.jpg"
                  alt="PitchIQ logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </span>
              <span className="font-display text-2xl font-extrabold tracking-tight text-[#0A1628]">
                Pitch<span style={{ color: favoriteAccent }}>IQ</span>
              </span>
            </motion.button>

            {/* Clean Editorial Underline Primary Nav */}
            <nav
              className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:justify-center"
              aria-label="Primary navigation"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={cn(
                      'group relative inline-flex h-14 items-center gap-1.5 px-2.5 text-xs font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 sm:px-3',
                      active
                        ? 'text-[#0A1628]'
                        : 'text-slate-500 hover:text-[#0A1628]',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="topnav-active-tint"
                        className="absolute inset-x-1 bottom-[3px] top-2 z-0 rounded-t-md bg-[#EEF2F7]/85"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      />
                    )}
                    <Icon
                      className={cn(
                        'relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                        active ? 'scale-105' : 'group-hover:-translate-y-[1px]',
                      )}
                      style={active ? { color: favoriteAccent } : undefined}
                    />
                    <span className="relative z-10">{item.label}</span>
                    {active && (
                      <motion.span
                        layoutId="topnav-active-bar"
                        className="absolute bottom-0 left-1.5 right-1.5 z-10 h-[3px] rounded-t-full"
                        style={{ backgroundColor: favoriteAccent }}
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              {/* Favorite Club Pin Switcher */}
              {bootstrap && (
                <div className="relative" ref={clubMenuRef}>
                  <button
                    type="button"
                    onClick={() => setClubMenuOpen((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                      favoriteClub
                        ? 'border-slate-300 bg-slate-50 text-[#0A1628] hover:bg-slate-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-[#0A1628]',
                    )}
                    title="Pin your favorite Premier League club"
                  >
                    {favoriteClub ? (
                      <>
                        <ClubCrest
                          src={favoriteClub.crestUrl}
                          name={favoriteClub.name}
                          shortName={favoriteClub.shortName}
                          color={favoriteAccent}
                          size="xs"
                        />
                        <span className="hidden font-mono text-[11px] sm:inline">
                          {favoriteClub.shortName}
                        </span>
                      </>
                    ) : (
                      <>
                        <Star className="h-3.5 w-3.5 text-amber-500" />
                        <span className="hidden sm:inline">My Club</span>
                      </>
                    )}
                    <ChevronDown className="h-3 w-3 opacity-60" />
                  </button>

                  <AnimatePresence>
                    {clubMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                        className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-[#CBD5E1] bg-white shadow-xl"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 bg-[#F4F7FB] px-3 py-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            Pin Favorite Club
                          </span>
                          {favoriteClub && (
                            <button
                              type="button"
                              onClick={() => handleSetFavoriteClub(null)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline"
                            >
                              <X className="h-3 w-3" /> Clear
                            </button>
                          )}
                        </div>
                        <div className="grid max-h-72 grid-cols-1 divide-y divide-slate-100 overflow-y-auto">
                          {sortedTeams.map((t) => {
                            const isFav = t.id === favoriteClubId;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => handleSetFavoriteClub(t.id)}
                                className={cn(
                                  'flex items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-[#EEF2F7]',
                                  isFav && 'bg-emerald-50/70 font-bold text-[#047857]',
                                )}
                              >
                                <span className="flex items-center gap-2">
                                  <ClubCrest
                                    src={t.crestUrl}
                                    name={t.name}
                                    shortName={t.shortName}
                                    color={getClubEnergyAccent(t.primaryColor, t.secondaryColor)}
                                    size="xs"
                                  />
                                  <span className="font-semibold text-[#0A1628]">{t.name}</span>
                                </span>
                                {isFav && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSync}
                aria-label="Sync live data"
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:text-[#0A1628] disabled:opacity-50 md:inline-flex whitespace-nowrap shrink-0"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
                <span>{isSyncing ? 'Syncing…' : 'Sync'}</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1628] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#132C4A] whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Sign in</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tier 2: Sleek Midnight Navy Live Club Quick-Jump Dock */}
        {bootstrap && (
          <div className="border-b border-[#1B2E47] bg-[#0A1628]">
            <div className="mx-auto flex h-10 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex shrink-0 items-center gap-2 border-r border-white/15 pr-3">
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10B981]" />
                </span>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                  {bootstrap.meta.seasonLabel} · GW {bootstrap.meta.currentMatchweek}
                </span>
              </div>

              <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {sortedTeams.map((t) => {
                  const isFav = t.id === favoriteClubId;
                  const isSelected = view === 'teams' && selectedTeamId === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleOpenTeam(t.id)}
                      title={`${t.name}${isFav ? ' (Favorite)' : ''} — Open Club Dossier`}
                      className={cn(
                        'group relative flex h-7 shrink-0 items-center gap-1.5 rounded-md px-1.5 transition-colors hover:bg-white/12',
                        isFav && 'ring-1 ring-[#10B981]/80',
                      )}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="club-dock-active"
                          className="absolute inset-0 z-0 rounded-md bg-white/18 ring-1 ring-white/25"
                          transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                        />
                      )}
                      <span className="relative z-10 flex h-5 w-5 items-center justify-center rounded-sm bg-white/95 p-[1.5px] transition-transform duration-200 group-hover:scale-110">
                        <img
                          src={t.crestUrl}
                          alt={t.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      </span>
                      <span className="relative z-10 hidden font-mono text-[10px] font-semibold text-white/75 transition-colors group-hover:text-white xl:inline">
                        {t.shortName}
                      </span>
                      {isFav && (
                        <Star className="relative z-10 h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {favoriteClub ? (
                <button
                  type="button"
                  onClick={() => handleOpenTeam(favoriteClub.id)}
                  className="hidden shrink-0 items-center gap-1.5 border-l border-white/15 pl-3 font-mono text-[10px] font-bold text-[#10B981] hover:text-white md:inline-flex whitespace-nowrap"
                >
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {favoriteClub.name}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setClubMenuOpen(true)}
                  className="hidden shrink-0 items-center gap-1 border-l border-white/15 pl-3 font-mono text-[10px] font-semibold text-white/65 hover:text-[#10B981] md:inline-flex whitespace-nowrap"
                >
                  <Star className="h-3 w-3" /> Pin Club
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {loading ? (
            <div className="space-y-6">
              <div className="pl-royal-banner h-72 animate-pulse rounded-2xl opacity-80" />
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="surface-card h-28 animate-pulse rounded-2xl" />
                ))}
              </div>
            </div>
          ) : error || !bootstrap ? (
            <div className="surface-card flex flex-col items-center justify-center rounded-2xl p-12 text-center">
              <h1 className="font-display text-3xl font-bold text-slate-900">Live Data Unavailable</h1>
              <p className="mt-2 max-w-md text-sm text-slate-600">
                {error || 'Unable to load the current Premier League dataset.'}
              </p>
              <button
                type="button"
                onClick={() => void loadBootstrap()}
                className="mt-5 rounded-lg bg-[#0A1628] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#132C4A]"
              >
                Retry connection
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                variants={pageTransition}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {view === 'dashboard' && (
                  <DashboardPage
                    data={bootstrap}
                    isSyncing={isSyncing}
                    onSync={handleSync}
                    onSelectFixture={setSelectedFixture}
                    onSelectTeam={handleOpenTeam}
                    onNavigate={handleNavigate}
                  />
                )}
                {view === 'fixtures' && (
                  <FixturesPage
                    teams={bootstrap.teams}
                    currentMatchweek={bootstrap.meta.currentMatchweek}
                    onSelectFixture={setSelectedFixture}
                  />
                )}
                {view === 'predictions' && (
                  <PredictionCentrePage onSelectFixture={setSelectedFixture} />
                )}
                {view === 'players' && (
                  <StarPlayersPage
                    teams={bootstrap.teams}
                    onSelectTeam={handleOpenTeam}
                    onNotify={showToast}
                  />
                )}
                {view === 'tactics' && (
                  <TacticsBoardPage
                    teams={bootstrap.teams}
                    isSignedIn={Boolean(user)}
                    userId={user?.uid ?? null}
                    initialClubId={selectedTeamId ?? favoriteClubId}
                    initialSharedBoard={sharedBoard}
                    onConsumeSharedBoard={() => setSharedBoard(null)}
                    onSignIn={handleSignIn}
                    onNotify={showToast}
                  />
                )}
                {view === 'standings' && (
                  <StandingsPage
                    standings={bootstrap.standings}
                    seasonLabel={bootstrap.meta.seasonLabel}
                    onSelectTeam={handleOpenTeam}
                  />
                )}
                {view === 'teams' && (
                  <TeamsPage
                    teams={bootstrap.teams}
                    standings={bootstrap.standings}
                    selectedTeamId={selectedTeamId ?? favoriteClubId}
                    onSelectTeam={setSelectedTeamId}
                    onSelectFixture={setSelectedFixture}
                    onOpenTacticsBoard={(id) => {
                      setSelectedTeamId(id);
                      setView('tactics');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}
                {view === 'comparison' && (
                  <ComparisonPage teams={bootstrap.teams} standings={bootstrap.standings} />
                )}
                {view === 'history' && (
                  <HistoryPage
                    savedPredictions={savedPredictions}
                    isSignedIn={Boolean(user)}
                    onSignIn={handleSignIn}
                    onDeleteSaved={handleDeleteSaved}
                  />
                )}
                {view === 'analytics' && <AnalyticsPage teams={bootstrap.teams} />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Clean Editorial Footer */}
        <footer className="border-t border-[#CBD5E1] bg-white px-4 py-5 text-xs text-slate-600 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <img
                src="/src/assets/images/pitchiq_logo_mark_1798480637426.jpg"
                alt="PitchIQ"
                referrerPolicy="no-referrer"
                className="h-5 w-5 rounded object-cover"
              />
              <span>
                <strong className="font-display text-sm font-extrabold text-[#0A1628]">
                  Pitch<span className="text-[#047857]">IQ</span>
                </strong>{' '}
                · Football Analytics, Star Players, Team of the Season XI, 3D Tactics &amp; Match Forecasting
              </span>
            </span>
            <span>
              Data sources: Official Premier League feed &amp; OpenFootball archive
              {bootstrap ? ` · Updated ${formatTimestamp(bootstrap.meta.lastUpdated)}` : ''}
            </span>
          </div>
        </footer>
      </div>

      {/* Global Match Centre Modal */}
      <MatchCentreModal
        fixture={selectedFixture}
        homeTeam={selectedHomeTeam}
        awayTeam={selectedAwayTeam}
        isSaved={Boolean(
          selectedFixture && savedPredictions.some((p) => p.fixtureId === selectedFixture.id),
        )}
        isSaving={Boolean(selectedFixture && savingFixtureId === selectedFixture.id)}
        isSignedIn={Boolean(user)}
        onSaveToggle={handleSaveToggle}
        onClose={() => setSelectedFixture(null)}
        onOpenTeam={handleOpenTeam}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className={cn(
              'fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-3 text-xs font-semibold shadow-lg',
              toast.tone === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-[#047857]/30 bg-[#0A1628] text-white',
            )}
            role="status"
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppContent />
      </MotionConfig>
    </ErrorBoundary>
  );
}
