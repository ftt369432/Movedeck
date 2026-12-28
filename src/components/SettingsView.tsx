import { useRef, useState } from 'react';
import { BookOpen, Check, Crown, Download, ExternalLink, Eye, Lock, Moon, Palette, Smartphone, Sparkles, Sun, Upload } from 'lucide-react';
import type { ColorPalette } from '../types/workout';
import { PLAN_CONFIG } from '../config/plans';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { ProUpgradeModal } from './ProUpgradeModal';
import { CloudAccountCard } from './CloudAccountCard';

const PALETTES: { id: ColorPalette; label: string; swatch: string; isPro?: boolean }[] = [
  { id: 'blue', label: 'Steel Blue', swatch: 'linear-gradient(135deg, #1E3A5F, #0284C7, #00D2FF)' },
  { id: 'pink', label: 'Rose Pink', swatch: 'linear-gradient(135deg, #9D174D, #EC4899, #F472B6)', isPro: true },
  { id: 'green', label: 'Emerald', swatch: 'linear-gradient(135deg, #065F46, #10B981, #34D399)', isPro: true },
  { id: 'purple', label: 'Lavender', swatch: 'linear-gradient(135deg, #4C1D95, #8B5CF6, #C084FC)', isPro: true },
  { id: 'sunset', label: 'Sunset', swatch: 'linear-gradient(135deg, #9A3412, #F97316, #FB923C)', isPro: true },
  { id: 'gold', label: 'Gold', swatch: 'linear-gradient(135deg, #78350F, #D97706, #FBBF24)', isPro: true },
];

interface SettingsViewProps {
  forcePasswordReset?: boolean;
  onPasswordResetComplete?: () => void;
}

