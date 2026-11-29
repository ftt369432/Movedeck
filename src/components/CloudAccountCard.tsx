import { useEffect, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  deleteCloudAccountData,
  getCurrentUser,
  isSupabaseConfigured,
  pullVaultFromCloud,
  pushVaultToCloud,
  sendMagicLink,
  signOutCloud,
} from '../services/supabaseSync';
import { useWorkoutStore } from '../store/useWorkoutStore';

export function CloudAccountCard() {
  const { workouts, schedule, palette, isPro, importBackup, setPalette, setProStatus } = useWorkoutStore();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showLegal, setShowLegal] = useState(false);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (configured) {
      void getCurrentUser().then(setUser);
    }
  }, [configured]);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      await sendMagicLink(email);
      setMessage('Check your email for your 1-tap sign-in link!');
      setEmail('');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not send sign-in link.');
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    setBusy(true);
    setMessage('');
    try {
      await pushVaultToCloud({ workouts, schedule, palette, isPro });
      setMessage('All workouts & weekly routine synced to your cloud account!');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Cloud sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    setBusy(true);
    setMessage('');
    try {
      const data = await pullVaultFromCloud();
      if (!data) {
        setMessage('No cloud backup found yet — tap Sync Up first.');
      } else {
        importBackup(data.workouts, data.schedule);
        if (data.palette) setPalette(data.palette);
        if (typeof data.isPro === 'boolean') setProStatus(data.isPro);
        setMessage(`Restored ${data.workouts.length} workouts from cloud!`);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Cloud restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Delete all MoveDeck data from this device and cloud? This cannot be undone.')) return;
    setBusy(true);
    try {
      if (user) await deleteCloudAccountData();
      localStorage.removeItem('movedeck_vault_v1');
      window.location.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-extrabold text-lg">
          <Cloud className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          Cloud Sync &amp; Account (Optional)
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500">
          {user ? 'Connected' : configured ? 'Ready' : 'Local-First'}
        </span>
      </div>

      {!configured ? (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Your workouts are saved privately on this device. Add <code>VITE_SUPABASE_URL</code> &amp;{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> in your deployment settings to enable cross-device Supabase Cloud Sync.
        </p>
      ) : user ? (
        <div className="space-y-3">
          <div className="text-sm font-semibold">
            Signed in as <strong>{user.email}</strong>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePush()}
              className="btn-steel-shimmer px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" />
              Sync Up to Cloud
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePull()}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudDownload className="w-4 h-4" />
              Restore From Cloud
            </button>
            <button
              type="button"
              onClick={() => void signOutCloud().then(() => setUser(null))}
              className="btn-platinum px-4 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleMagicLink} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email for 1-tap cloud sync..."
            className="flex-1 px-4 py-2.5 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
          />
          <button
            type="submit"
            disabled={busy}
            className="btn-steel-shimmer px-5 py-2.5 rounded-2xl text-sm font-bold cursor-pointer"
          >
            Send Sign-In Link
          </button>
        </form>
      )}

      {message && <p className="text-xs font-semibold text-emerald-500">{message}</p>}

      <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setShowLegal((v) => !v)}
          className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          style={{ color: 'var(--accent-primary)' }}
        >
          <ShieldCheck className="w-4 h-4" />
          {showLegal ? 'Hide Privacy & Terms' : 'Privacy Policy & Terms'}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleDeleteAll()}
          className="text-xs font-bold text-rose-500 inline-flex items-center gap-1.5 cursor-pointer hover:underline"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete Account &amp; Clear Data
        </button>
      </div>

      {showLegal && (
        <div className="rounded-2xl p-3.5 text-xs space-y-1.5" style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)' }}>
          <p><strong>Privacy Policy:</strong> MoveDeck stores your workouts locally on your device by default. If you opt into Cloud Sync, your email and workout library are stored privately in Supabase protected by Row-Level Security and never sold to third parties.</p>
          <p><strong>Terms of Use:</strong> Saved links always credit and point back to original creators. Consult a physician before beginning any exercise program. You may export or permanently delete all of your data at any time using the button above.</p>
        </div>
      )}
    </section>
  );
}
