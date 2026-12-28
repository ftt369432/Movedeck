import { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, CloudDownload, CloudUpload, KeyRound, LogOut, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  deleteCloudAccountData,
  getCurrentUser,
  getSupabaseClient,
  isSupabaseConfigured,
  pullVaultFromCloud,
  pushVaultToCloud,
  sendMagicLink,
  sendPasswordReset,
  signInWithPassword,
  signOutCloud,
  signUpWithPassword,
  updateUserPassword,
  verifyEmailOtp,
} from '../services/supabaseSync';
import { useWorkoutStore } from '../store/useWorkoutStore';

interface CloudAccountCardProps {
  forcePasswordReset?: boolean;
  onPasswordResetComplete?: () => void;
}

export function CloudAccountCard({ forcePasswordReset, onPasswordResetComplete }: CloudAccountCardProps = {}) {
  const { workouts, schedule, palette, isPro, importBackup, setPalette, setProStatus } = useWorkoutStore();
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(Boolean(forcePasswordReset));
  const [newPassword, setNewPassword] = useState('');
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (forcePasswordReset) {
      setShowNewPassword(true);
      setStatus('Recovery link verified! Enter your new password below and click Save New Password.');
    }
  }, [forcePasswordReset]);

  useEffect(() => {
    void getCurrentUser().then(setUser);
    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((ev, session) => {
      setUser(session?.user ?? null);
      if (ev === 'PASSWORD_RECOVERY') {
        setShowNewPassword(true);
        setStatus('Enter your new password below to finish resetting.');
      }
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
        const cloud = await pullVaultFromCloud().catch(() => null);
        if (cloud && cloud.workouts.length > 0) {
          importBackup(cloud.workouts, cloud.schedule);
          if (cloud.palette) setPalette(cloud.palette);
          if (typeof cloud.isPro === 'boolean') setProStatus(cloud.isPro);
          setStatus(`Signed in! Loaded ${cloud.workouts.length} workouts from your Cloud account.`);
        } else {
          await pushVaultToCloud({ workouts, schedule, palette, isPro });
          setStatus('Signed in! Your workouts & routine are now auto-syncing to Cloud.');
        }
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
      setShowOtpBox(true);
      setStatus(`Sent to ${email.trim()}! Enter the 6-digit code below (best on phone apps) or tap the email link.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send Email Code / Magic Link.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || otpCode.trim().length < 6) {
      setErrorMsg('Enter your email and the 6-digit code from your inbox.');
      return;
    }
    setBusy(true);
    setStatus('');
    setErrorMsg('');
    try {
      const u = await verifyEmailOtp(email, otpCode);
      setUser(u);
      setOtpCode('');
      setShowOtpBox(false);
      const cloud = await pullVaultFromCloud().catch(() => null);
      if (cloud && cloud.workouts.length > 0) {
        importBackup(cloud.workouts, cloud.schedule);
        if (cloud.palette) setPalette(cloud.palette);
        if (typeof cloud.isPro === 'boolean') setProStatus(cloud.isPro);
        setStatus(`Signed in! Loaded ${cloud.workouts.length} workouts from your Cloud account.`);
      } else {
        await pushVaultToCloud({ workouts, schedule, palette, isPro });
        setStatus('Signed in right inside the app! Your workouts are now auto-syncing.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired code. Tap Send Email Code again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setErrorMsg('Type your email address above first, then tap Reset Password.');
      return;
    }
    setBusy(true);
    setStatus('');
    setErrorMsg('');
    try {
      await sendPasswordReset(email);
      setStatus(`Password reset link sent to ${email.trim()}! Check your inbox.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await updateUserPassword(newPassword.trim());
      setNewPassword('');
      setShowNewPassword(false);
      if (
        window.location.hash.includes('type=recovery') ||
        window.location.search.includes('type=recovery') ||
        window.location.search.includes('reset=1')
      ) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      onPasswordResetComplete?.();
      setStatus('Password updated! You can sign in with your new password anytime.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update password.');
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
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message?: unknown }).message || 'Cloud sync failed.')
            : 'Cloud sync failed.';
      setErrorMsg(msg);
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
              onClick={() => setShowNewPassword((v) => !v)}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-sky-500" /> Change Password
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
          {showNewPassword && (
            <form onSubmit={handleSaveNewPassword} className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (6+ chars)"
                className="flex-1 px-3.5 py-2.5 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-steel-shimmer px-4 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer"
              >
                Save New Password
              </button>
            </form>
          )}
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
                Email Me a 6-Digit Code / Link
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handlePasswordReset}
                className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                Reset Password
              </button>
            </div>
          </form>

          {showOtpBox ? (
            <form onSubmit={handleVerifyOtp} className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit email code (stays in app)"
                className="flex-1 px-3.5 py-2.5 rounded-2xl border text-sm font-mono tracking-widest outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-steel-shimmer px-4 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                Verify Code &amp; Sign In
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowOtpBox(true)}
              className="text-xs font-bold text-sky-500 hover:underline cursor-pointer"
            >
              Already have a 6-digit email code? Enter it here
            </button>
          )}
        </div>
      )}

      {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}
      {status && <p className="text-xs font-bold text-emerald-500">{status}</p>}
    </section>
  );
}