export function SettingsView({ forcePasswordReset, onPasswordResetComplete }: SettingsViewProps = {}) {
  const {
    theme,
    palette,
    isPro,
    largeTextMode,
    workouts,
    schedule,
    toggleTheme,
    setPalette,
    setProStatus,
    toggleLargeText,
    importBackup,
  } = useWorkoutStore();

  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

  const handlePaletteClick = (p: (typeof PALETTES)[number]) => {
    if (p.isPro && !isPro) {
      setUpgradeReason(`${p.label} is a FormVault Pro color theme.`);
      return;
    }
    setPalette(p.id);
  };

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify({ app: 'FormVault', version: '1.0.0', workouts, schedule }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `formvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed.workouts)) {
        importBackup(parsed.workouts, Array.isArray(parsed.schedule) ? parsed.schedule : []);
        setMsg(`Restored ${parsed.workouts.length} workouts!`);
      } else {
        setMsg('Not a valid FormVault backup file.');
      }
    } catch {
      setMsg('Could not read that file.');
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">Settings &amp; Phone Setup</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Personalize your colors, reading size, and FormVault plan
        </p>
      </div>

      {/* Pro Membership Card */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-500 mb-1">
            <Crown className="w-4 h-4" />
            {isPro ? 'FormVault Pro Active' : 'Free Plan'}
          </div>
          <div className="font-extrabold text-lg">
            {isPro ? 'All Themes & Unlimited Workouts Unlocked' : `${workouts.length} / ${PLAN_CONFIG.freeWorkoutLimit} Free Workouts Used`}
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {isPro
              ? 'Thank you for supporting FormVault!'
              : `Upgrade to Pro (${PLAN_CONFIG.yearlyPrice}) for unlimited workouts, photo galleries & all 6 themes.`}
          </p>
        </div>

        {isPro ? (
          <button
            type="button"
            onClick={() => setProStatus(false)}
            className="btn-platinum px-4 py-2.5 rounded-2xl font-bold text-xs cursor-pointer"
          >
            Preview Free Plan
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setUpgradeReason('Unlock unlimited workouts, multi-photo galleries, and all 6 color palettes.')}
            className="btn-steel-shimmer px-5 py-3 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            Upgrade to Pro
          </button>
        )}
      </section>

      {/* Cloud Sync & Account — Right at Top of Settings */}
      <CloudAccountCard
        forcePasswordReset={forcePasswordReset}
        onPasswordResetComplete={onPasswordResetComplete}
      />

      {/* Display & Palettes */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="w-5 h-5 text-sky-400" /> : <Sun className="w-5 h-5 text-amber-500" />}
            <div>
              <div className="font-bold">Light / Dark Mode</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Switch between bright day mode and sleek dark mode
              </div>
            </div>
          </div>
          <button type="button" onClick={toggleTheme} className="btn-platinum px-4 py-2.5 rounded-2xl font-bold text-sm cursor-pointer">
            {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              Color Palette (Works in Light &amp; Dark)
            </div>
            {!isPro && <span className="text-[11px] font-bold text-amber-500">5 Pro Themes</span>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {PALETTES.map((p) => {
              const active = (palette || 'blue') === p.id;
              const locked = Boolean(p.isPro && !isPro);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePaletteClick(p)}
                  className={`sculpted-card rounded-2xl p-2.5 flex items-center gap-2.5 cursor-pointer border-2 transition ${
                    active ? 'border-current ring-2 ring-current/20' : 'border-transparent opacity-85 hover:opacity-100'
                  }`}
                  style={active ? { color: 'var(--accent-primary)' } : undefined}
                >
                  <span
                    className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-white shadow-sm"
                    style={{ background: p.swatch }}
                  >
                    {active ? <Check className="w-4 h-4 stroke-[3]" /> : locked ? <Lock className="w-3.5 h-3.5" /> : null}
                  </span>
                  <span className="font-bold text-xs" style={{ color: 'var(--text-primary)' }}>
                    {p.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-3">
            <Eye className="w-5 h-5 text-emerald-500" />
            <div>
              <div className="font-bold">Extra-Large Text Mode</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Bigger letters for hands-free gym &amp; living room viewing
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLargeText}
            className={`px-4 py-2.5 rounded-2xl font-bold text-sm cursor-pointer ${
              largeTextMode ? 'btn-steel-shimmer' : 'btn-platinum'
            }`}
          >
            {largeTextMode ? 'Large Text: ON' : 'Turn On'}
          </button>
        </div>
      </section>

      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-2">
        <div className="flex items-center gap-2 font-extrabold text-lg">
          <Smartphone className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          Share Straight From Instagram, TikTok &amp; YouTube
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Add FormVault to your phone Home Screen, then tap <strong>Share &rarr; FormVault</strong> on any workout video or post. FormVault extracts the photos, moves, and reps, auto-sorts the category, and lets you assign it to any day in your Weekly Routine Planner.
        </p>
      </section>

      {/* Companion Suite Cross-Promotion */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="font-extrabold text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-sky-500" />
            More From the Deck Suite
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-500">
            Companion Apps
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="https://savordeck-app.netlify.app"
            target="_blank"
            rel="noopener noreferrer"
            className="sculpted-card rounded-2xl p-4 flex items-start justify-between gap-3 hover:ring-2 hover:ring-sky-500/40 transition"
          >
            <div className="space-y-1">
              <div className="font-extrabold text-sm flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-emerald-500" />
                SavorDeck (Recipes)
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Pair your workouts with 1-tap recipe clipping, digital cookbooks &amp; grocery lists.
              </p>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0 opacity-60 mt-0.5" />
          </a>

          <a
            href="https://sutraflow.us/apps"
            target="_blank"
            rel="noopener noreferrer"
            className="sculpted-card rounded-2xl p-4 flex items-start justify-between gap-3 hover:ring-2 hover:ring-sky-500/40 transition"
          >
            <div className="space-y-1">
              <div className="font-extrabold text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                SutraFlow Smart Sync
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Connect FormVault + SavorDeck to smart rules, voice onboarding &amp; AI calendar sync.
              </p>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0 opacity-60 mt-0.5" />
          </a>
        </div>
      </section>

      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-3">
        <h2 className="font-extrabold text-lg">Backup &amp; Restore</h2>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleExport} className="btn-steel-shimmer px-5 py-3 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer">
            <Download className="w-4 h-4" />
            Save Backup
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-platinum px-5 py-3 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" />
            Restore Backup
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
        </div>
        {msg && <p className="text-sm font-semibold text-emerald-500">{msg}</p>}
      </section>

      {upgradeReason && (
        <ProUpgradeModal
          reason={upgradeReason}
          onClose={() => setUpgradeReason(null)}
          onUnlockPreview={() => {
            setProStatus(true);
            setUpgradeReason(null);
          }}
        />
      )}
    </div>
  );
}
