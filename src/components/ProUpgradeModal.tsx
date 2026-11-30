import { useState } from 'react';
import { Check, Crown, Sparkles, X } from 'lucide-react';
import { PLAN_CONFIG } from '../config/plans';

interface ProUpgradeModalProps {
  reason?: string;
  onClose: () => void;
  onUnlockPreview?: () => void;
}

export function ProUpgradeModal({ reason, onClose }: ProUpgradeModalProps) {
  const [notice, setNotice] = useState('');

  const handleCheckout = (url: string) => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      setNotice('Stripe checkout is being finalized. VIP members: sign in under Settings with your approved email for full access.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4">
      <div className="sculpted-tray w-full max-w-lg rounded-3xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="btn-platinum w-10 h-10 rounded-2xl flex items-center justify-center absolute top-5 right-5 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-500 text-xs font-extrabold uppercase tracking-wider mb-3">
          <Crown className="w-3.5 h-3.5" />
          {PLAN_CONFIG.appName} Pro
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Unlock Everything
        </h2>
        {reason && (
          <p className="mt-1.5 text-sm font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {reason}
          </p>
        )}

        <ul className="mt-5 space-y-2.5">
          {PLAN_CONFIG.proPerks.map((perk) => (
            <li key={perk} className="flex items-start gap-2.5 text-sm font-medium">
              <span className="mt-0.5 w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
              <span>{perk}</span>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
          <button
            type="button"
            onClick={() => handleCheckout(PLAN_CONFIG.stripeYearlyUrl)}
            className="btn-steel-shimmer p-4 rounded-2xl text-left cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-bold opacity-90">
              <span>Yearly Plan</span>
              <span className="px-2 py-0.5 rounded-full bg-white/20">{PLAN_CONFIG.yearlySavingsBadge}</span>
            </div>
            <div className="text-xl font-extrabold mt-1">{PLAN_CONFIG.yearlyPrice}</div>
          </button>

          <button
            type="button"
            onClick={() => handleCheckout(PLAN_CONFIG.stripeMonthlyUrl)}
            className="btn-platinum p-4 rounded-2xl text-left cursor-pointer"
          >
            <div className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              Monthly Plan
            </div>
            <div className="text-xl font-extrabold mt-1">{PLAN_CONFIG.monthlyPrice}</div>
          </button>
        </div>

        {notice && (
          <p className="mt-4 text-center text-xs font-semibold text-amber-500 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
            {notice}
          </p>
        )}

        <p className="mt-4 text-center text-xs flex items-center justify-center gap-1" style={{ color: 'var(--text-secondary)' }}>
          <Sparkles className="w-3.5 h-3.5" />
          Cancel anytime &middot; Your saved workouts always stay yours
        </p>
      </div>
    </div>
  );
}
