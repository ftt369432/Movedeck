/**
 * Server-Side Supabase JWT Verification + VIP Allowlist + Paywall Enforcement (MoveDeck)
 * Runs ONLY on the server using SUPABASE_SERVICE_ROLE_KEY — cannot be bypassed from DevTools or curl.
 */

const APP_PREFIX = 'formvault';
const DEFAULT_FREE_LIMIT = Number(process.env.FREE_PULL_LIMIT || 5);
const MASTER_ADMIN_EMAILS = ['apexcg25@gmail.com', 'pinnacleconsulting432@gmail.com'];

function getEnvList(name) {
  return String(process.env[name] || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function getSupabaseServerConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, serviceKey, enabled: Boolean(url && serviceKey) };
}

export function isAuthGuardEnforced() {
  return getSupabaseServerConfig().enabled;
}

async function verifySupabaseJwt(url, serviceKey, token) {
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) return null;
  const user = await res.json();
  return user?.id ? user : null;
}

async function checkVipAllowlist(url, serviceKey, email) {
  if (!email) return null;
  const lower = email.toLowerCase();
  if (MASTER_ADMIN_EMAILS.includes(lower) || getEnvList('ADMIN_EMAILS').includes(lower)) return 'admin';
  if (getEnvList('VIP_EMAILS').includes(lower)) return 'vip';

  const res = await fetch(
    `${url}/rest/v1/${APP_PREFIX}_vip_allowlist?email=eq.${encodeURIComponent(lower)}&select=role`,
    {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(3000),
    }
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return rows?.[0]?.role || null;
}

async function getOrCreateProfile(url, serviceKey, user) {
  const res = await fetch(
    `${url}/rest/v1/${APP_PREFIX}_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=user_id,email,is_pro,access_tier,pulls_used`,
    {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(3000),
    }
  );
  if (res.ok) {
    const rows = await res.json();
    if (rows?.[0]) return rows[0];
  }
  const initial = {
    user_id: user.id,
    email: user.email || '',
    is_pro: false,
    access_tier: 'free',
    pulls_used: 0,
    updated_at: new Date().toISOString(),
  };
  await fetch(`${url}/rest/v1/${APP_PREFIX}_profiles`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(initial),
    signal: AbortSignal.timeout(3000),
  });
  return initial;
}

async function updateProfileServer(url, serviceKey, userId, patch) {
  await fetch(`${url}/rest/v1/${APP_PREFIX}_profiles?user_id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    signal: AbortSignal.timeout(3000),
  });
}

/**
 * Verifies the incoming request's Bearer JWT and enforces free/pro/vip/admin entitlements.
 * When SUPABASE_SERVICE_ROLE_KEY is not configured yet, passes through gracefully with enforced: false.
 */
export async function verifyRequestEntitlement(req, { consumePull = false } = {}) {
  const cfg = getSupabaseServerConfig();
  if (!cfg.enabled) {
    return {
      ok: true,
      enforced: false,
      isPro: false,
      accessTier: 'free',
      pullsUsed: 0,
      freeLimit: DEFAULT_FREE_LIMIT,
    };
  }

  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Please sign in to your FormVault account to continue.',
    };
  }

  const user = await verifySupabaseJwt(cfg.url, cfg.serviceKey, token);
  if (!user) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Your session expired. Please sign in again.',
    };
  }

  const vipRole = await checkVipAllowlist(cfg.url, cfg.serviceKey, user.email);
  const profile = await getOrCreateProfile(cfg.url, cfg.serviceKey, user);

  let accessTier = profile.access_tier || (profile.is_pro ? 'pro' : 'free');
  let isPro = Boolean(profile.is_pro) || accessTier === 'pro' || accessTier === 'vip' || accessTier === 'admin';
  let pullsUsed = Number(profile.pulls_used || 0);

  if (vipRole && accessTier !== vipRole) {
    accessTier = vipRole;
    isPro = true;
    await updateProfileServer(cfg.url, cfg.serviceKey, user.id, { is_pro: true, access_tier: vipRole });
  }

  if (!isPro && consumePull) {
    if (pullsUsed >= DEFAULT_FREE_LIMIT) {
      return {
        ok: false,
        status: 402,
        code: 'PAYWALL_REQUIRED',
        error: `Free limit reached (${DEFAULT_FREE_LIMIT}/${DEFAULT_FREE_LIMIT} pulls). Upgrade to FormVault Pro for unlimited pulls.`,
        isPro: false,
        accessTier: 'free',
        pullsUsed,
        freeLimit: DEFAULT_FREE_LIMIT,
      };
    }
    pullsUsed += 1;
    await updateProfileServer(cfg.url, cfg.serviceKey, user.id, { pulls_used: pullsUsed });
  }

  return {
    ok: true,
    enforced: true,
    userId: user.id,
    email: user.email || '',
    isPro,
    accessTier,
    pullsUsed,
    freeLimit: DEFAULT_FREE_LIMIT,
  };
}
