# FormVault (Repo: `movedeck`) — System Architecture (`formvault.sutraflow.us`)

> **Last Updated:** December 26, 2026  
> **Live URL:** `https://formvault.sutraflow.us` (Cloudflare Worker `formvault-sutraflow`, Version `cc4549f7-189c-4cca-bd80-aebb98e8451d`)  
> **Local Repo:** `C:\00 apps\movedeck` · **Google Drive Mirror:** `G:\My Drive\.GENIEFLOW_MASTER\03_APPS\movedeck` · **Android Package:** `com.movedeck.app`

---

## 1. Thin-Client / Fat-MCP Role
FormVault is the fitness, mobility & combat-sports front-door app of the **SutraFlow Deck Suite** (`Universal Deck Protocol v1.2`):
- **Core Capabilities:** Extracts workouts from TikTok (full WebVTT ASR spoken transcripts), Instagram Reels (inline `.mp4` video AI), and **Instagram Workout Carousels** (reads on-image text like `"3- Farmers carry"` across up to 8 carousel photos via `gemini-3.5-flash-lite` Vision OCR, including `Polish with AI` re-reading saved carousel images); **`🥊 Boxing & Combat`** category + **`30s / 60s / 2m Rd / 3m Rd`** round timer presets; Creator Avatars + `All Creators` / `All Platforms` filters; `+ My Workout` manual builder; and weekly repeating Apple/Google Calendar `.ics` export.
- **Pricing & Limits:** `5` free server-gated AI pulls (`10` local free cards); **FormVault Plus** = `$4.99/mo` or `$29.99/yr`. Master Admins (`apexcg25@gmail.com`, `pinnacleconsulting432@gmail.com`) retain unlimited `admin` access via server-side `MASTER_ADMIN_EMAILS`.

## 2. Backend & Edge Worker Topology (`worker.mjs` + `wrangler.jsonc`)
- **Edge Runtime:** Cloudflare Workers + Static Assets (`formvault-sutraflow`). Secrets: `GEMINI_API_KEY`, `APIFY_API_TOKEN`, `VITE_SUPABASE_URL`.
- **API Routes:** `/api/extract`, `/api/parse-caption`, `/api/image-proxy`, `/api/entitlement`.
- **AI Model Priority:** `['gemini-3.5-flash-lite', 'gemini-3.8-flash']`.

## 3. Supabase Schema (`APP_PREFIX = 'formvault'`)
- Prefixed tables (`formvault_profiles`, `formvault_vip_allowlist`, `formvault_sync_state`, `formvault_usage_events`) verified aligned with `server/authGuard.mjs` (`APP_PREFIX = 'formvault'`).
- Top-of-Settings 2-tab Sign In / Create Account / Magic Link / **Reset Password** UI + 2-second debounced Auto Cloud Sync.
- **Required Supabase Dashboard Setting:** Add `https://*.sutraflow.us/**` under **Authentication → URL Configuration → Redirect URLs**.

## 4. Deploy Command (Direct Cloudflare — Zero Netlify Credits)
```powershell
cd "C:\00 apps\movedeck"
npm run build
Remove-Item "dist\_redirects","dist\desktop.ini" -Force -ErrorAction SilentlyContinue
$env:NODE_OPTIONS = '--use-system-ca'
npx -y wrangler deploy
```
