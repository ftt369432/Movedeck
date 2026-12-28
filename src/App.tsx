import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Dumbbell,
  Heart,
  Link2,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useWorkoutStore } from './store/useWorkoutStore';
import { fetchServerEntitlement, getCurrentUser, getSupabaseClient, isMasterAdminEmail, pullVaultFromCloud, pushVaultToCloud } from './services/supabaseSync';
import { WORKOUT_CATEGORIES } from './services/workoutCategorizer';
import { PLATFORM_LABELS } from './services/workoutParser';
import type { ActiveTab, SocialPlatform, WorkoutCategory } from './types/workout';
import { ClipWorkoutModal } from './components/ClipWorkoutModal';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { PLAN_CONFIG } from './config/plans';
import { WorkoutCard } from './components/WorkoutCard';
import { WorkoutDetailView } from './components/WorkoutDetailView';
import { WeeklyCalendarView } from './components/WeeklyCalendarView';
import { SettingsView } from './components/SettingsView';

export function App() {
  const {
    theme,
    palette,
    isPro,
    largeTextMode,
    activeTab,
    selectedWorkoutId,
    workouts,
    schedule,
    toggleTheme,
    setProStatus,
    setActiveTab,
    selectWorkout,
    toggleFavorite,
  } = useWorkoutStore();

  const [quickLink, setQuickLink] = useState('');
  const [clipperOpen, setClipperOpen] = useState(false);
  const [clipperManual, setClipperManual] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | null>(null);
  const [clipperUrl, setClipperUrl] = useState('');
  const [clipperCaption, setClipperCaption] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<WorkoutCategory | 'ALL' | 'FAVORITES'>('ALL');
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'ALL'>('ALL');
  const [creatorFilter, setCreatorFilter] = useState<string>('ALL');
  const [accountLabel, setAccountLabel] = useState<string>('Sign In');
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [passwordRecoveryPending, setPasswordRecoveryPending] = useState<boolean>(() => {
    const h = window.location.hash || '';
    const q = window.location.search || '';
    return h.includes('type=recovery') || q.includes('type=recovery') || q.includes('reset=1');
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, selectedWorkoutId]);

  useEffect(() => {
    const mergeAndHydrateCloud = async (userId: string) => {
      try {
        const data = await pullVaultFromCloud();
        if (data && data.workouts.length > 0) {
          const state = useWorkoutStore.getState();
          const localCustom = state.workouts.filter((w) => !w.id.startsWith('wo-sample-'));
          const localSampleIds = new Set(state.workouts.filter((w) => w.id.startsWith('wo-sample-')).map((w) => w.id));
          if (localCustom.length === 0) {
            state.importBackup(data.workouts, data.schedule);
          } else {
            const byId = new Map(data.workouts.map((w) => [w.id, w]));
            for (const lw of localCustom) {
              if (!byId.has(lw.id)) byId.set(lw.id, lw);
            }
            const mergedWorkouts = Array.from(byId.values());
            const mergedScheduleById = new Map(data.schedule.map((s) => [s.id, s]));
            for (const ls of state.schedule) {
              if (!localSampleIds.has(ls.workoutId) && !mergedScheduleById.has(ls.id)) {
                mergedScheduleById.set(ls.id, ls);
              }
            }
            state.importBackup(mergedWorkouts, Array.from(mergedScheduleById.values()));
          }
          if (data.palette) state.setPalette(data.palette);
        }
      } catch (err) {
        console.warn('[FormVault] Initial cloud pull failed:', err);
      } finally {
        setHydratedUserId(userId);
      }
    };

    const syncAccount = async () => {
      const user = await getCurrentUser();
      setSignedInUserId(user?.id ?? null);
      if (!user) {
        setHydratedUserId(null);
        setAccountLabel('Sign In');
        return;
      }
      if (isMasterAdminEmail(user.email)) {
        setProStatus(true);
        setAccountLabel('Admin');
      } else {
        const ent = await fetchServerEntitlement('/api/entitlement');
        if (ent?.enforced) {
          setProStatus(ent.isPro);
          if (ent.accessTier === 'admin') setAccountLabel('Admin');
          else if (ent.accessTier === 'vip') setAccountLabel('VIP');
          else if (ent.isPro) setAccountLabel('Pro');
          else setAccountLabel(user.email?.split('@')[0] || 'Account');
        } else {
          setAccountLabel(user.email?.split('@')[0] || 'Account');
        }
      }
      await mergeAndHydrateCloud(user.id);
    };
    if (passwordRecoveryPending) {
      setActiveTab('settings');
    }
    void syncAccount();
    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryPending(true);
        setActiveTab('settings');
      }
      if (ev === 'SIGNED_IN' && session?.user) {
        setSignedInUserId(session.user.id);
        void mergeAndHydrateCloud(session.user.id);
      }
      if (ev === 'SIGNED_OUT') {
        setSignedInUserId(null);
        setHydratedUserId(null);
      }
      void syncAccount();
    });
    return () => {
      sub?.data.subscription.unsubscribe();
    };
  }, [setProStatus, setActiveTab, passwordRecoveryPending]);

  // Automatic debounced Cloud Sync whenever signed in AND after initial cloud pull completes
  useEffect(() => {
    if (!signedInUserId || hydratedUserId !== signedInUserId) return;
    const timer = window.setTimeout(() => {
      void pushVaultToCloud({ workouts, schedule, palette, isPro }).catch((err) => {
        console.warn('[FormVault] Auto-sync push failed:', err);
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [signedInUserId, hydratedUserId, workouts, schedule, palette, isPro]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('large-text-mode', largeTextMode);
    root.dataset.palette = palette || 'blue';
  }, [theme, palette, largeTextMode]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('url') || '';
    const sharedText = params.get('text') || '';
    if (sharedUrl || sharedText) {
      const m = (sharedUrl || sharedText).match(/https?:\/\/[^\s]+/i);
      setClipperUrl(m ? m[0] : sharedUrl || sharedText);
      setClipperCaption(sharedText);
      setClipperOpen(true);
      window.history.replaceState({}, '', '/');
    }
  }, []);

  const selectedWorkout = useMemo(
    () => workouts.find((w) => w.id === selectedWorkoutId) || null,
    [workouts, selectedWorkoutId]
  );

  const creatorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const w of workouts) {
      const c = (w.creator || w.sourceSite || '').trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [workouts]);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workouts.filter((w) => {
      if (categoryFilter === 'FAVORITES' && !w.isFavorite) return false;
      if (categoryFilter !== 'ALL' && categoryFilter !== 'FAVORITES' && w.category !== categoryFilter) return false;
      if (platformFilter !== 'ALL' && w.platform !== platformFilter) return false;
      if (creatorFilter !== 'ALL' && (w.creator || w.sourceSite || '').trim() !== creatorFilter) return false;
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        w.creator.toLowerCase().includes(q) ||
        w.equipment.toLowerCase().includes(q) ||
        w.exercises.some((e) => e.name.toLowerCase().includes(q))
      );
    });
  }, [workouts, searchQuery, categoryFilter, platformFilter, creatorFilter]);

  const openClipper = (url = '', manual = false) => {
    if (!isPro && workouts.length >= PLAN_CONFIG.freeWorkoutLimit) {
      setPaywallReason(`You reached the ${PLAN_CONFIG.freeWorkoutLimit}-workout Free limit. Upgrade to Pro for unlimited workouts!`);
      return;
    }
    setClipperManual(manual);
    setClipperUrl(url);
    setClipperCaption('');
    setClipperOpen(true);
  };

  const navItems: { id: ActiveTab; label: string; icon: typeof Dumbbell; badge?: number }[] = [
    { id: 'workouts', label: 'Workouts', icon: Dumbbell, badge: workouts.length },
    { id: 'calendar', label: 'Routine', icon: Calendar, badge: schedule.length },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <div className="max-w-6xl mx-auto sculpted-tray rounded-3xl px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('workouts');
              selectWorkout(null);
            }}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img src="/icon.svg" alt="FormVault" className="w-9 h-9 rounded-xl shadow-md" />
            <div className="text-left">
              <div className="font-extrabold text-lg leading-none tracking-tight">FormVault</div>
              <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Workout Puller &amp; Routine Planner
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && !selectedWorkout;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-2 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                    active ? 'btn-steel-shimmer' : 'hover:bg-sky-500/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {item.badge !== undefined && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-white/25' : 'bg-sky-500/15 text-sky-500'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                selectWorkout(null);
                setActiveTab('settings');
              }}
              className="btn-platinum px-3 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Sign in or manage your account"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{accountLabel}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="btn-platinum w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <button
              type="button"
              onClick={() => openClipper('', true)}
              className="btn-platinum px-3.5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              title="Create your own custom workout"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">My Workout</span>
            </button>
            <button
              type="button"
              onClick={() => openClipper('', false)}
              className="btn-steel-shimmer px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Pull Workout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 pt-5 pb-24">
        {selectedWorkout ? (
          <WorkoutDetailView workout={selectedWorkout} onBack={() => selectWorkout(null)} />
        ) : activeTab === 'calendar' ? (
          <WeeklyCalendarView />
        ) : activeTab === 'settings' ? (
          <SettingsView
            forcePasswordReset={passwordRecoveryPending}
            onPasswordResetComplete={() => setPasswordRecoveryPending(false)}
          />
        ) : (
          <div className="space-y-6">
            <section className="sculpted-tray rounded-3xl p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    Paste Any Workout Link — Pulls Photos, Moves &amp; Builds Your Routine
                  </h1>
                  <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Instagram Reels, TikTok, YouTube, Facebook &amp; fitness blogs — auto-categorized with permanent video links.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-Photos &amp; Routine
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  openClipper(quickLink.trim());
                  setQuickLink('');
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <div className="relative flex-1">
                  <Link2 className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-sky-500" />
                  <input
                    type="text"
                    value={quickLink}
                    onChange={(e) => setQuickLink(e.target.value)}
                    placeholder="Paste workout link from Instagram, TikTok, YouTube, or website..."
                    className="w-full pl-12 pr-4 py-4 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-steel-shimmer px-7 py-4 rounded-2xl font-extrabold text-base cursor-pointer shrink-0"
                >
                  Pull Workout &rarr;
                </button>
              </form>
            </section>

            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search workouts, exercises, creator, or equipment..."
                    className="w-full pl-11 pr-4 py-3 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <select
                  value={creatorFilter}
                  onChange={(e) => setCreatorFilter(e.target.value)}
                  aria-label="Filter by creator"
                  className="px-4 py-3 rounded-2xl border text-sm font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="ALL">All Creators ({creatorOptions.length})</option>
                  {creatorOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | 'ALL')}
                  aria-label="Filter by platform"
                  className="px-4 py-3 rounded-2xl border text-sm font-bold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="ALL">All Platforms</option>
                  {(Object.keys(PLATFORM_LABELS) as SocialPlatform[]).map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_LABELS[p].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 cursor-pointer ${
                    categoryFilter === 'ALL' ? 'btn-steel-shimmer' : 'btn-platinum'
                  }`}
                >
                  All ({workouts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('FAVORITES')}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer ${
                    categoryFilter === 'FAVORITES' ? 'btn-steel-shimmer' : 'btn-platinum'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                  Favorites
                </button>
                {WORKOUT_CATEGORIES.map((c) => {
                  const count = workouts.filter((w) => w.category === c.name).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setCategoryFilter(c.name)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 cursor-pointer ${
                        categoryFilter === c.name ? 'btn-steel-shimmer' : 'btn-platinum'
                      }`}
                    >
                      {c.emoji} {c.name} ({count})
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredWorkouts.map((wo) => (
                <WorkoutCard key={wo.id} workout={wo} onOpen={selectWorkout} onToggleFavorite={toggleFavorite} />
              ))}
            </div>
          </div>
        )}
      </main>

      <nav className="md:hidden fixed bottom-3 left-3 right-3 z-30 sculpted-tray rounded-3xl px-2 py-2 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id && !selectedWorkout;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-2xl text-xs font-bold cursor-pointer ${
                active ? 'text-sky-500 bg-sky-500/12' : 'opacity-75'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {clipperOpen && (
        <ClipWorkoutModal
          initialUrl={clipperUrl}
          initialCaption={clipperCaption}
          startManual={clipperManual}
          onClose={() => setClipperOpen(false)}
          onSaved={(id) => {
            setClipperOpen(false);
            selectWorkout(id);
          }}
        />
      )}
      {paywallReason && (
        <ProUpgradeModal
          reason={paywallReason}
          onClose={() => setPaywallReason(null)}
          onUnlockPreview={() => {
            setProStatus(true);
            setPaywallReason(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
