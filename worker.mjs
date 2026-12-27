import extractHandler from './netlify/functions/extract.mjs';
import extractStatusHandler from './netlify/functions/extract-status.mjs';
import parseCaptionHandler from './netlify/functions/parse-caption.mjs';
import imageProxyHandler from './netlify/functions/image-proxy.mjs';
import entitlementHandler from './netlify/functions/entitlement.mjs';

function syncEnv(env) {
  const keys = [
    'GEMINI_API_KEY',
    'APIFY_API_TOKEN',
    'SUPABASE_URL',
    'VITE_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'FREE_PULL_LIMIT',
    'ADMIN_EMAILS',
    'VIP_EMAILS',
  ];
  for (const k of keys) {
    if (env && typeof env[k] === 'string' && env[k]) {
      process.env[k] = env[k];
    }
  }
}

export default {
  async fetch(request, env) {
    syncEnv(env);
    const { pathname } = new URL(request.url);
    if (pathname === '/api/extract') return extractHandler(request);
    if (pathname === '/api/extract-status') return extractStatusHandler(request);
    if (pathname === '/api/parse-caption') return parseCaptionHandler(request);
    if (pathname === '/api/image-proxy') return imageProxyHandler(request);
    if (pathname === '/api/entitlement') return entitlementHandler(request);
    return env.ASSETS.fetch(request);
  },
};
