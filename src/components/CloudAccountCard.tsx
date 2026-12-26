import { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, CloudDownload, CloudUpload, LogOut, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  deleteCloudAccountData,
  getCurrentUser,
  getSupabaseClient,
  isSupabaseConfigured,
  pullVaultFromCloud,
  pushVaultToCloud,
  sendMagicLink,
  signInWithPassword,
  signOutCloud,
  signUpWithPassword,
} from '../services/supabaseSync';
import { useWorkoutStore } from '../store/useWorkoutStore';

export function CloudAccountCard() {
  const { workouts, schedule, palette, isPro, importBackup, setPalette, setProStatus } = useWorkoutStore();
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    void getCurrentUser().then(setUser);
    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((_ev, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email and a password (at least 6 characters).');
      return;
    }
    setBusy(true);
    setStatus('');
    setErrorMsg('');
    try {
      if (authMode === 'signup') {
        const u = await signUpWithPassword(email, password);
        setUser(u);
        if (u) {
          await pushVaultToCloud({ workouts, schedule, palette, isPro });
          setStatus('Account created & your workouts are now saved to Cloud!');
        } else {
          setStatus('Account created! Check your inbox to confirm your email, then sign in.');
        }
      } else {
        const u = await signInWithPassword(email, password);
        setUser(u);
        await pushVaultToCloud({ workouts, schedule, palette, isPro });
        setStatus('Signed in! Your workouts & routine are now auto-syncing to Cloud.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed. Please double-check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      setErrorMsg('Type your email address above first, then tap Send Magic Link.');
      return;
    }
    setBusy(true);
    setStatus('');
    setErrorMsg('');
    try {
      await sendMagicLink(email);
      setStatus(`Magic Link sent to ${email.trim()}! Click the link in your email to sign in & auto-save.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send Magic Link.');
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await pushVaultToCloud({ workouts, schedule, palette, isPro });
      setStatus(`Saved ${workouts.length} workouts & ${schedule.length} routine slots to Cloud!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cloud sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const data = await pullVaultFromCloud();
      if (data) {
        importBackup(data.workouts, data.schedule);
        if (data.palette) setPalette(data.palette);
        if (typeof data.isPro === 'boolean') setProStatus(data.isPro);
        setStatus(`Loaded ${data.workouts.length} workouts from Cloud.`);
      } else {
        setStatus('No cloud backup saved yet — click Save Now to upload your current workouts.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load from cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Delete your FormVault cloud data and clear local vault? This cannot be undone.')) return;
    setBusy(true);
    try {
      await deleteCloudAccountData();
      localStorage.removeItem('movedeck_vault_v1');
      window.location.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-4 border border-sky-500/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-extrabold text-lg flex items-center gap-2">
            <Cloud className="w-5 h-5 text-sky-500" />
            Cloud Sync &amp; Account
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {user
              ? 'Auto-Sync is ON — every Workout & Weekly Routine change saves to Cloud automatically.'
              : 'Sign in once to auto-save your workouts & boxing routines across all devices.'}
          </p>
        </div>
        <a
          href="/privacy.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-bold text-sky-500 inline-flex items-center gap-1"
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Privacy Policy
        </a>
      </div>

      {!configured ? (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Running in <strong>Local-First Mode</strong>. Add Cloud Sync keys to sync across devices.
        </p>
      ) : user ? (
        <div className="space-y-3">
          <div className="sculpted-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold">
              Signed in as <strong>{user.email}</strong>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Auto-Sync Active
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePush}
              className="btn-steel-shimmer px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" /> Save Now to Cloud
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handlePull}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudDownload className="w-4 h-4" /> Pull From Cloud
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void signOutCloud().then(() => setUser(null))}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteAll}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold text-rose-500 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Delete Account &amp; Data
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="inline-flex rounded-2xl p-1 bg-sky-500/10 gap-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setErrorMsg('');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                authMode === 'signin' ? 'btn-steel-shimmer' : 'opacity-75 hover:opacity-100'
              }`}
            >
              Sign In (Existing Account)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setErrorMsg('');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                authMode === 'signup' ? 'btn-steel-shimmer' : 'opacity-75 hover:opacity-100'
              }`}
            >
              Create Free Account
            </button>
          </div>

          <form onSubmit={handleSubmitPassword} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                className="px-3.5 py-3 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === 'signup' ? 'Create a password (6+ chars)' : 'Your password'}
                className="px-3.5 py-3 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={busy}
                className="btn-steel-shimmer px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60"
              >
                {authMode === 'signup' ? 'Create Account & Sync My Workouts' : 'Sign In & Auto-Sync'}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleMagicLink}
                className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Mail className="w-3.5 h-3.5 text-sky-500" />
                Or Email Me a 1-Tap Magic Link
              </button>
            </div>
          </form>
        </div>
      )}

      {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}
      {status && <p className="text-xs font-bold text-emerald-500">{status}</p>}
    </section>
  );
}
